// @vitest-environment jsdom
import { createMockPluginHost } from '@oaksjs/devtools/test-harness';
import { createPlugin, type SimpleData } from '@oaksjs/plugin';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRelationshipFinderPluginCallbacks } from './index.js';

const SAMPLE_DATA: SimpleData = {
  individuals: [
    {
      id: 'gf',
      name: { given: 'Piotr', surname: 'Nowak', full: 'Piotr Nowak' },
      sex: 'M',
      birth: { date: { year: 1920 } },
      death: { date: { year: 1995 } },
      famc: [],
      fams: ['fg'],
      mediaIds: [],
    },
    {
      id: 'gm',
      name: { given: 'Zofia', surname: 'Nowak', full: 'Zofia Nowak' },
      sex: 'F',
      birth: { date: { year: 1922 } },
      famc: [],
      fams: ['fg'],
      mediaIds: [],
    },
    {
      id: 'dad',
      name: { given: 'Jan', surname: 'Nowak', full: 'Jan Nowak' },
      sex: 'M',
      famc: ['fg'],
      fams: ['fp'],
      mediaIds: [],
    },
    {
      id: 'aunt',
      name: { given: 'Anna', surname: 'Nowak', full: 'Anna Nowak' },
      sex: 'F',
      famc: ['fg'],
      fams: ['fa'],
      mediaIds: [],
    },
    {
      id: 'me',
      name: { given: 'Adam', surname: 'Nowak', full: 'Adam Nowak' },
      sex: 'M',
      famc: ['fp'],
      fams: ['fm'],
      mediaIds: [],
    },
    {
      id: 'wife',
      name: { given: 'Agnieszka', surname: 'Lis', full: 'Agnieszka Lis' },
      sex: 'F',
      famc: ['fw'],
      fams: ['fm'],
      mediaIds: [],
    },
    {
      id: 'wMom',
      name: { given: 'Barbara', surname: 'Lis', full: 'Barbara Lis' },
      sex: 'F',
      famc: [],
      fams: ['fw'],
      mediaIds: [],
    },
    {
      id: 'cousin',
      name: { given: 'Paweł', surname: 'Zieliński', full: 'Paweł Zieliński' },
      sex: 'M',
      famc: ['fa'],
      fams: [],
      mediaIds: [],
    },
  ],
  families: [
    { id: 'fg', husb: 'gf', wife: 'gm', children: ['dad', 'aunt'] },
    { id: 'fp', husb: 'dad', children: ['me'] },
    { id: 'fa', wife: 'aunt', children: ['cousin'] },
    { id: 'fm', husb: 'me', wife: 'wife', children: [] },
    { id: 'fw', wife: 'wMom', children: ['wife'] },
  ],
};

describe('relationship-finder-oaks OAKS lifecycle', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    document.body.innerHTML = '';
    document.head.innerHTML = '';
  });

  it('tracks selected person automatically (Scenario 1) and renders headline + SVG graph', async () => {
    const host = createMockPluginHost({
      defaultData: SAMPLE_DATA,
      allowedQueries: ['getAll', 'getPeople', 'getAncestors', 'getDescendants'],
    });
    const plugin = createPlugin(createRelationshipFinderPluginCallbacks(), { port: host.port });

    await host.waitForBooted();
    const ready = await host.init({
      rootPersonId: 'me',
      selectedPersonId: 'cousin',
      locale: 'en',
      theme: 'light',
    });

    expect(ready.supportedExports).toEqual(['svg', 'png', 'print-html']);
    expect(ready.settingsSchema.sections.length).toBe(2);

    expect(document.querySelector('.rf-headline')?.textContent).toBe('1st cousin');
    expect(document.querySelectorAll('g.rf-node').length).toBeGreaterThanOrEqual(5);
    // No visible bottom selection pill, no follow-selected toggle, and no copy button
    expect(document.querySelector('.oaks-selection-pill:not([hidden])')).toBeNull();
    expect(document.querySelector('.rf-follow-btn')).toBeNull();
    expect(document.querySelector('[data-action="copy"]')).toBeNull();

    // Selecting another person in a sibling pane updates Person B automatically
    await host.setSelectedPerson('wMom');
    expect(document.querySelector('.rf-headline')?.textContent).toBe('Mother-in-law');

    // Switching to Polish updates headline and schema
    await host.setLocale('pl');
    expect(document.querySelector('.rf-headline')?.textContent).toBe('Teściowa');

    // Switching to dark theme applies data-theme="dark"
    await host.setTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');

    plugin.destroy();
    host.close();
    expect(document.getElementById('relationship-finder-styles')).toBeNull();
  });

  it('supports switching to blood-only mode, Trail layout, and SVG + print-html exports', async () => {
    const host = createMockPluginHost({
      defaultData: SAMPLE_DATA,
      allowedQueries: ['getAll', 'getPeople', 'getAncestors', 'getDescendants'],
    });
    const plugin = createPlugin(createRelationshipFinderPluginCallbacks(), { port: host.port });

    await host.waitForBooted();
    await host.init({
      rootPersonId: 'me',
      selectedPersonId: 'wMom',
      locale: 'en',
      theme: 'light',
    });
    expect(document.querySelector('.rf-headline')?.textContent).toBe('Mother-in-law');

    // Switch to blood-only -> no blood path to mother-in-law
    await host.setSettings({ mode: 'blood' });
    expect(document.querySelector('.rf-empty-state')?.textContent).toContain(
      'No blood relationship',
    );

    // Switch back to closest + explicit trail layout
    await host.setSettings({ mode: 'closest', viewLayout: 'trail' });
    expect(document.querySelector('.rf-trail-list')).not.toBeNull();
    expect(document.querySelectorAll('.rf-trail-card').length).toBe(3);

    // Exports work even when Trail view is active
    const svgRes = await host.exportChart('svg');
    expect(svgRes.mimeType).toBe('image/svg+xml');
    expect(String(svgRes.data)).toContain('<svg');

    const printRes = await host.exportChart('print-html');
    expect(printRes.mimeType).toBe('text/html');
    expect(String(printRes.data)).toContain('Mother-in-law');

    plugin.destroy();
    host.close();
  });

  it('swaps Person A and Person B and emits selectPerson on node click', async () => {
    const host = createMockPluginHost({
      defaultData: SAMPLE_DATA,
      allowedQueries: ['getAll', 'getPeople', 'getAncestors', 'getDescendants'],
    });
    const plugin = createPlugin(createRelationshipFinderPluginCallbacks(), { port: host.port });

    await host.waitForBooted();
    await host.init({
      rootPersonId: 'me',
      selectedPersonId: 'gf',
      locale: 'en',
    });
    expect(document.querySelector('.rf-headline')?.textContent).toBe('Grandfather');

    // Click swap button
    const swapBtn = document.querySelector<HTMLButtonElement>('button[aria-label="Swap people"]');
    expect(swapBtn).not.toBeNull();
    swapBtn!.click();
    await host.flush(20);
    expect(document.querySelector('.rf-headline')?.textContent).toBe('Grandson');

    // Clicking an intermediate card selects that person without breaking the active pair
    const dadNode = document.querySelector<SVGGElement>('g.rf-node[data-person-id="dad"]');
    expect(dadNode).not.toBeNull();
    dadNode!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await host.flush(20);
    expect(host.selectedPeople).toContain('dad');
    expect(document.querySelector('.rf-headline')?.textContent).toBe('Grandson');

    plugin.destroy();
    host.close();
  });

  it('expands lazy remote sources via getAncestors when a pair is outside initial getAll', async () => {
    const partialSlice: SimpleData = {
      individuals: [SAMPLE_DATA.individuals[4]!], // only 'me'
      families: [],
    };
    const host = createMockPluginHost({
      defaultData: partialSlice,
      sourceInfo: { isEager: false },
      allowedQueries: ['getAll', 'getPeople', 'getAncestors', 'getDescendants'],
      onGetAll: () => ({ format: 'simple', data: partialSlice, complete: false }),
      onGetAncestors: () => ({ format: 'simple', data: SAMPLE_DATA, complete: false }),
      onGetPeople: () => ({ format: 'simple', data: SAMPLE_DATA, complete: false }),
    });
    const plugin = createPlugin(createRelationshipFinderPluginCallbacks(), { port: host.port });

    await host.waitForBooted();
    await host.init({
      rootPersonId: 'me',
      selectedPersonId: 'cousin',
      locale: 'en',
    });

    expect(host.queries.some((q) => q.method === 'getAncestors')).toBe(true);
    expect(document.querySelector('.rf-headline')?.textContent).toBe('1st cousin');

    plugin.destroy();
    host.close();
  });

  it('lets the user click the "+1 other blood path" chip to expand secondary blood paths', async () => {
    const endogamousData: SimpleData = {
      individuals: [
        {
          id: 'anc',
          name: { full: 'Old Ancestor' },
          sex: 'M',
          famc: [],
          fams: ['f0'],
          mediaIds: [],
        },
        {
          id: 'mid',
          name: { full: 'Mid Ancestor' },
          sex: 'M',
          famc: ['f0'],
          fams: ['f1'],
          mediaIds: [],
        },
        { id: 'mom', name: { full: 'Mother' }, sex: 'F', famc: ['f1'], fams: ['f2'], mediaIds: [] },
        { id: 'dad', name: { full: 'Father' }, sex: 'M', famc: ['f0'], fams: ['f2'], mediaIds: [] },
        { id: 'child', name: { full: 'Child' }, sex: 'M', famc: ['f2'], fams: [], mediaIds: [] },
      ],
      families: [
        { id: 'f0', husb: 'anc', children: ['dad', 'mid'] },
        { id: 'f1', husb: 'mid', children: ['mom'] },
        { id: 'f2', husb: 'dad', wife: 'mom', children: ['child'] },
      ],
    };

    const host = createMockPluginHost({
      defaultData: endogamousData,
      allowedQueries: ['getAll', 'getPeople', 'getAncestors', 'getDescendants'],
    });
    const plugin = createPlugin(createRelationshipFinderPluginCallbacks(), { port: host.port });

    await host.waitForBooted();
    await host.init({
      rootPersonId: 'child',
      selectedPersonId: 'anc',
      locale: 'en',
    });

    // Initially shows only the shortest path (Grandfather) + clickable expand chip
    expect(document.querySelector('.rf-headline')?.textContent).toBe('Grandfather');
    expect(document.querySelectorAll('.rf-path-tab')).toHaveLength(0);
    const toggleBtn = document.querySelector<HTMLButtonElement>('[data-action="toggle-all-blood"]');
    expect(toggleBtn?.textContent).toContain('Show +1 other blood path');

    // Clicking the chip expands all blood paths and displays switcher tabs
    toggleBtn!.click();
    await host.flush(20);
    expect(document.querySelectorAll('.rf-path-tab')).toHaveLength(2);
    expect(
      document.querySelector<HTMLButtonElement>('[data-action="toggle-all-blood"]')?.textContent,
    ).toBe('Shortest only');

    // Switching to Path 2 shows Great-grandfather
    const tabs = document.querySelectorAll<HTMLButtonElement>('.rf-path-tab');
    tabs[1]!.click();
    await host.flush(20);
    expect(document.querySelector('.rf-headline')?.textContent).toBe('Great-grandfather');

    plugin.destroy();
    host.close();
  });
});
