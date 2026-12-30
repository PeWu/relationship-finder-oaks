import type { SimpleData, SimpleFamily, SimpleIndividual } from '@oaksjs/plugin/types';
import { describe, expect, it } from 'vitest';
import { buildFamilyGraph, findRelationships } from './graph.js';
import { formatRelationshipLabel, formatSharedDnaPercent } from './kinship.js';

function person(id: string, full: string, sex: SimpleIndividual['sex'] = 'M'): SimpleIndividual {
  return {
    id,
    name: { full },
    sex,
    famc: [],
    fams: [],
    mediaIds: [],
  };
}

function makeFixtureTree(): SimpleData {
  // Extended tree covering direct ancestors, siblings, half-siblings, cousins, removed cousins,
  // wife's grandmother (in-law composition), brother-in-law, step-parent, and disconnected island.
  const individuals: SimpleIndividual[] = [
    // Great-grandparents
    person('ggf', 'Kazimierz Nowak', 'M'),
    person('ggm', 'Helena Nowak', 'F'),
    // Grandparents (paternal)
    person('gf', 'Piotr Nowak', 'M'),
    person('gm', 'Zofia Nowak', 'F'),
    // Great-uncle
    person('guncle', 'Stefan Nowak', 'M'),
    // Parents & aunts/uncles
    person('dad', 'Jan Nowak', 'M'),
    person('mom', 'Maria Kowalska', 'F'),
    person('stepmom', 'Ewa Wiśniewska', 'F'),
    person('aunt', 'Anna Nowak', 'F'),
    person('auntHusb', 'Marek Zieliński', 'M'),
    // First cousin once removed (child of great-uncle)
    person('c1r1', 'Tadeusz Nowak', 'M'),
    // Self, siblings, half-sibling, spouse, cousins
    person('me', 'Adam Nowak', 'M'),
    person('sis', 'Katarzyna Nowak', 'F'),
    person('halfbro', 'Tomasz Nowak', 'M'),
    person('wife', 'Agnieszka Lis', 'F'),
    person('cousin1', 'Paweł Zieliński', 'M'),
    person('cousin2', 'Julia Nowak', 'F'), // 2nd cousin (child of Tadeusz)
    // Wife's family
    person('wMom', 'Barbara Lis', 'F'),
    person('wDad', 'Andrzej Lis', 'M'),
    person('wBro', 'Michał Lis', 'M'),
    person('wGm', 'Jadwiga Lis', 'F'),
    // Child & child's spouse
    person('son', 'Filip Nowak', 'M'),
    person('sonWife', 'Natalia Kamińska', 'F'),
    // Disconnected person
    person('stranger', 'Jan Kowal', 'M'),
  ];

  const families: SimpleFamily[] = [
    { id: 'f_gg', husb: 'ggf', wife: 'ggm', children: ['gf', 'guncle'] },
    { id: 'f_g', husb: 'gf', wife: 'gm', children: ['dad', 'aunt'] },
    { id: 'f_gu', husb: 'guncle', children: ['c1r1'] },
    { id: 'f_c1r1', husb: 'c1r1', children: ['cousin2'] },
    { id: 'f_p', husb: 'dad', wife: 'mom', children: ['me', 'sis'] },
    { id: 'f_p2', husb: 'dad', wife: 'stepmom', children: ['halfbro'] },
    { id: 'f_aunt', husb: 'auntHusb', wife: 'aunt', children: ['cousin1'] },
    { id: 'f_me', husb: 'me', wife: 'wife', children: ['son'] },
    { id: 'f_son', husb: 'son', wife: 'sonWife', children: [] },
    { id: 'f_w', husb: 'wDad', wife: 'wMom', children: ['wife', 'wBro'] },
    { id: 'f_wg', wife: 'wGm', children: ['wMom'] },
  ];

  return { individuals, families };
}

describe('findRelationships', () => {
  const graph = buildFamilyGraph(makeFixtureTree());

  it('handles self', () => {
    const res = findRelationships(graph, 'me', 'me');
    expect(res.paths).toHaveLength(1);
    expect(res.paths[0]!.classification).toEqual({ kind: 'self' });
    expect(res.estimatedSharedDna).toBeNull();
  });

  it('computes direct ancestors and descendants accurately', () => {
    const gf = findRelationships(graph, 'me', 'gf');
    expect(gf.paths[0]!.classification).toMatchObject({
      kind: 'direct-ancestor',
      generations: 2,
      targetSex: 'M',
      lineage: 'paternal',
    });
    expect(formatRelationshipLabel(gf.paths[0]!.classification, 'en')).toBe('grandfather');
    expect(formatRelationshipLabel(gf.paths[0]!.classification, 'pl')).toBe('dziadek');
    expect(formatSharedDnaPercent(gf.estimatedSharedDna!)).toBe('25%');

    const ggf = findRelationships(graph, 'me', 'ggf');
    expect(formatRelationshipLabel(ggf.paths[0]!.classification, 'en')).toBe('great-grandfather');
    expect(formatRelationshipLabel(ggf.paths[0]!.classification, 'pl')).toBe('pradziadek');

    const gs = findRelationships(graph, 'gf', 'me');
    expect(formatRelationshipLabel(gs.paths[0]!.classification, 'en')).toBe('grandson');
    expect(formatRelationshipLabel(gs.paths[0]!.classification, 'pl')).toBe('wnuk');
  });

  it('distinguishes full siblings from half-siblings and computes shared DNA', () => {
    const full = findRelationships(graph, 'me', 'sis');
    expect(full.paths[0]!.isHalf).toBe(false);
    expect(full.paths[0]!.isCoupleMrca).toBe(true);
    expect(formatRelationshipLabel(full.paths[0]!.classification, 'en')).toBe('sister');
    expect(formatSharedDnaPercent(full.estimatedSharedDna!)).toBe('50%');

    const half = findRelationships(graph, 'me', 'halfbro');
    expect(half.paths[0]!.isHalf).toBe(true);
    expect(half.paths[0]!.isCoupleMrca).toBe(false);
    expect(formatRelationshipLabel(half.paths[0]!.classification, 'en')).toBe('half-brother');
    expect(formatRelationshipLabel(half.paths[0]!.classification, 'pl')).toBe('brat przyrodni');
    expect(formatSharedDnaPercent(half.estimatedSharedDna!)).toBe('25%');
  });

  it('computes cousins and removed cousins accurately', () => {
    const c1 = findRelationships(graph, 'me', 'cousin1');
    expect(formatRelationshipLabel(c1.paths[0]!.classification, 'en')).toBe('1st cousin');
    expect(formatRelationshipLabel(c1.paths[0]!.classification, 'pl')).toBe('kuzyn');
    expect(formatSharedDnaPercent(c1.estimatedSharedDna!)).toBe('12.5%');

    const c1r1 = findRelationships(graph, 'me', 'c1r1');
    expect(formatRelationshipLabel(c1r1.paths[0]!.classification, 'en')).toBe(
      '1st cousin once removed',
    );
    expect(formatRelationshipLabel(c1r1.paths[0]!.classification, 'pl')).toBe('kuzyn rodzica');
    expect(formatSharedDnaPercent(c1r1.estimatedSharedDna!)).toBe('6.25%');

    const c2 = findRelationships(graph, 'me', 'cousin2');
    expect(formatRelationshipLabel(c2.paths[0]!.classification, 'en')).toBe('2nd cousin');
    expect(formatRelationshipLabel(c2.paths[0]!.classification, 'pl')).toBe('kuzynka 2. stopnia');
  });

  it('finds marital and in-law paths including wife grandmother and uncle by marriage', () => {
    const wGm = findRelationships(graph, 'me', 'wGm');
    expect(wGm.paths.length).toBeGreaterThanOrEqual(1);
    expect(formatRelationshipLabel(wGm.paths[0]!.classification, 'en')).toBe("wife's grandmother");
    expect(formatRelationshipLabel(wGm.paths[0]!.classification, 'pl')).toBe('babcia żony');

    const wBro = findRelationships(graph, 'me', 'wBro');
    expect(formatRelationshipLabel(wBro.paths[0]!.classification, 'en')).toBe('brother-in-law');
    expect(formatRelationshipLabel(wBro.paths[0]!.classification, 'pl')).toBe('szwagier');

    const auntHusb = findRelationships(graph, 'me', 'auntHusb');
    expect(formatRelationshipLabel(auntHusb.paths[0]!.classification, 'en')).toBe("aunt's husband");
    expect(formatRelationshipLabel(auntHusb.paths[0]!.classification, 'pl')).toBe('mąż ciotki');

    const stepmom = findRelationships(graph, 'me', 'stepmom');
    expect(formatRelationshipLabel(stepmom.paths[0]!.classification, 'en')).toBe('stepmother');
    expect(formatRelationshipLabel(stepmom.paths[0]!.classification, 'pl')).toBe('macocha');

    const dil = findRelationships(graph, 'me', 'sonWife');
    expect(formatRelationshipLabel(dil.paths[0]!.classification, 'en')).toBe('daughter-in-law');
    expect(formatRelationshipLabel(dil.paths[0]!.classification, 'pl')).toBe('synowa');
  });

  it('returns empty paths in blood-only mode for in-laws and disconnected people', () => {
    const wGmBlood = findRelationships(graph, 'me', 'wGm', { mode: 'blood' });
    expect(wGmBlood.paths).toHaveLength(0);
    expect(wGmBlood.estimatedSharedDna).toBeNull();

    const stranger = findRelationships(graph, 'me', 'stranger', { mode: 'any' });
    expect(stranger.paths).toHaveLength(0);
  });

  it('detects double first cousins (pedigree collapse) and sums shared DNA across both couples', () => {
    const data: SimpleData = {
      individuals: [
        person('a1', 'Grandpa A', 'M'),
        person('a2', 'Grandma A', 'F'),
        person('b1', 'Grandpa B', 'M'),
        person('b2', 'Grandma B', 'F'),
        person('broA', 'Father 1', 'M'),
        person('sisA', 'Mother 2', 'F'),
        person('sisB', 'Mother 1', 'F'),
        person('broB', 'Father 2', 'M'),
        person('c1', 'Cousin One', 'M'),
        person('c2', 'Cousin Two', 'F'),
      ],
      families: [
        { id: 'fa', husb: 'a1', wife: 'a2', children: ['broA', 'sisA'] },
        { id: 'fb', husb: 'b1', wife: 'b2', children: ['sisB', 'broB'] },
        { id: 'f1', husb: 'broA', wife: 'sisB', children: ['c1'] },
        { id: 'f2', husb: 'broB', wife: 'sisA', children: ['c2'] },
      ],
    };
    const g = buildFamilyGraph(data);
    const res = findRelationships(g, 'c1', 'c2', { mode: 'blood' });
    expect(res.totalBloodPaths).toBe(2);
    expect(res.paths).toHaveLength(2);
    expect(formatSharedDnaPercent(res.estimatedSharedDna!)).toBe('25%');
  });

  it('flags PEDI adopted links and excludes them from biological shared DNA', () => {
    const data: SimpleData = {
      individuals: [person('dad', 'Father', 'M'), person('kid', 'Adopted Child', 'F')],
      families: [{ id: 'f1', husb: 'dad', children: ['kid'] }],
    };
    const pedigrees = new Map<string, string>([['kid|f1', 'adopted']]);
    const g = buildFamilyGraph(data, pedigrees);
    const res = findRelationships(g, 'dad', 'kid', { mode: 'blood' });
    expect(res.paths).toHaveLength(1);
    expect(res.paths[0]!.hasNonBiologicalLink).toBe(true);
    expect(res.paths[0]!.steps[0]!.pedigree).toBe('adopted');
    expect(res.estimatedSharedDna).toBeNull();
  });

  it('sets areSpouses when married partners are also blood relatives', () => {
    const data: SimpleData = {
      individuals: [
        person('gf', 'Grandpa', 'M'),
        person('p1', 'Parent 1', 'M'),
        person('p2', 'Parent 2', 'F'),
        person('c1', 'Cousin 1', 'M'),
        person('c2', 'Cousin 2', 'F'),
      ],
      families: [
        { id: 'fg', husb: 'gf', children: ['p1', 'p2'] },
        { id: 'f1', husb: 'p1', children: ['c1'] },
        { id: 'f2', wife: 'p2', children: ['c2'] },
        { id: 'fm', husb: 'c1', wife: 'c2', children: [] },
      ],
    };
    const g = buildFamilyGraph(data);
    const res = findRelationships(g, 'c1', 'c2', { mode: 'closest' });
    expect(res.areSpouses).toBe(true);
    expect(res.paths[0]!.classification.kind).toBe('spouse');
    expect(res.paths[1]!.classification.kind).toBe('cousin');
  });

  it('never returns redundant mother-vs-father or nuclear-family detour paths and keeps only shortest paths', () => {
    // Direct father must return strictly 1 path (not father + stepfather via mother)
    const dadRes = findRelationships(graph, 'me', 'dad', { mode: 'closest' });
    expect(dadRes.paths).toHaveLength(1);
    expect(formatRelationshipLabel(dadRes.paths[0]!.classification, 'en')).toBe('father');

    // Direct grandfather must return strictly 1 path (not longer spouse detours)
    const gfRes = findRelationships(graph, 'me', 'gf', { mode: 'closest' });
    expect(gfRes.paths).toHaveLength(1);
    expect(formatRelationshipLabel(gfRes.paths[0]!.classification, 'en')).toBe('grandfather');

    // Brother-in-law via wife's father vs wife's mother must collapse to strictly 1 path
    const bilRes = findRelationships(graph, 'me', 'wBro', { mode: 'closest' });
    expect(bilRes.paths).toHaveLength(1);
    expect(formatRelationshipLabel(bilRes.paths[0]!.classification, 'en')).toBe('brother-in-law');

    // Stepmother must return strictly 1 shortest path (not 3-step via half-sibling or mother)
    const stepRes = findRelationships(graph, 'me', 'stepmom', { mode: 'closest' });
    expect(stepRes.paths).toHaveLength(1);
    expect(formatRelationshipLabel(stepRes.paths[0]!.classification, 'en')).toBe('stepmother');

    // Unequal-length blood lines (e.g. 2 steps via father vs 4 steps via mother): only shorter path shown
    const unequal: SimpleData = {
      individuals: [
        person('anc', 'Old Ancestor', 'M'),
        person('mid', 'Mid Ancestor', 'M'),
        person('mom', 'Mother', 'F'),
        person('dad', 'Father', 'M'),
        person('child', 'Child', 'M'),
      ],
      families: [
        { id: 'f0', husb: 'anc', children: ['dad', 'mid'] },
        { id: 'f1', husb: 'mid', children: ['mom'] },
        { id: 'f2', husb: 'dad', wife: 'mom', children: ['child'] },
      ],
    };
    const ug = buildFamilyGraph(unequal);
    const uRes = findRelationships(ug, 'child', 'anc', { mode: 'closest' });
    expect(uRes.paths).toHaveLength(1);
    expect(uRes.paths[0]!.degrees).toBe(2);
  });
});
