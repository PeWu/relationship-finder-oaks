import type { SimpleData } from '@oaksjs/plugin/types';
import { describe, expect, it } from 'vitest';
import { buildFamilyGraph, findRelationships } from './graph.js';
import { computePathLayout } from './layout.js';

function rectOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

describe('computePathLayout', () => {
  const data: SimpleData = {
    individuals: [
      { id: 'gf', name: { full: 'Grandfather' }, sex: 'M', famc: [], fams: ['fg'], mediaIds: [] },
      { id: 'gm', name: { full: 'Grandmother' }, sex: 'F', famc: [], fams: ['fg'], mediaIds: [] },
      { id: 'p1', name: { full: 'Father' }, sex: 'M', famc: ['fg'], fams: ['f1'], mediaIds: [] },
      { id: 'p2', name: { full: 'Aunt' }, sex: 'F', famc: ['fg'], fams: ['f2'], mediaIds: [] },
      { id: 'me', name: { full: 'Me' }, sex: 'M', famc: ['f1'], fams: ['fm'], mediaIds: [] },
      { id: 'wife', name: { full: 'Wife' }, sex: 'F', famc: ['fw'], fams: ['fm'], mediaIds: [] },
      {
        id: 'wMom',
        name: { full: 'Wife Mother' },
        sex: 'F',
        famc: ['fwg'],
        fams: ['fw'],
        mediaIds: [],
      },
      {
        id: 'wGm',
        name: { full: 'Wife Grandma' },
        sex: 'F',
        famc: [],
        fams: ['fwg'],
        mediaIds: [],
      },
      { id: 'c1', name: { full: 'Cousin' }, sex: 'F', famc: ['f2'], fams: [], mediaIds: [] },
    ],
    families: [
      { id: 'fg', husb: 'gf', wife: 'gm', children: ['p1', 'p2'] },
      { id: 'f1', husb: 'p1', children: ['me'] },
      { id: 'f2', wife: 'p2', children: ['c1'] },
      { id: 'fm', husb: 'me', wife: 'wife', children: [] },
      { id: 'fw', wife: 'wMom', children: ['wife'] },
      { id: 'fwg', wife: 'wGm', children: ['wMom'] },
    ],
  };

  const graph = buildFamilyGraph(data);

  it('lays out a couple-MRCA cousin arch symmetrically with aligned generation rows and no overlaps', () => {
    const res = findRelationships(graph, 'me', 'c1');
    const layout = computePathLayout(graph, res.paths[0]!);

    // 5 path nodes + 1 couple spouse = 6 cards
    expect(layout.nodes).toHaveLength(6);

    const meNode = layout.nodes.find((n) => n.id === 'me')!;
    const c1Node = layout.nodes.find((n) => n.id === 'c1')!;
    const gfNode = layout.nodes.find((n) => n.id === 'gf')!;
    const gmNode = layout.nodes.find((n) => n.id === 'gm')!;

    // Same generation -> exact same y
    expect(meNode.y).toBe(c1Node.y);
    expect(gfNode.y).toBe(gmNode.y);
    expect(gfNode.y).toBeLessThan(meNode.y);

    // Couple marriage bar present
    expect(layout.edges.some((e) => e.isCoupleBar)).toBe(true);

    // Zero overlaps across all cards
    for (let i = 0; i < layout.nodes.length; i++) {
      for (let j = i + 1; j < layout.nodes.length; j++) {
        expect(rectOverlap(layout.nodes[i]!, layout.nodes[j]!)).toBe(false);
      }
    }
  });

  it('lays out a marriage-bridged path without overlapping cards', () => {
    const res = findRelationships(graph, 'me', 'wGm');
    const layout = computePathLayout(graph, res.paths[0]!);

    const meNode = layout.nodes.find((n) => n.id === 'me')!;
    const wifeNode = layout.nodes.find((n) => n.id === 'wife')!;
    const wGmNode = layout.nodes.find((n) => n.id === 'wGm')!;

    expect(meNode.y).toBe(wifeNode.y);
    expect(wifeNode.x).toBeGreaterThan(meNode.x);
    expect(wGmNode.y).toBeLessThan(wifeNode.y);

    for (let i = 0; i < layout.nodes.length; i++) {
      for (let j = i + 1; j < layout.nodes.length; j++) {
        expect(rectOverlap(layout.nodes[i]!, layout.nodes[j]!)).toBe(false);
      }
    }
  });

  it('separates incoming parent and outgoing child ports on the same parent card so arrows and labels never overlap', () => {
    // Case 1: Single-parent arch (half-siblings sharing father only)
    const halfData: SimpleData = {
      individuals: [
        {
          id: 'dad',
          name: { full: 'Henry VIII' },
          sex: 'M',
          famc: [],
          fams: ['f1', 'f2'],
          mediaIds: [],
        },
        { id: 'a', name: { full: 'Elizabeth I' }, sex: 'F', famc: ['f1'], fams: [], mediaIds: [] },
        { id: 'b', name: { full: 'Edward VI' }, sex: 'M', famc: ['f2'], fams: [], mediaIds: [] },
      ],
      families: [
        { id: 'f1', husb: 'dad', children: ['a'] },
        { id: 'f2', husb: 'dad', children: ['b'] },
      ],
    };
    const hg = buildFamilyGraph(halfData);
    const halfRes = findRelationships(hg, 'a', 'b');
    const halfLayout = computePathLayout(hg, halfRes.paths[0]!);
    const upEdge = halfLayout.edges.find((e) => e.edge === 'parent')!;
    const downEdge = halfLayout.edges.find((e) => e.edge === 'child')!;
    expect(Math.abs(upEdge.toPoint.x - downEdge.fromPoint.x)).toBeGreaterThanOrEqual(40);
    expect(Math.abs(upEdge.labelPoint.x - downEdge.labelPoint.x)).toBeGreaterThanOrEqual(80);

    // Case 2: Non-arch compound path (Me ═ Wife ↑ Wife's Father ↓ Wife's Brother)
    const bilData: SimpleData = {
      individuals: [
        { id: 'me', name: { full: 'Me' }, sex: 'M', famc: [], fams: ['fm'], mediaIds: [] },
        { id: 'wife', name: { full: 'Wife' }, sex: 'F', famc: ['fw'], fams: ['fm'], mediaIds: [] },
        {
          id: 'wDad',
          name: { full: 'Wife Father' },
          sex: 'M',
          famc: [],
          fams: ['fw'],
          mediaIds: [],
        },
        {
          id: 'wBro',
          name: { full: 'Wife Brother' },
          sex: 'M',
          famc: ['fw'],
          fams: [],
          mediaIds: [],
        },
      ],
      families: [
        { id: 'fm', husb: 'me', wife: 'wife', children: [] },
        { id: 'fw', husb: 'wDad', children: ['wife', 'wBro'] },
      ],
    };
    const bg = buildFamilyGraph(bilData);
    const bilRes = findRelationships(bg, 'me', 'wBro');
    const bilLayout = computePathLayout(bg, bilRes.paths[0]!);
    const bilUp = bilLayout.edges.find((e) => e.edge === 'parent')!;
    const bilDown = bilLayout.edges.find((e) => e.edge === 'child')!;
    // Outgoing downward port on wDad is shifted cleanly to the right of the vertical upward arrow & label
    expect(bilDown.fromPoint.x - bilUp.toPoint.x).toBeGreaterThanOrEqual(60);
    expect(bilDown.labelPoint.x - bilUp.labelPoint.x).toBeGreaterThanOrEqual(100);

    // Case 3: Compound path where BOTH parents are shared -> displays couple apex (`parents -> son`) in via-parents mode
    const bilCoupleData: SimpleData = {
      individuals: [
        { id: 'me', name: { full: 'Adam Nowak' }, sex: 'M', famc: [], fams: ['fm'], mediaIds: [] },
        {
          id: 'wife',
          name: { full: 'Agnieszka Lis' },
          sex: 'F',
          famc: ['fw'],
          fams: ['fm'],
          mediaIds: [],
        },
        {
          id: 'wDad',
          name: { full: 'Andrzej Lis' },
          sex: 'M',
          famc: [],
          fams: ['fw'],
          mediaIds: [],
        },
        {
          id: 'wMom',
          name: { full: 'Barbara Lis' },
          sex: 'F',
          famc: [],
          fams: ['fw'],
          mediaIds: [],
        },
        {
          id: 'wBro',
          name: { full: 'Michał Lis' },
          sex: 'M',
          famc: ['fw'],
          fams: [],
          mediaIds: [],
        },
      ],
      families: [
        { id: 'fm', husb: 'me', wife: 'wife', children: [] },
        { id: 'fw', husb: 'wDad', wife: 'wMom', children: ['wife', 'wBro'] },
      ],
    };
    const bcg = buildFamilyGraph(bilCoupleData);
    const bcRes = findRelationships(bcg, 'me', 'wBro');

    const viaParentsLayout = computePathLayout(bcg, bcRes.paths[0]!, {
      siblingStyle: 'via-parents',
    });
    expect(viaParentsLayout.nodes.map((n) => n.id)).toEqual(
      expect.arrayContaining(['wDad', 'wMom']),
    );
    expect(viaParentsLayout.edges.some((e) => e.isCoupleBar)).toBe(true);
    expect(viaParentsLayout.edges.some((e) => e.toCoupleApex)).toBe(true);
    for (let i = 0; i < viaParentsLayout.nodes.length; i++) {
      for (let j = i + 1; j < viaParentsLayout.nodes.length; j++) {
        expect(rectOverlap(viaParentsLayout.nodes[i]!, viaParentsLayout.nodes[j]!)).toBe(false);
      }
    }

    // Case 4: `direct` sibling style collapses parent turnaround into a single horizontal sibling step
    const directLayout = computePathLayout(bcg, bcRes.paths[0]!, { siblingStyle: 'direct' });
    expect(directLayout.nodes.map((n) => n.id)).toEqual(['me', 'wife', 'wBro']);
    const sibEdge = directLayout.edges.find((e) => e.edge === 'sibling');
    expect(sibEdge).toBeDefined();
    expect(sibEdge!.isHalfSibling).toBeFalsy();

    const directHalfLayout = computePathLayout(hg, halfRes.paths[0]!, { siblingStyle: 'direct' });
    expect(directHalfLayout.nodes.map((n) => n.id)).toEqual(['a', 'b']);
    expect(directHalfLayout.edges).toHaveLength(1);
    expect(directHalfLayout.edges[0]!.edge).toBe('sibling');
    expect(directHalfLayout.edges[0]!.isHalfSibling).toBe(true);
  });
});
