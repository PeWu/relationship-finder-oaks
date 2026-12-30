/*!
 * Relationship Finder — OAKS v1 Visualization Plugin
 * Copyright (c) 2026 Przemek Wiech
 * Licensed under the Apache License, Version 2.0.
 */
/// <reference types="@oaksjs/plugin/assets" />

import type {
  ExportFormat,
  ExportOptions,
  ExportResult,
  HubData,
  InitPayload,
  OaksPluginCallbacks,
  OaksPluginContext,
  SettingsValues,
  SimpleData,
  ThemeMode,
} from '@oaksjs/plugin';
import {
  applyOaksTheme,
  autoMountPlugin,
  createEmptyState,
  createMediaCache,
  createNoticeBanner,
  createRenderController,
  createSvgViewport,
  escapeHtml,
  formatLifespan,
  formatPersonDisplayName,
  injectStyle,
  isCancelledError,
  isPartialSubgraph,
  mergeSettings,
  type EmptyStateHandle,
  type MediaCache,
  type NoticeBannerHandle,
  type RenderToken,
  type SvgViewportHandle,
} from '@oaksjs/plugin/helpers';
import { mergeNormalizedData, normalizeFormatData, type NormalizedFamilyData } from './adapter.js';
import { exportRelationship } from './export.js';
import { buildFamilyGraph, findRelationships, type FamilyGraph } from './graph.js';
import { buildSettingsSchema, DEFAULT_SETTINGS, getMessages } from './i18n.js';
import {
  capitalizeFirst,
  formatRelationshipLabel,
  formatRelationshipSentence,
  formatSharedDnaPercent,
} from './kinship.js';
import { renderRelationshipSvg, renderTrailHtml, updateSvgSelection } from './renderer.js';
import stylesCss from './styles.css';
import type {
  PersonOption,
  RelationshipMode,
  RelationshipPath,
  RelationshipPluginState,
  RelationshipQueryResult,
  RelationshipSettings,
  SiblingDisplayMode,
  ViewLayoutMode,
} from './types.js';

const NARROW_BREAKPOINT_PX = 520;
const LAZY_ANCESTOR_DEPTH = 8;
const MEDIA_CONCURRENCY = 4;
const MAX_DROPDOWN_RESULTS = 30;
const SUPPORTED_EXPORTS: ExportFormat[] = ['svg', 'png', 'print-html'];

const ICON_SWAP_SVG =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3l4 4-4 4"/><path d="M20 7H4"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h16"/></svg>';

function foldSearchText(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[łŁ]/g, 'l')
    .toLowerCase();
}

function parseSettings(raw: SettingsValues | undefined): RelationshipSettings {
  const merged = mergeSettings(DEFAULT_SETTINGS, raw);
  const mode: RelationshipMode =
    merged.mode === 'blood' || merged.mode === 'any' ? merged.mode : 'closest';
  const viewLayout: ViewLayoutMode =
    merged.viewLayout === 'graph' || merged.viewLayout === 'trail' ? merged.viewLayout : 'auto';
  const siblingStyle: SiblingDisplayMode =
    merged.siblingStyle === 'direct' ? 'direct' : 'via-parents';
  const maxPathsRaw = Number(merged.maxPaths);
  const maxPaths = Number.isFinite(maxPathsRaw)
    ? Math.max(1, Math.min(10, Math.round(maxPathsRaw)))
    : DEFAULT_SETTINGS.maxPaths;
  return {
    mode,
    viewLayout,
    siblingStyle,
    showDates: Boolean(merged.showDates),
    showPortraits: Boolean(merged.showPortraits),
    showEdgeLabels: Boolean(merged.showEdgeLabels),
    showGenGrid: Boolean(merged.showGenGrid),
    maxPaths,
  };
}

function parsePluginState(raw: unknown): RelationshipPluginState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  return {
    personAId: typeof obj.personAId === 'string' ? obj.personAId : null,
    personBId: typeof obj.personBId === 'string' ? obj.personBId : null,
    activePathIndex:
      typeof obj.activePathIndex === 'number' && Number.isFinite(obj.activePathIndex)
        ? Math.max(0, Math.floor(obj.activePathIndex))
        : 0,
  };
}

interface ComboboxHandle {
  input: HTMLInputElement;
  dropdown: HTMLDivElement;
  setSelectedId(id: string | null): void;
  setPlaceholder(text: string): void;
  refreshOptions(): void;
  close(): void;
  destroy(): void;
}

/** Coordinates OAKS lifecycle, data queries, person pickers, relationship solving, and responsive rendering. */
class RelationshipFinderController {
  private readonly ctx: OaksPluginContext<'hub' | 'simple'>;
  private readonly activeFormat: 'hub' | 'simple';
  private readonly renderCtrl = createRenderController();
  private readonly mediaCache: MediaCache;

  private locale: string;
  private theme: ThemeMode;
  private settings: RelationshipSettings;
  private rootPersonId: string | null;
  private selectedPersonId: string | null;

  private personAId: string | null = null;
  private personBId: string | null = null;
  private activePathIndex = 0;
  private showAllBloodPaths = false;

  private normalized: NormalizedFamilyData = {
    simple: { individuals: [], families: [] },
    pedigrees: new Map(),
  };
  private graph: FamilyGraph = buildFamilyGraph(this.normalized.simple, this.normalized.pedigrees);
  private personOptions: PersonOption[] = [];
  private isPartial = false;
  private lastResult: RelationshipQueryResult | null = null;
  private loadFailed = false;
  private destroyed = false;
  private stageWidth = 800;
  private lazyExpandedPairs = new Set<string>();

  // DOM handles
  private styleEl: HTMLStyleElement | null = null;
  private rootEl: HTMLDivElement | null = null;
  private pickerAEl: ComboboxHandle | null = null;
  private pickerBEl: ComboboxHandle | null = null;
  private swapBtn: HTMLButtonElement | null = null;
  private summaryEl: HTMLDivElement | null = null;
  private stageEl: HTMLDivElement | null = null;
  private graphHostEl: HTMLDivElement | null = null;
  private trailHostEl: HTMLDivElement | null = null;
  private viewport: SvgViewportHandle | null = null;
  private noticeBanner: NoticeBannerHandle | null = null;
  private emptyState: EmptyStateHandle | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(init: InitPayload, ctx: OaksPluginContext<'hub' | 'simple'>) {
    this.ctx = ctx;
    this.activeFormat = init.activeFormat === 'hub' ? 'hub' : 'simple';
    this.mediaCache = createMediaCache(ctx, { maxWidth: 96, maxHeight: 96 });
    this.locale = init.locale ?? 'en';
    this.theme = init.theme === 'dark' ? 'dark' : 'light';
    this.settings = parseSettings(init.settings);
    this.rootPersonId = init.rootPersonId ?? null;
    this.selectedPersonId = init.selectedPersonId ?? null;

    const saved = parsePluginState(init.pluginState);
    this.personAId = saved.personAId ?? null;
    this.personBId = saved.personBId ?? null;
    this.activePathIndex = saved.activePathIndex ?? 0;
  }

  async mount(): Promise<void> {
    applyOaksTheme(this.theme);
    this.styleEl = injectStyle(stylesCss, 'relationship-finder-styles');
    this.buildDom();
    await this.loadInitialData();
  }

  private buildDom(): void {
    const app = document.getElementById('app');
    if (!app) return;
    app.innerHTML = '';

    const m = getMessages(this.locale);

    const root = document.createElement('div');
    root.className = 'rf-root';

    // ── Top 2-person picker bar ──
    const controls = document.createElement('div');
    controls.className = 'rf-controls';

    const groupA = document.createElement('div');
    groupA.className = 'rf-picker-group rf-picker-group-a';
    const tagA = document.createElement('span');
    tagA.className = 'rf-picker-tag rf-picker-tag-a';
    tagA.textContent = m.badgeMe;
    tagA.title = m.personALabel;

    const comboA = this.createCombobox(m.personAPlaceholder, m.personALabel, (id) => {
      this.setPersonA(id);
    });
    this.pickerAEl = comboA;
    groupA.append(tagA, comboA.input.parentElement!);

    const swapBtn = document.createElement('button');
    swapBtn.type = 'button';
    swapBtn.className = 'rf-icon-btn rf-swap-btn';
    swapBtn.innerHTML = ICON_SWAP_SVG;
    swapBtn.title = m.swapTooltip;
    swapBtn.setAttribute('aria-label', m.swapTooltip);
    swapBtn.addEventListener('click', () => {
      this.swapPeople();
    });
    this.swapBtn = swapBtn;

    const groupB = document.createElement('div');
    groupB.className = 'rf-picker-group rf-picker-group-b';
    const tagB = document.createElement('span');
    tagB.className = 'rf-picker-tag rf-picker-tag-b';
    tagB.textContent = m.badgeTarget;
    tagB.title = m.personBLabel;

    const comboB = this.createCombobox(m.personBPlaceholder, m.personBLabel, (id) => {
      this.setPersonB(id);
    });
    this.pickerBEl = comboB;

    groupB.append(tagB, comboB.input.parentElement!);
    controls.append(groupA, swapBtn, groupB);

    // ── Summary Banner ──
    const summary = document.createElement('div');
    summary.className = 'rf-summary';
    summary.hidden = true;
    this.summaryEl = summary;

    // ── Main Stage ──
    const stage = document.createElement('div');
    stage.className = 'rf-stage';
    this.stageEl = stage;

    const graphHost = document.createElement('div');
    graphHost.className = 'rf-graph-host';
    this.graphHostEl = graphHost;

    const trailHost = document.createElement('div');
    trailHost.className = 'rf-trail-host';
    trailHost.hidden = true;
    this.trailHostEl = trailHost;

    // Trail clicks (delegated)
    trailHost.addEventListener('click', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-person-id]');
      const pid = target?.getAttribute('data-person-id');
      if (!pid) return;
      if (ev.detail >= 2) {
        this.ctx.setRootPerson(pid);
      } else {
        this.handleInPluginSelect(pid);
      }
    });

    const notice = createNoticeBanner({ variant: 'overlay', tone: 'info' });
    this.noticeBanner = notice;

    const empty = createEmptyState();
    empty.element.classList.add('rf-empty-state');
    this.emptyState = empty;

    stage.append(graphHost, trailHost, notice.element, empty.element);
    root.append(controls, summary, stage);
    app.append(root);
    this.rootEl = root;

    // Mount SVG Pan/Zoom Viewport inside graphHost
    this.viewport = createSvgViewport({
      svgId: 'rf-svg',
      ariaLabel: m.title,
      container: graphHost,
      fitMode: 'clamped',
      minZoom: 0.2,
      maxZoom: 2.5,
      padding: 28,
      dragIgnoreSelector: 'button,.oaks-no-drag',
      defaultToolbarLabels: {
        zoomIn: m.zoomIn,
        zoomOut: m.zoomOut,
        zoomFit: m.fitView,
      },
    });
    this.viewport.ensureMounted();
    this.viewport.setTheme(this.theme);

    // Wire SVG node clicks / double-clicks / keyboard activation
    const svgEl = this.viewport.getSvg();
    if (svgEl) {
      svgEl.addEventListener('click', (ev) => {
        const nodeEl = (ev.target as Element | null)?.closest?.('g.rf-node[data-person-id]');
        const pid = nodeEl?.getAttribute('data-person-id');
        if (!pid) return;
        if (ev.detail >= 2) {
          this.ctx.setRootPerson(pid);
        } else {
          this.handleInPluginSelect(pid);
        }
      });
      svgEl.addEventListener('keydown', (ev) => {
        const nodeEl = (ev.target as Element | null)?.closest?.('g.rf-node[data-person-id]');
        const pid = nodeEl?.getAttribute('data-person-id');
        if (!pid) return;
        if (ev.key === 'Enter') {
          ev.preventDefault();
          this.ctx.setRootPerson(pid);
        } else if (ev.key === ' ') {
          ev.preventDefault();
          this.handleInPluginSelect(pid);
        }
      });
    }

    // Observe stage width for responsive Auto mode (Graph vs Trail)
    this.stageWidth = stage.clientWidth || 800;
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        if (!rect || rect.width <= 0) return;
        const prevNarrow = this.stageWidth < NARROW_BREAKPOINT_PX;
        this.stageWidth = rect.width;
        const nextNarrow = this.stageWidth < NARROW_BREAKPOINT_PX;
        if (this.settings.viewLayout === 'auto' && prevNarrow !== nextNarrow) {
          this.renderActiveView(false);
        }
      });
      this.resizeObserver.observe(stage);
    }
  }

  private createCombobox(
    placeholder: string,
    ariaLabel: string,
    onSelect: (personId: string) => void,
  ): ComboboxHandle {
    const wrap = document.createElement('div');
    wrap.className = 'rf-combobox';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'rf-input';
    input.placeholder = placeholder;
    input.setAttribute('aria-label', ariaLabel);
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-expanded', 'false');

    const dropdown = document.createElement('div');
    dropdown.className = 'rf-dropdown';
    dropdown.setAttribute('role', 'listbox');
    dropdown.hidden = true;

    wrap.append(input, dropdown);

    let selectedId: string | null = null;
    let isOpen = false;
    let filtered: PersonOption[] = [];
    let activeIdx = -1;

    const syncInputText = () => {
      if (!selectedId) {
        input.value = '';
        return;
      }
      const person = this.graph.peopleById.get(selectedId);
      const m = getMessages(this.locale);
      input.value = person ? formatPersonDisplayName(person, m.unknownName) : '';
    };

    const renderList = (query: string) => {
      const m = getMessages(this.locale);
      const folded = foldSearchText(query.trim());
      const tokens = folded ? folded.split(/\s+/).filter(Boolean) : [];

      if (tokens.length === 0) {
        filtered = this.personOptions.slice(0, MAX_DROPDOWN_RESULTS);
      } else {
        filtered = [];
        for (const opt of this.personOptions) {
          const hay = `${opt.foldedName} ${opt.lifespan.toLowerCase()} ${opt.id.toLowerCase()}`;
          if (tokens.every((tok) => hay.includes(tok))) {
            filtered.push(opt);
            if (filtered.length >= MAX_DROPDOWN_RESULTS) break;
          }
        }
      }

      activeIdx = filtered.length > 0 ? 0 : -1;
      if (filtered.length === 0) {
        dropdown.innerHTML = `<div class="rf-dropdown-empty">${escapeHtml(m.searchNoMatches)}</div>`;
        return;
      }

      dropdown.innerHTML = filtered
        .map(
          (opt, idx) =>
            `<button type="button" class="rf-dropdown-item${idx === activeIdx ? ' rf-active' : ''}" role="option" data-option-idx="${idx}">` +
            `<span class="rf-dropdown-name">${escapeHtml(opt.name)}</span>` +
            (opt.lifespan
              ? `<span class="rf-dropdown-dates">${escapeHtml(opt.lifespan)}</span>`
              : '') +
            `</button>`,
        )
        .join('');
    };

    const open = (query: string) => {
      isOpen = true;
      input.setAttribute('aria-expanded', 'true');
      renderList(query);
      dropdown.hidden = false;
    };

    const close = () => {
      if (!isOpen) return;
      isOpen = false;
      input.setAttribute('aria-expanded', 'false');
      dropdown.hidden = true;
      syncInputText();
    };

    const highlight = (idx: number) => {
      if (idx < 0 || idx >= filtered.length) return;
      activeIdx = idx;
      const items = dropdown.querySelectorAll<HTMLButtonElement>('.rf-dropdown-item');
      items.forEach((el, i) => {
        el.classList.toggle('rf-active', i === activeIdx);
      });
      items[activeIdx]?.scrollIntoView({ block: 'nearest' });
    };

    const choose = (opt: PersonOption) => {
      selectedId = opt.id;
      isOpen = false;
      input.setAttribute('aria-expanded', 'false');
      dropdown.hidden = true;
      input.value = opt.name;
      onSelect(opt.id);
    };

    input.addEventListener('focus', () => {
      input.select();
      open('');
    });

    input.addEventListener('input', () => {
      open(input.value);
    });

    input.addEventListener('keydown', (ev) => {
      if (!isOpen && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) {
        ev.preventDefault();
        open(input.value);
        return;
      }
      if (!isOpen) return;
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        highlight((activeIdx + 1) % Math.max(1, filtered.length));
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        highlight((activeIdx - 1 + filtered.length) % Math.max(1, filtered.length));
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        if (activeIdx >= 0 && filtered[activeIdx]) {
          choose(filtered[activeIdx]!);
        }
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        close();
        input.blur();
      }
    });

    dropdown.addEventListener('mousedown', (ev) => {
      // Prevent input blur before click registers
      ev.preventDefault();
    });

    dropdown.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>(
        '[data-option-idx]',
      );
      if (!btn) return;
      const idx = Number(btn.getAttribute('data-option-idx'));
      if (Number.isFinite(idx) && filtered[idx]) {
        choose(filtered[idx]!);
      }
    });

    const onDocPointerDown = (ev: PointerEvent) => {
      if (!wrap.contains(ev.target as Node)) {
        close();
      }
    };
    document.addEventListener('pointerdown', onDocPointerDown);

    return {
      input,
      dropdown,
      setSelectedId(id) {
        selectedId = id;
        if (!isOpen) syncInputText();
      },
      setPlaceholder(text) {
        input.placeholder = text;
      },
      refreshOptions() {
        if (!isOpen) syncInputText();
        else renderList(input.value);
      },
      close,
      destroy() {
        document.removeEventListener('pointerdown', onDocPointerDown);
      },
    };
  }

  private rebuildIndex(): void {
    this.graph = buildFamilyGraph(this.normalized.simple, this.normalized.pedigrees);
    const m = getMessages(this.locale);
    const collator = new Intl.Collator(this.locale, { sensitivity: 'base' });
    this.personOptions = this.normalized.simple.individuals
      .map((person) => {
        const name = formatPersonDisplayName(person, m.unknownName);
        const lifespan = formatLifespan(person.birth?.date, person.death?.date, {
          locale: this.locale,
          compact: true,
        });
        return {
          id: person.id,
          name,
          foldedName: foldSearchText(name),
          lifespan,
          sex: person.sex,
          person,
        };
      })
      .sort((a, b) => collator.compare(a.name, b.name));

    this.pickerAEl?.refreshOptions();
    this.pickerBEl?.refreshOptions();
  }

  private async loadInitialData(): Promise<void> {
    const token = this.renderCtrl.begin();
    const m = getMessages(this.locale);
    this.loadFailed = false;
    this.noticeBanner?.resetDismissed();
    this.emptyState?.show(m.loading);

    try {
      const res = await this.ctx.getAll({ signal: token.signal });
      if (this.destroyed || !token.isCurrent()) return;

      const fmt: 'hub' | 'simple' = res.format === 'hub' ? 'hub' : this.activeFormat;
      this.normalized = normalizeFormatData(fmt, res.data as HubData | SimpleData);
      this.isPartial = isPartialSubgraph(res, this.ctx.init.sourceInfo);
      this.rebuildIndex();

      // Initialize default Person A & Person B
      const firstId = this.normalized.simple.individuals[0]?.id ?? null;
      if (
        !this.personAId ||
        (!this.graph.peopleById.has(this.personAId) && this.ctx.init.sourceInfo.isEager)
      ) {
        this.personAId =
          (this.rootPersonId && this.graph.peopleById.has(this.rootPersonId)
            ? this.rootPersonId
            : null) ?? firstId;
      }

      // Always initialize Person B to the active selection (or saved Person B / root fallback)
      this.personBId =
        this.selectedPersonId ?? this.personBId ?? this.rootPersonId ?? this.personAId;

      this.pickerAEl?.setSelectedId(this.personAId);
      this.pickerBEl?.setSelectedId(this.personBId);
      this.updateNoticeBanner();

      await this.recomputeAndRender(token);
    } catch (err) {
      if (isCancelledError(err) || this.destroyed || !token.isCurrent()) return;
      this.loadFailed = true;
      this.renderErrorState();
    }
  }

  private updateNoticeBanner(): void {
    const m = getMessages(this.locale);
    if (this.isPartial) {
      this.noticeBanner?.show(m.partialDatasetNotice, m.dismissNotice, { tone: 'info' });
    } else {
      this.noticeBanner?.hide();
    }
  }

  private renderErrorState(): void {
    const m = getMessages(this.locale);
    if (this.summaryEl) this.summaryEl.hidden = true;
    if (this.graphHostEl) this.graphHostEl.hidden = true;
    if (this.trailHostEl) this.trailHostEl.hidden = true;
    if (this.emptyState) {
      this.emptyState.element.innerHTML =
        `<div>${escapeHtml(m.loadError)}</div>` +
        `<button type="button" class="rf-empty-action" data-action="retry">${escapeHtml(m.retry)}</button>`;
      this.emptyState.element.hidden = false;
      this.emptyState.element
        .querySelector('[data-action="retry"]')
        ?.addEventListener('click', () => {
          void this.loadInitialData();
        });
    }
  }

  private persistState(): void {
    const next: RelationshipPluginState = {
      personAId: this.personAId,
      personBId: this.personBId,
      activePathIndex: this.activePathIndex,
    };
    this.ctx.setPluginState(next as unknown as Record<string, unknown>);
  }

  private setPersonA(id: string | null): void {
    if (id === this.personAId) return;
    this.personAId = id;
    this.activePathIndex = 0;
    this.showAllBloodPaths = false;
    this.pickerAEl?.setSelectedId(id);
    this.persistState();
    void this.recomputeAndRender();
  }

  private setPersonB(id: string | null): void {
    if (id === this.personBId) return;
    this.personBId = id;
    this.activePathIndex = 0;
    this.showAllBloodPaths = false;
    this.pickerBEl?.setSelectedId(id);
    this.persistState();
    void this.recomputeAndRender();
  }

  private swapPeople(): void {
    const prevA = this.personAId;
    const prevB = this.personBId;
    this.personAId = prevB;
    this.personBId = prevA;
    this.activePathIndex = 0;
    this.showAllBloodPaths = false;
    this.pickerAEl?.setSelectedId(this.personAId);
    this.pickerBEl?.setSelectedId(this.personBId);
    this.persistState();
    void this.recomputeAndRender();
  }

  private handleInPluginSelect(pid: string): void {
    this.selectedPersonId = pid;
    // Do NOT overwrite Person B when the user clicks an intermediate card *inside* this plugin
    // so they can inspect intermediate ancestors in sibling panes without losing the active path!
    this.refreshSelectionVisuals();
    this.ctx.selectPerson(pid);
  }

  /** On lazy sources (WikiTree / Gramps API), fetch ancestors + immediate neighborhoods for A & B. */
  private async expandLazyPairIfNeeded(
    fromId: string,
    toId: string,
    token: RenderToken,
  ): Promise<boolean> {
    if (this.ctx.init.sourceInfo.isEager) return false;
    const pairKey = [fromId, toId].sort().join('\0');
    if (this.lazyExpandedPairs.has(pairKey)) return false;
    this.lazyExpandedPairs.add(pairKey);

    try {
      const queries = [
        this.ctx.getAncestors(
          { personId: fromId, generations: LAZY_ANCESTOR_DEPTH },
          { signal: token.signal },
        ),
        this.ctx.getAncestors(
          { personId: toId, generations: LAZY_ANCESTOR_DEPTH },
          { signal: token.signal },
        ),
        this.ctx.getPeople(
          {
            ids: [fromId, toId],
            depth: 1,
            includeParents: true,
            includeSpouses: true,
            includeChildren: true,
            includeSiblings: true,
          },
          { signal: token.signal },
        ),
      ];
      const settled = await Promise.allSettled(queries);
      if (this.destroyed || !token.isCurrent()) return false;

      let merged = this.normalized;
      let changed = false;
      for (const r of settled) {
        if (r.status === 'fulfilled' && r.value?.data) {
          const fmt: 'hub' | 'simple' = r.value.format === 'hub' ? 'hub' : this.activeFormat;
          merged = mergeNormalizedData(
            merged,
            normalizeFormatData(fmt, r.value.data as HubData | SimpleData),
          );
          changed = true;
        }
      }
      if (changed) {
        this.normalized = merged;
        this.rebuildIndex();
        return true;
      }
    } catch (err) {
      if (isCancelledError(err)) return false;
    }
    return false;
  }

  private async recomputeAndRender(existingToken?: RenderToken): Promise<void> {
    const token = existingToken ?? this.renderCtrl.begin();
    const m = getMessages(this.locale);

    if (this.normalized.simple.individuals.length === 0) {
      this.lastResult = null;
      if (this.summaryEl) this.summaryEl.hidden = true;
      if (this.graphHostEl) this.graphHostEl.hidden = true;
      if (this.trailHostEl) this.trailHostEl.hidden = true;
      this.emptyState?.show(m.noPeople);
      return;
    }

    if (!this.personAId || !this.personBId) {
      this.lastResult = null;
      if (this.summaryEl) this.summaryEl.hidden = true;
      if (this.graphHostEl) this.graphHostEl.hidden = true;
      if (this.trailHostEl) this.trailHostEl.hidden = true;
      this.emptyState?.show(m.pickTwoPeople);
      return;
    }

    const queryOpts = {
      mode: this.settings.mode,
      maxPaths: this.showAllBloodPaths
        ? Math.max(this.settings.maxPaths, 10)
        : this.settings.maxPaths,
      includeLongerBloodPaths: this.showAllBloodPaths,
    };

    let result = findRelationships(this.graph, this.personAId, this.personBId, queryOpts);

    // Lazy remote source fallback: expand ancestors + neighborhoods if disconnected or missing
    if (
      !this.ctx.init.sourceInfo.isEager &&
      (!this.graph.peopleById.has(this.personAId) ||
        !this.graph.peopleById.has(this.personBId) ||
        result.paths.length === 0)
    ) {
      this.emptyState?.show(m.loading);
      const expanded = await this.expandLazyPairIfNeeded(this.personAId, this.personBId, token);
      if (this.destroyed || !token.isCurrent()) return;
      if (expanded) {
        this.pickerAEl?.setSelectedId(this.personAId);
        this.pickerBEl?.setSelectedId(this.personBId);
        result = findRelationships(this.graph, this.personAId, this.personBId, queryOpts);
      }
    }

    this.lastResult = result;
    if (this.activePathIndex >= result.paths.length) {
      this.activePathIndex = 0;
    }

    this.renderSummary();
    this.renderActiveView(true);
    this.refreshSelectionVisuals();

    const activePath = this.getActivePath();
    if (activePath && this.settings.showPortraits) {
      this.schedulePortraits(activePath, token);
    }
  }

  private getActivePath(): RelationshipPath | null {
    if (!this.lastResult || this.lastResult.paths.length === 0) return null;
    return this.lastResult.paths[this.activePathIndex] ?? this.lastResult.paths[0] ?? null;
  }

  private shouldShowTrail(): boolean {
    if (this.settings.viewLayout === 'trail') return true;
    if (this.settings.viewLayout === 'graph') return false;
    return this.stageWidth < NARROW_BREAKPOINT_PX;
  }

  private getPortraitMapForPath(path: RelationshipPath): Map<string, string> {
    const urls = new Map<string, string>();
    const ids = new Set<string>([...path.nodeIds, ...path.mrcaIds]);
    for (const pid of ids) {
      const mid = this.graph.peopleById.get(pid)?.primaryMediaId;
      if (!mid) continue;
      const cached = this.mediaCache.peek(mid);
      if (cached) urls.set(mid, cached);
    }
    return urls;
  }

  private schedulePortraits(path: RelationshipPath, token: RenderToken): void {
    const ids = new Set<string>([...path.nodeIds, ...path.mrcaIds]);
    const pending: string[] = [];
    for (const pid of ids) {
      const mid = this.graph.peopleById.get(pid)?.primaryMediaId;
      if (mid && this.mediaCache.peek(mid) === undefined && !pending.includes(mid)) {
        pending.push(mid);
      }
    }
    if (pending.length === 0) return;

    let nextIdx = 0;
    const workers = Math.min(MEDIA_CONCURRENCY, pending.length);
    const run = async () => {
      while (nextIdx < pending.length) {
        if (this.destroyed || !token.isCurrent()) return;
        const mid = pending[nextIdx++]!;
        try {
          const url = await this.mediaCache.get(mid, { signal: token.signal });
          if (url && !this.destroyed && token.isCurrent()) {
            this.renderActiveView(false);
          }
        } catch (err) {
          if (isCancelledError(err)) return;
        }
      }
    };
    for (let i = 0; i < workers; i++) {
      void run();
    }
  }

  private renderSummary(): void {
    const summaryEl = this.summaryEl;
    if (!summaryEl) return;

    const m = getMessages(this.locale);
    const activePath = this.getActivePath();

    if (!this.lastResult || !activePath) {
      summaryEl.hidden = true;
      return;
    }

    const personA = this.graph.peopleById.get(activePath.fromId);
    const personB = this.graph.peopleById.get(activePath.toId);
    const nameA = personA ? formatPersonDisplayName(personA, m.unknownName) : m.unknownName;
    const nameB = personB ? formatPersonDisplayName(personB, m.unknownName) : m.unknownName;

    const label = capitalizeFirst(formatRelationshipLabel(activePath.classification, this.locale));
    const sentence = formatRelationshipSentence(
      nameA,
      nameB,
      activePath.classification,
      this.locale,
    );

    const chips: string[] = [];
    if (activePath.degrees > 0) {
      chips.push(`<span class="rf-chip">${escapeHtml(m.degrees(activePath.degrees))}</span>`);
    }
    if (activePath.marriageCount > 0) {
      chips.push(
        `<span class="rf-chip">${escapeHtml(m.marriages(activePath.marriageCount))}</span>`,
      );
    }
    if (activePath.isBlood && activePath.upSteps >= 1 && activePath.downSteps >= 1) {
      const mrcaNames = activePath.mrcaIds
        .map((id) => {
          const p = this.graph.peopleById.get(id);
          return p ? formatPersonDisplayName(p, m.unknownName) : null;
        })
        .filter((s): s is string => Boolean(s));
      if (mrcaNames.length > 0) {
        chips.push(
          `<span class="rf-chip rf-chip-mrca">${escapeHtml(m.commonAncestorLabel)}: ${escapeHtml(mrcaNames.join(' & '))}</span>`,
        );
      }
    }
    if (activePath.isHalf) {
      chips.push(`<span class="rf-chip">${escapeHtml(m.badgeHalf)}</span>`);
    }
    if (
      this.lastResult.areSpouses &&
      activePath.isBlood &&
      activePath.classification.kind !== 'self'
    ) {
      chips.push(`<span class="rf-chip">${escapeHtml(m.badgeAlsoSpouses)}</span>`);
    }
    if (activePath.hasNonBiologicalLink) {
      chips.push(`<span class="rf-chip">${escapeHtml(m.badgeNonBio)}</span>`);
    }
    if (
      activePath.isBlood &&
      !activePath.hasNonBiologicalLink &&
      this.lastResult.estimatedSharedDna !== null &&
      activePath.classification.kind !== 'self'
    ) {
      const pct = formatSharedDnaPercent(this.lastResult.estimatedSharedDna);
      chips.push(`<span class="rf-chip rf-chip-dna">${escapeHtml(m.sharedDnaEst(pct))}</span>`);
    }
    const displayedBloodCount = this.lastResult.paths.filter((p) => p.isBlood).length;
    if (!this.showAllBloodPaths && this.lastResult.totalBloodPaths > displayedBloodCount) {
      const extra = this.lastResult.totalBloodPaths - displayedBloodCount;
      chips.push(
        `<button type="button" class="rf-chip rf-chip-btn" data-action="toggle-all-blood">${escapeHtml(m.moreBloodPaths(extra))}</button>`,
      );
    } else if (this.showAllBloodPaths && this.lastResult.totalBloodPaths > 1) {
      chips.push(
        `<button type="button" class="rf-chip rf-chip-btn" data-action="toggle-all-blood">${escapeHtml(m.showShortestOnly)}</button>`,
      );
    }

    let pathTabsHtml = '';
    if (this.lastResult.paths.length > 1) {
      const tabs = this.lastResult.paths
        .map((p, idx) => {
          const tabRel = capitalizeFirst(formatRelationshipLabel(p.classification, this.locale));
          const selected = idx === this.activePathIndex;
          return `<button type="button" class="rf-path-tab" role="tab" aria-selected="${selected}" data-path-idx="${idx}">${escapeHtml(m.pathTab(idx + 1, this.lastResult!.paths.length))} · ${escapeHtml(tabRel)}</button>`;
        })
        .join('');
      pathTabsHtml = `<div class="rf-paths-row" role="tablist">${tabs}</div>`;
    }

    summaryEl.innerHTML =
      `<div class="rf-summary-top">` +
      `<div class="rf-headline-wrap">` +
      `<h2 class="rf-headline">${escapeHtml(label)}</h2>` +
      `<p class="rf-sentence">${escapeHtml(sentence)}</p>` +
      `</div>` +
      `</div>` +
      (chips.length > 0 ? `<div class="rf-meta-row">${chips.join('')}</div>` : '') +
      pathTabsHtml;

    summaryEl.hidden = false;

    summaryEl
      .querySelector<HTMLButtonElement>('[data-action="toggle-all-blood"]')
      ?.addEventListener('click', () => {
        this.showAllBloodPaths = !this.showAllBloodPaths;
        this.activePathIndex = 0;
        void this.recomputeAndRender();
      });

    summaryEl.querySelectorAll<HTMLButtonElement>('[data-path-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-path-idx'));
        if (!Number.isFinite(idx) || idx === this.activePathIndex) return;
        this.activePathIndex = idx;
        this.persistState();
        this.renderSummary();
        this.renderActiveView(true);
        const p = this.getActivePath();
        if (p && this.settings.showPortraits) {
          this.schedulePortraits(p, this.renderCtrl.begin());
        }
      });
    });
  }

  private renderActiveView(refitViewport: boolean): void {
    const m = getMessages(this.locale);
    const activePath = this.getActivePath();

    if (!activePath) {
      if (this.graphHostEl) this.graphHostEl.hidden = true;
      if (this.trailHostEl) this.trailHostEl.hidden = true;

      if (this.lastResult && this.personAId && this.personBId) {
        const msg =
          this.settings.mode === 'blood' ? m.noBloodRelationshipFound : m.noRelationshipFound;
        if (this.emptyState) {
          this.emptyState.element.innerHTML =
            `<div>${escapeHtml(msg)}</div>` +
            (this.settings.mode === 'blood'
              ? `<button type="button" class="rf-empty-action" data-action="include-marriages">${escapeHtml(m.tryIncludingMarriages)}</button>`
              : '');
          this.emptyState.element.hidden = false;
          this.emptyState.element
            .querySelector('[data-action="include-marriages"]')
            ?.addEventListener('click', () => {
              this.settings = { ...this.settings, mode: 'closest' };
              void this.recomputeAndRender();
            });
        }
      }
      return;
    }

    this.emptyState?.hide();
    const portraits = this.getPortraitMapForPath(activePath);
    const renderOpts = {
      graph: this.graph,
      path: activePath,
      settings: this.settings,
      locale: this.locale,
      selectedPersonId: this.selectedPersonId,
      portraitUrls: portraits,
    };

    // Always render SVG so SVG/PNG/print exports are immediately up to date even in Trail view.
    const svgEl = this.viewport?.getSvg();
    if (svgEl) {
      const layout = renderRelationshipSvg(svgEl, renderOpts);
      this.viewport?.setChartSize([layout.width, layout.height]);
      if (refitViewport) {
        this.viewport?.resetZoomFlag();
      }
    }

    const showTrail = this.shouldShowTrail();
    if (this.graphHostEl) this.graphHostEl.hidden = showTrail;
    if (this.trailHostEl) {
      this.trailHostEl.hidden = !showTrail;
      if (showTrail) {
        this.trailHostEl.innerHTML = renderTrailHtml(renderOpts);
      }
    }

    if (!showTrail && refitViewport) {
      this.viewport?.fitToViewport();
    }
  }

  private refreshSelectionVisuals(): void {
    const svgEl = this.viewport?.getSvg();
    if (svgEl) {
      updateSvgSelection(svgEl, this.selectedPersonId);
    }

    if (this.trailHostEl && !this.trailHostEl.hidden) {
      this.trailHostEl.querySelectorAll<HTMLElement>('.rf-trail-card').forEach((card) => {
        const pid = card.getAttribute('data-person-id');
        card.classList.toggle('rf-trail-selected', Boolean(pid && pid === this.selectedPersonId));
      });
    }
  }

  // ── OAKS Lifecycle Handlers ──────────────────────────────────────────────

  async onRootPersonChange(personId: string | null): Promise<void> {
    this.rootPersonId = personId;
    if (!this.personAId && personId) {
      this.personAId = personId;
      this.pickerAEl?.setSelectedId(personId);
    }
    if (personId) {
      const target = this.selectedPersonId ?? personId;
      if (target !== this.personBId) {
        this.personBId = target;
        this.activePathIndex = 0;
        this.showAllBloodPaths = false;
        this.pickerBEl?.setSelectedId(target);
        this.persistState();
        await this.recomputeAndRender();
        return;
      }
    }
    this.refreshSelectionVisuals();
  }

  async onSelectedPersonChange(personId: string | null): Promise<void> {
    this.selectedPersonId = personId;
    if (personId && personId !== this.personBId) {
      this.personBId = personId;
      this.activePathIndex = 0;
      this.showAllBloodPaths = false;
      this.pickerBEl?.setSelectedId(personId);
      this.persistState();
      await this.recomputeAndRender();
      return;
    }
    this.refreshSelectionVisuals();
  }

  async onSettingsChange(raw: SettingsValues): Promise<void> {
    const prev = this.settings;
    this.settings = parseSettings(raw);
    const needsRecompute =
      prev.mode !== this.settings.mode || prev.maxPaths !== this.settings.maxPaths;
    if (needsRecompute) {
      await this.recomputeAndRender();
    } else {
      const refit =
        prev.viewLayout !== this.settings.viewLayout ||
        prev.siblingStyle !== this.settings.siblingStyle ||
        prev.showGenGrid !== this.settings.showGenGrid;
      this.renderSummary();
      this.renderActiveView(refit);
    }
  }

  onLocaleChange(nextLocale: string): void {
    this.locale = nextLocale;
    const m = getMessages(this.locale);
    this.ctx.setSettingsSchema(buildSettingsSchema(this.locale));
    this.pickerAEl?.setPlaceholder(m.personAPlaceholder);
    this.pickerBEl?.setPlaceholder(m.personBPlaceholder);
    if (this.swapBtn) {
      this.swapBtn.title = m.swapTooltip;
      this.swapBtn.setAttribute('aria-label', m.swapTooltip);
    }
    this.viewport?.setAriaLabel(m.title);
    this.viewport?.setToolbarLabels({
      zoomIn: m.zoomIn,
      zoomOut: m.zoomOut,
      zoomFit: m.fitView,
    });
    this.rebuildIndex();
    this.updateNoticeBanner();
    if (this.loadFailed) {
      this.renderErrorState();
      return;
    }
    this.renderSummary();
    this.renderActiveView(false);
    this.refreshSelectionVisuals();
  }

  onThemeChange(nextTheme: ThemeMode): void {
    this.theme = nextTheme === 'dark' ? 'dark' : 'light';
    applyOaksTheme(this.theme);
    this.viewport?.setTheme(this.theme);
  }

  async onExport(format: ExportFormat, options?: ExportOptions): Promise<ExportResult> {
    return exportRelationship({
      format,
      options,
      svgEl: this.viewport?.getSvg() ?? null,
      graph: this.graph,
      path: this.getActivePath(),
      siblingStyle: this.settings.siblingStyle,
      locale: this.locale,
    });
  }

  destroy(): void {
    this.destroyed = true;
    this.renderCtrl.cancel();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.pickerAEl?.destroy();
    this.pickerBEl?.destroy();
    this.viewport?.destroy();
    this.mediaCache.clear();
    this.styleEl?.remove();
    this.styleEl = null;
    if (this.rootEl) {
      this.rootEl.remove();
      this.rootEl = null;
    }
  }
}

/**
 * Creates isolated OAKS v1 plugin callbacks for `relationship-finder-oaks`.
 * Exported as a factory so Vitest tests can mount independent instances via `createMockPluginHost`.
 */
export function createRelationshipFinderPluginCallbacks(): OaksPluginCallbacks<'hub' | 'simple'> {
  let controller: RelationshipFinderController | null = null;

  return {
    async onInit(init, ctx) {
      controller = new RelationshipFinderController(init, ctx);
      await controller.mount();
      return {
        settingsSchema: buildSettingsSchema(init.locale),
        supportedExports: SUPPORTED_EXPORTS,
      };
    },
    async onRootPersonChange(personId) {
      await controller?.onRootPersonChange(personId);
    },
    async onSelectedPersonChange(personId) {
      await controller?.onSelectedPersonChange(personId);
    },
    async onSettingsChange(settings) {
      await controller?.onSettingsChange(settings);
    },
    onLocaleChange(locale) {
      controller?.onLocaleChange(locale);
    },
    onThemeChange(theme) {
      controller?.onThemeChange(theme);
    },
    async onExport(format, options) {
      if (!controller) throw new Error('Plugin not initialized');
      return controller.onExport(format, options);
    },
    onDestroy() {
      controller?.destroy();
      controller = null;
    },
  };
}

autoMountPlugin(createRelationshipFinderPluginCallbacks);
