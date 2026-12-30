import {
  escapeHtml,
  escapeXml,
  formatLifespan,
  formatPersonDisplayName,
} from '@oaksjs/plugin/helpers';
import type { SimpleIndividual } from '@oaksjs/plugin/types';
import type { FamilyGraph } from './graph.js';
import { getMessages } from './i18n.js';
import { formatStepLabel } from './kinship.js';
import {
  computePathLayout,
  prepareDisplayPath,
  type GraphLayout,
  type LayoutNode,
} from './layout.js';
import type { RelationshipPath, RelationshipSettings } from './types.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function truncateLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if (`${current} ${word}`.length <= maxCharsPerLine) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) {
    lines.push(current);
  }

  // Gather any remaining words into the last line and ellipsize if needed.
  const consumedWords = lines.join(' ').split(/\s+/).length;
  if (consumedWords < words.length && lines.length > 0) {
    const rest = words.slice(consumedWords).join(' ');
    lines[lines.length - 1] = `${lines[lines.length - 1]} ${rest}`;
  }

  return lines.slice(0, maxLines).map((line) => {
    if (line.length <= maxCharsPerLine) return line;
    return `${line.slice(0, Math.max(1, maxCharsPerLine - 1)).trimEnd()}…`;
  });
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function sexClass(sex: SimpleIndividual['sex']): string {
  if (sex === 'M') return 'rf-sex-m';
  if (sex === 'F') return 'rf-sex-f';
  if (sex === 'X') return 'rf-sex-x';
  return 'rf-sex-u';
}

function roleBadgeText(node: LayoutNode, locale: string): string | null {
  const m = getMessages(locale);
  if (node.role === 'start') return m.badgeMe;
  if (node.role === 'end') return m.badgeTarget;
  return null;
}

export interface RenderGraphOptions {
  graph: FamilyGraph;
  path: RelationshipPath;
  settings: RelationshipSettings;
  locale: string;
  selectedPersonId: string | null;
  portraitUrls: ReadonlyMap<string, string>;
}

/**
 * Renders the generation-aligned SVG relationship diagram directly into `svgEl`
 * and returns the computed `GraphLayout`.
 */
export function renderRelationshipSvg(
  svgEl: SVGSVGElement,
  options: RenderGraphOptions,
): GraphLayout {
  const { graph, path, settings, locale, selectedPersonId, portraitUrls } = options;
  const m = getMessages(locale);
  const layout = computePathLayout(graph, path, {
    showGenGrid: settings.showGenGrid,
    siblingStyle: settings.siblingStyle,
  });

  svgEl.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
  svgEl.setAttribute('width', String(layout.width));
  svgEl.setAttribute('height', String(layout.height));

  const chunks: string[] = [];

  // Defs: directional arrow marker + portrait clip paths
  chunks.push(`<defs>`);
  chunks.push(
    `<marker id="rf-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">`,
    `<path d="M 1.5 1.5 L 8.5 5 L 1.5 8.5 z" class="rf-arrow-fill" />`,
    `</marker>`,
  );
  for (const node of layout.nodes) {
    const clipId = `rf-clip-${node.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    const cx = node.x + 26;
    const cy = node.y + node.height / 2;
    chunks.push(
      `<clipPath id="${escapeXml(clipId)}"><circle cx="${cx}" cy="${cy}" r="16" /></clipPath>`,
    );
  }
  chunks.push(`</defs>`);

  chunks.push(`<g class="rf-scene">`);

  // Optional generation guide bands/lines
  if (settings.showGenGrid && layout.generationGuides.length > 1) {
    chunks.push(`<g class="rf-gen-guides" aria-hidden="true">`);
    for (const guide of layout.generationGuides) {
      chunks.push(
        `<line class="rf-gen-line" x1="12" y1="${guide.yCenter}" x2="${layout.width - 12}" y2="${guide.yCenter}" />`,
        `<text class="rf-gen-label" x="14" y="${guide.yCenter - 6}">${escapeXml(m.genLabel(guide.gen))}</text>`,
      );
    }
    chunks.push(`</g>`);
  }

  // Edges layer
  chunks.push(`<g class="rf-edges">`);
  for (const edge of layout.edges) {
    if (edge.edge === 'spouse') {
      // Double parallel lines for marriage links
      const y1 = edge.fromPoint.y - 2.5;
      const y2 = edge.fromPoint.y + 2.5;
      chunks.push(
        `<line class="rf-edge-spouse" x1="${edge.fromPoint.x}" y1="${y1}" x2="${edge.toPoint.x}" y2="${y1}" />`,
        `<line class="rf-edge-spouse" x1="${edge.fromPoint.x}" y1="${y2}" x2="${edge.toPoint.x}" y2="${y2}" />`,
      );
      if (edge.isCoupleBar) {
        const mx = (edge.fromPoint.x + edge.toPoint.x) / 2;
        const my = edge.fromPoint.y;
        chunks.push(`<circle class="rf-couple-node" cx="${mx}" cy="${my}" r="4.5" />`);
      } else if (settings.showEdgeLabels) {
        const label = formatStepLabel('spouse', edge.targetSex, locale);
        const pillW = Math.max(44, label.length * 6.6 + 14);
        chunks.push(
          `<g class="rf-edge-pill" transform="translate(${edge.labelPoint.x}, ${edge.labelPoint.y})">`,
          `<rect class="rf-edge-pill-bg rf-edge-pill-spouse" x="${-pillW / 2}" y="-9" width="${pillW}" height="18" rx="9" />`,
          `<text class="rf-edge-pill-text" x="0" y="3.5" text-anchor="middle">${escapeXml(label)}</text>`,
          `</g>`,
        );
      }
    } else {
      const edgeCls = edge.pedigree ? 'rf-edge-line rf-edge-nonbio' : 'rf-edge-line';
      chunks.push(
        `<path class="${edgeCls}" d="${escapeXml(edge.svgPath)}" marker-end="url(#rf-arrow)" />`,
      );
      if (settings.showEdgeLabels) {
        const baseLabel = edge.toCoupleApex
          ? m.stepParents
          : formatStepLabel(edge.edge, edge.targetSex, locale, { isHalf: edge.isHalfSibling });
        const label = edge.pedigree ? `${baseLabel} (${edge.pedigree})` : baseLabel;
        const pillW = Math.max(46, label.length * 6.6 + 14);
        chunks.push(
          `<g class="rf-edge-pill" transform="translate(${edge.labelPoint.x}, ${edge.labelPoint.y})">`,
          `<rect class="rf-edge-pill-bg" x="${-pillW / 2}" y="-9" width="${pillW}" height="18" rx="9" />`,
          `<text class="rf-edge-pill-text" x="0" y="3.5" text-anchor="middle">${escapeXml(label)}</text>`,
          `</g>`,
        );
      }
    }
  }
  chunks.push(`</g>`);

  // Nodes layer
  chunks.push(`<g class="rf-nodes">`);
  for (const node of layout.nodes) {
    const isSelected = selectedPersonId === node.id;
    const isMrca = node.role === 'mrca' || node.role === 'mrca-spouse';
    const isStart = node.role === 'start';
    const isEnd = node.role === 'end';
    const displayName = formatPersonDisplayName(node.person, m.unknownName);
    const lifespan = settings.showDates
      ? formatLifespan(node.person.birth?.date, node.person.death?.date, { locale, compact: true })
      : '';
    const portraitUrl =
      settings.showPortraits && node.person.primaryMediaId
        ? portraitUrls.get(node.person.primaryMediaId)
        : undefined;
    const showAvatar = settings.showPortraits;
    const textX = showAvatar ? node.x + 50 : node.x + 14;
    const maxChars = showAvatar ? 19 : 24;
    const nameLines = truncateLines(displayName, maxChars, 2);
    const badge = roleBadgeText(node, locale);

    const cardClasses = [
      'rf-node',
      'person-region',
      sexClass(node.person.sex),
      isSelected ? 'rf-selected' : '',
      isMrca ? 'rf-mrca' : '',
      isStart ? 'rf-role-start' : '',
      isEnd ? 'rf-role-end' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const ariaParts = [displayName];
    if (lifespan) ariaParts.push(lifespan);
    if (isMrca) ariaParts.push(m.badgeCommonAncestor);

    chunks.push(
      `<g class="${cardClasses}" data-person-id="${escapeXml(node.id)}" tabindex="0" role="button" aria-label="${escapeXml(ariaParts.join(', '))}">`,
    );

    // Selection halo
    if (isSelected) {
      chunks.push(
        `<rect class="rf-selection-ring" x="${node.x - 3}" y="${node.y - 3}" width="${node.width + 6}" height="${node.height + 6}" rx="12" />`,
      );
    }

    // Main card rect
    chunks.push(
      `<rect class="rf-card-bg" x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="10" />`,
    );

    // Left sex accent stripe
    chunks.push(
      `<path class="rf-card-stripe" d="M ${node.x + 5} ${node.y + 1} L ${node.x + 5} ${node.y + node.height - 1} A 4 4 0 0 1 ${node.x + 1} ${node.y + node.height - 5} L ${node.x + 1} ${node.y + 5} A 4 4 0 0 1 ${node.x + 5} ${node.y + 1} Z" />`,
    );

    // Avatar circle (portrait or initials)
    if (showAvatar) {
      const cx = node.x + 26;
      const cy = node.y + node.height / 2;
      const clipId = `rf-clip-${node.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      chunks.push(`<circle class="rf-avatar-bg" cx="${cx}" cy="${cy}" r="16" />`);
      if (portraitUrl) {
        chunks.push(
          `<image class="rf-avatar-img" data-media-id="${escapeXml(node.person.primaryMediaId ?? '')}" href="${escapeXml(portraitUrl)}" x="${cx - 16}" y="${cy - 16}" width="32" height="32" preserveAspectRatio="xMidYMid slice" clip-path="url(#${escapeXml(clipId)})" />`,
        );
      } else {
        chunks.push(
          `<text class="rf-avatar-initials" x="${cx}" y="${cy + 4}" text-anchor="middle">${escapeXml(initialsOf(displayName))}</text>`,
        );
      }
      chunks.push(`<circle class="rf-avatar-ring" cx="${cx}" cy="${cy}" r="16" />`);
    }

    // Role badge (top-right corner pill: A / B)
    if (badge) {
      const bx = node.x + node.width - 24;
      const by = node.y + 7;
      chunks.push(
        `<rect class="rf-role-pill" x="${bx}" y="${by}" width="18" height="16" rx="8" />`,
        `<text class="rf-role-pill-text" x="${bx + 9}" y="${by + 11.5}" text-anchor="middle">${escapeXml(badge)}</text>`,
      );
    }

    // Name lines + optional lifespan
    const hasDates = Boolean(lifespan);
    const baseTextY =
      nameLines.length === 1
        ? hasDates
          ? node.y + 29
          : node.y + 38
        : hasDates
          ? node.y + 23
          : node.y + 30;

    nameLines.forEach((line, idx) => {
      chunks.push(
        `<text class="rf-card-name" x="${textX}" y="${baseTextY + idx * 15}">${escapeXml(line)}</text>`,
      );
    });

    if (hasDates) {
      const dateY = nameLines.length === 1 ? node.y + 49 : node.y + 56;
      chunks.push(
        `<text class="rf-card-dates" x="${textX}" y="${dateY}">${escapeXml(lifespan)}</text>`,
      );
    }

    chunks.push(`</g>`);
  }
  chunks.push(`</g>`);
  chunks.push(`</g>`);

  svgEl.innerHTML = chunks.join('');
  return layout;
}

/** Updates `.rf-selected` and selection ring in place without redrawing the whole SVG. */
export function updateSvgSelection(svgEl: SVGSVGElement, selectedPersonId: string | null): void {
  const nodes = svgEl.querySelectorAll<SVGGElement>('g.rf-node[data-person-id]');
  for (const g of nodes) {
    const pid = g.getAttribute('data-person-id');
    const selected = Boolean(selectedPersonId && pid === selectedPersonId);
    g.classList.toggle('rf-selected', selected);
    const existingRing = g.querySelector('.rf-selection-ring');
    if (selected && !existingRing) {
      const bg = g.querySelector<SVGRectElement>('.rf-card-bg');
      if (bg) {
        const ring = document.createElementNS(SVG_NS, 'rect');
        ring.setAttribute('class', 'rf-selection-ring');
        ring.setAttribute('x', String(Number(bg.getAttribute('x')) - 3));
        ring.setAttribute('y', String(Number(bg.getAttribute('y')) - 3));
        ring.setAttribute('width', String(Number(bg.getAttribute('width')) + 6));
        ring.setAttribute('height', String(Number(bg.getAttribute('height')) + 6));
        ring.setAttribute('rx', '12');
        g.insertBefore(ring, bg);
      }
    } else if (!selected && existingRing) {
      existingRing.remove();
    }
  }
}

/** Renders the compact vertical step-by-step HTML trail (ideal for narrow panes or Steps view). */
export function renderTrailHtml(options: RenderGraphOptions): string {
  const { graph, path: rawPath, settings, locale, selectedPersonId, portraitUrls } = options;
  const path = prepareDisplayPath(rawPath, settings.siblingStyle);
  const m = getMessages(locale);
  const mrcaSet = new Set(path.mrcaIds);

  // Compute relative generations along the trail
  const gens: number[] = [0];
  for (let i = 0; i < path.steps.length; i++) {
    const edge = path.steps[i]!.edge;
    gens.push(gens[i]! + (edge === 'parent' ? 1 : edge === 'child' ? -1 : 0));
  }

  const items: string[] = [];

  for (let i = 0; i < path.nodeIds.length; i++) {
    const pid = path.nodeIds[i]!;
    const person = graph.peopleById.get(pid);
    if (!person) continue;

    // Step connector between previous person and this person
    if (i > 0) {
      const step = path.steps[i - 1]!;
      const isCoupleStep = step.edge === 'parent' && Boolean(step.coupleSpouseId);
      const baseLabel = isCoupleStep
        ? m.stepParents
        : formatStepLabel(step.edge, person.sex, locale, { isHalf: step.isHalfSibling });
      const stepLabel = step.pedigree ? `${baseLabel} (${step.pedigree})` : baseLabel;
      const arrowGlyph =
        step.edge === 'parent'
          ? '↑'
          : step.edge === 'child'
            ? '↓'
            : step.edge === 'sibling'
              ? '↔'
              : '═';
      const stepKindClass =
        step.edge === 'spouse' ? 'rf-step-connector-spouse' : 'rf-step-connector-blood';
      items.push(
        `<div class="rf-step-connector ${stepKindClass}" aria-hidden="true">`,
        `<span class="rf-step-line"></span>`,
        `<span class="rf-step-badge"><span class="rf-step-glyph">${arrowGlyph}</span>${escapeHtml(stepLabel)}</span>`,
        `<span class="rf-step-line"></span>`,
        `</div>`,
      );
    }

    const name = formatPersonDisplayName(person, m.unknownName);
    const lifespan = settings.showDates
      ? formatLifespan(person.birth?.date, person.death?.date, { locale, compact: true })
      : '';
    const isStart = i === 0;
    const isEnd = i === path.nodeIds.length - 1;
    const isMrca = path.isBlood && mrcaSet.has(pid) && !isStart && !isEnd;
    const isSelected = selectedPersonId === pid;
    const gen = gens[i]!;

    // If this node is the primary parent of a shared ancestral couple (in blood OR compound path), mention partner cleanly.
    let coupleHtml = '';
    const incomingCoupleSpouseId = i > 0 ? path.steps[i - 1]?.coupleSpouseId : undefined;
    const partnerId =
      incomingCoupleSpouseId ??
      (isMrca && path.isCoupleMrca && path.mrcaIds.length === 2
        ? path.mrcaIds.find((id) => id !== pid)
        : undefined);
    if (partnerId) {
      const partner = graph.peopleById.get(partnerId);
      if (partner) {
        const partnerName = formatPersonDisplayName(partner, m.unknownName);
        coupleHtml = `<div class="rf-trail-partner" data-person-id="${escapeHtml(partner.id)}">&amp; ${escapeHtml(partnerName)}</div>`;
      }
    }

    const portraitUrl =
      settings.showPortraits && person.primaryMediaId
        ? portraitUrls.get(person.primaryMediaId)
        : undefined;

    const cardCls = [
      'rf-trail-card',
      sexClass(person.sex),
      isSelected ? 'rf-trail-selected' : '',
      isMrca ? 'rf-trail-mrca' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const badges: string[] = [];
    if (isStart) badges.push(`<span class="rf-pill rf-pill-start">${escapeHtml(m.badgeMe)}</span>`);
    if (isEnd && !isStart)
      badges.push(`<span class="rf-pill rf-pill-end">${escapeHtml(m.badgeTarget)}</span>`);
    if (isMrca)
      badges.push(`<span class="rf-pill rf-pill-mrca">${escapeHtml(m.badgeCommonAncestor)}</span>`);
    if (path.steps.length > 0) {
      badges.push(`<span class="rf-pill rf-pill-gen">${escapeHtml(m.genLabel(gen))}</span>`);
    }

    const avatarHtml = settings.showPortraits
      ? portraitUrl
        ? `<img class="rf-trail-avatar" src="${escapeHtml(portraitUrl)}" alt="" />`
        : `<span class="rf-trail-avatar rf-trail-avatar-fallback">${escapeHtml(initialsOf(name))}</span>`
      : '';

    items.push(
      `<button type="button" class="${cardCls}" data-person-id="${escapeHtml(pid)}">`,
      avatarHtml,
      `<span class="rf-trail-body">`,
      `<span class="rf-trail-top">`,
      `<span class="rf-trail-name">${escapeHtml(name)}</span>`,
      `<span class="rf-trail-badges">${badges.join('')}</span>`,
      `</span>`,
      lifespan ? `<span class="rf-trail-dates">${escapeHtml(lifespan)}</span>` : '',
      coupleHtml,
      `</span>`,
      `</button>`,
    );
  }

  return `<div class="rf-trail-list">${items.join('')}</div>`;
}
