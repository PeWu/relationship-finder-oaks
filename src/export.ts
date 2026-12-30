import {
  escapeHtml,
  formatPersonDisplayName,
  inlineSvgBlobImages,
  resolveOaksCssVariables,
  serializeSvg,
  svgToPngArrayBuffer,
  wrapPrintHtml,
} from '@oaksjs/plugin/helpers';
import type { ExportFormat, ExportOptions, ExportResult } from '@oaksjs/plugin/types';
import type { FamilyGraph } from './graph.js';
import { getMessages } from './i18n.js';
import {
  capitalizeFirst,
  formatRelationshipLabel,
  formatRelationshipSentence,
  formatStepLabel,
} from './kinship.js';
import { prepareDisplayPath } from './layout.js';
import type { RelationshipPath, SiblingDisplayMode } from './types.js';

export const EXPORT_SVG_LIGHT_CSS = `
:root {
  --rf-surface: #ffffff;
  --rf-canvas: #f8fafc;
  --rf-border: #e2e8f0;
  --rf-border-strong: #cbd5e1;
  --rf-text: #0f172a;
  --rf-muted: #64748b;
  --rf-accent: #2563eb;
  --rf-selection: #0f172a;
  --rf-start-bg: #dbeafe;
  --rf-start-text: #1d4ed8;
  --rf-end-bg: #d1fae5;
  --rf-end-text: #047857;
  --rf-mrca-border: #f59e0b;
  --rf-edge: #94a3b8;
  --rf-edge-spouse: #e11d48;
  --rf-edge-pill-bg: #ffffff;
  --rf-edge-pill-border: #cbd5e1;
  --rf-male: #3b82f6;
  --rf-female: #ec4899;
  --rf-other: #8b5cf6;
  --rf-unknown: #94a3b8;
}
svg { font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
.rf-gen-line { stroke: #e2e8f0; stroke-width: 1; stroke-dasharray: 4 4; }
.rf-gen-label { fill: #64748b; font-size: 10.5px; font-weight: 600; }
.rf-edge-line { fill: none; stroke: #94a3b8; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.rf-edge-nonbio { stroke-dasharray: 5 4; }
.rf-arrow-fill { fill: #94a3b8; }
.rf-edge-spouse { stroke: #e11d48; stroke-width: 1.8; stroke-linecap: round; }
.rf-couple-node { fill: #ffffff; stroke: #e11d48; stroke-width: 2; }
.rf-edge-pill-bg { fill: #ffffff; stroke: #cbd5e1; stroke-width: 1; }
.rf-edge-pill-spouse { stroke: #e11d48; }
.rf-edge-pill-text { fill: #64748b; font-size: 10.5px; font-weight: 600; }
.rf-card-bg { fill: #ffffff; stroke: #cbd5e1; stroke-width: 1.25; }
.rf-node.rf-mrca .rf-card-bg { stroke: #f59e0b; stroke-width: 1.75; }
.rf-selection-ring { fill: none; stroke: none; }
.rf-sex-m .rf-card-stripe { fill: #3b82f6; }
.rf-sex-f .rf-card-stripe { fill: #ec4899; }
.rf-sex-x .rf-card-stripe { fill: #8b5cf6; }
.rf-sex-u .rf-card-stripe { fill: #94a3b8; }
.rf-avatar-bg { fill: #f8fafc; }
.rf-avatar-ring { fill: none; stroke: #e2e8f0; stroke-width: 1; }
.rf-avatar-initials { fill: #64748b; font-size: 11px; font-weight: 700; }
.rf-role-start .rf-role-pill { fill: #dbeafe; }
.rf-role-start .rf-role-pill-text { fill: #1d4ed8; font-size: 10px; font-weight: 700; }
.rf-role-end .rf-role-pill { fill: #d1fae5; }
.rf-role-end .rf-role-pill-text { fill: #047857; font-size: 10px; font-weight: 700; }
.rf-card-name { fill: #0f172a; font-size: 12.5px; font-weight: 600; }
.rf-card-dates { fill: #64748b; font-size: 11px; }
`;

export interface ExportRelationshipParams {
  format: ExportFormat;
  options?: ExportOptions;
  svgEl: SVGSVGElement | null;
  graph: FamilyGraph;
  path: RelationshipPath | null;
  siblingStyle?: SiblingDisplayMode;
  locale: string;
}

export async function exportRelationship(params: ExportRelationshipParams): Promise<ExportResult> {
  const { format, options, svgEl, graph, path, siblingStyle = 'via-parents', locale } = params;
  if (format !== 'svg' && format !== 'png' && format !== 'print-html') {
    throw new Error(`Unsupported export format: ${format}`);
  }
  if (!svgEl || !path) {
    throw new Error('No relationship chart is ready to export.');
  }

  const m = getMessages(locale);
  const personA = graph.peopleById.get(path.fromId);
  const personB = graph.peopleById.get(path.toId);
  const nameA = personA ? formatPersonDisplayName(personA, m.unknownName) : m.unknownName;
  const nameB = personB ? formatPersonDisplayName(personB, m.unknownName) : m.unknownName;
  const headline = capitalizeFirst(formatRelationshipLabel(path.classification, locale));
  const sentence = formatRelationshipSentence(nameA, nameB, path.classification, locale);
  const title = options?.title?.trim() || `${m.title}: ${nameA} ↔ ${nameB}`;

  const inlinedSvg = await inlineSvgBlobImages(svgEl);
  // Strip any transient viewport CSS transforms before serializing
  inlinedSvg.style.transform = '';
  const combinedCss = `${resolveOaksCssVariables('light')}\n${EXPORT_SVG_LIGHT_CSS}`;

  if (format === 'svg') {
    const svgText = await serializeSvg(inlinedSvg, {
      css: combinedCss,
      theme: 'light',
      resolveCssVariables: false,
      inlineBlobImages: false,
      stripSelectors: ['.rf-selection-ring'],
    });
    return {
      mimeType: 'image/svg+xml',
      data: svgText,
      filename: 'relationship.svg',
    };
  }

  if (format === 'png') {
    const scale =
      typeof options?.scale === 'number' && Number.isFinite(options.scale) && options.scale > 0
        ? options.scale
        : 2;
    const pngBuffer = await svgToPngArrayBuffer(inlinedSvg, {
      css: combinedCss,
      theme: 'light',
      resolveCssVariables: false,
      inlineBlobImages: false,
      backgroundColor: options?.backgroundColor ?? '#ffffff',
      scale,
      stripSelectors: ['.rf-selection-ring'],
    });
    return {
      mimeType: 'image/png',
      data: pngBuffer,
      filename: 'relationship.png',
    };
  }

  // print-html: combine crisp light-paper summary, SVG chart, and step-by-step text chain
  const svgText = await serializeSvg(inlinedSvg, {
    css: combinedCss,
    theme: 'light',
    resolveCssVariables: false,
    inlineBlobImages: false,
    stripSelectors: ['.rf-selection-ring'],
  });

  const displayPath = prepareDisplayPath(path, siblingStyle);
  const stepLines = displayPath.nodeIds
    .map((pid, idx) => {
      const person = graph.peopleById.get(pid);
      const name = person ? formatPersonDisplayName(person, m.unknownName) : m.unknownName;
      if (idx === 0) return `<li><strong>${escapeHtml(name)}</strong></li>`;
      const step = displayPath.steps[idx - 1]!;
      const isCoupleStep = step.edge === 'parent' && Boolean(step.coupleSpouseId);
      const label = isCoupleStep
        ? m.stepParents
        : formatStepLabel(step.edge, person?.sex ?? 'U', locale, { isHalf: step.isHalfSibling });
      return `<li><span class="step-label">${escapeHtml(label)}</span> → <strong>${escapeHtml(name)}</strong></li>`;
    })
    .join('');

  const bodyHtml = `
<header class="print-header">
  <h1>${escapeHtml(headline)}</h1>
  <p>${escapeHtml(sentence)}</p>
</header>
<div class="print-chart">${svgText}</div>
${
  path.steps.length > 0
    ? `<section class="print-steps"><h2>${escapeHtml(m.viewTrail)}</h2><ol>${stepLines}</ol></section>`
    : ''
}`;

  const html = wrapPrintHtml(bodyHtml, {
    title,
    locale,
    orientation: 'landscape',
    css: `
body { padding: 14px; }
.print-header { margin-bottom: 14px; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px; }
.print-header h1 { margin: 0 0 4px; font-size: 20px; }
.print-header p { margin: 0; font-size: 13px; color: #475569; }
.print-chart { display: flex; justify-content: center; margin: 14px 0; }
.print-chart svg { max-width: 100%; height: auto; }
.print-steps { margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 10px; }
.print-steps h2 { margin: 0 0 8px; font-size: 14px; color: #475569; }
.print-steps ol { margin: 0; padding-left: 20px; font-size: 13px; line-height: 1.7; }
.step-label { display: inline-block; min-width: 72px; color: #64748b; }
`,
  });

  return {
    mimeType: 'text/html',
    data: html,
    filename: 'relationship.html',
  };
}
