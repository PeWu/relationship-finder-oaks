import type { Sex, SimpleData, SimpleFamily, SimpleIndividual } from '@oaksjs/plugin/types';
import type {
  BloodSegment,
  EdgeKind,
  PathSegment,
  PathStep,
  RelationClassification,
  RelationshipMode,
  RelationshipPath,
  RelationshipQueryResult,
} from './types.js';

interface NeighborEdge {
  toId: string;
  edge: EdgeKind;
  familyId: string;
  pedigree?: string;
}

interface ParentLink {
  parentId: string;
  familyId: string;
  pedigree?: string;
}

/** Indexed bidirectional family graph built from OAKS `SimpleData` (+ optional `HubData` pedigrees). */
export interface FamilyGraph {
  peopleById: Map<string, SimpleIndividual>;
  familiesById: Map<string, SimpleFamily>;
  parentsByPerson: Map<string, ParentLink[]>;
  childrenByPerson: Map<string, Array<{ childId: string; familyId: string; pedigree?: string }>>;
  spousesByPerson: Map<string, Array<{ spouseId: string; familyId: string }>>;
  neighborsByPerson: Map<string, NeighborEdge[]>;
  pedigrees: ReadonlyMap<string, string>;
}

/** Builds a fast adjacency-indexed family graph from `SimpleData` and optional pedigree map. */
export function buildFamilyGraph(
  data: SimpleData,
  pedigrees: ReadonlyMap<string, string> = new Map(),
): FamilyGraph {
  const peopleById = new Map<string, SimpleIndividual>();
  const familiesById = new Map<string, SimpleFamily>();
  const parentsByPerson = new Map<string, ParentLink[]>();
  const childrenByPerson = new Map<
    string,
    Array<{ childId: string; familyId: string; pedigree?: string }>
  >();
  const spousesByPerson = new Map<string, Array<{ spouseId: string; familyId: string }>>();
  const neighborsByPerson = new Map<string, NeighborEdge[]>();

  for (const person of data.individuals) {
    peopleById.set(person.id, person);
  }
  for (const fam of data.families) {
    familiesById.set(fam.id, fam);
  }

  const pushUnique = <T>(map: Map<string, T[]>, key: string, item: T, match: (a: T) => boolean) => {
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    if (!list.some(match)) {
      list.push(item);
    }
  };

  for (const fam of data.families) {
    const husb = fam.husb && peopleById.has(fam.husb) ? fam.husb : undefined;
    const wife = fam.wife && peopleById.has(fam.wife) ? fam.wife : undefined;

    if (husb && wife && husb !== wife) {
      pushUnique(
        spousesByPerson,
        husb,
        { spouseId: wife, familyId: fam.id },
        (e) => e.spouseId === wife,
      );
      pushUnique(
        spousesByPerson,
        wife,
        { spouseId: husb, familyId: fam.id },
        (e) => e.spouseId === husb,
      );
      pushUnique(
        neighborsByPerson,
        husb,
        { toId: wife, edge: 'spouse', familyId: fam.id },
        (e) => e.toId === wife && e.edge === 'spouse',
      );
      pushUnique(
        neighborsByPerson,
        wife,
        { toId: husb, edge: 'spouse', familyId: fam.id },
        (e) => e.toId === husb && e.edge === 'spouse',
      );
    }

    const parentIds = [husb, wife].filter((id): id is string => Boolean(id));
    for (const childId of fam.children) {
      if (!peopleById.has(childId)) continue;
      const pedigree = pedigrees.get(`${childId}|${fam.id}`);
      for (const parentId of parentIds) {
        if (parentId === childId) continue;
        pushUnique(
          parentsByPerson,
          childId,
          { parentId, familyId: fam.id, ...(pedigree ? { pedigree } : {}) },
          (e) => e.parentId === parentId && e.familyId === fam.id,
        );
        pushUnique(
          childrenByPerson,
          parentId,
          { childId, familyId: fam.id, ...(pedigree ? { pedigree } : {}) },
          (e) => e.childId === childId && e.familyId === fam.id,
        );
        pushUnique(
          neighborsByPerson,
          childId,
          { toId: parentId, edge: 'parent', familyId: fam.id, ...(pedigree ? { pedigree } : {}) },
          (e) => e.toId === parentId && e.edge === 'parent' && e.familyId === fam.id,
        );
        pushUnique(
          neighborsByPerson,
          parentId,
          { toId: childId, edge: 'child', familyId: fam.id, ...(pedigree ? { pedigree } : {}) },
          (e) => e.toId === childId && e.edge === 'child' && e.familyId === fam.id,
        );
      }
    }
  }

  return {
    peopleById,
    familiesById,
    parentsByPerson,
    childrenByPerson,
    spousesByPerson,
    neighborsByPerson,
    pedigrees,
  };
}

interface AncestorTrace {
  /** Sequence of person IDs starting at the seed and ending at this ancestor. */
  nodes: string[];
  /** Family IDs for each parent step (`familyIds.length === nodes.length - 1`). */
  familyIds: string[];
}

const MAX_ANCESTOR_DEPTH = 24;
const MAX_TRACES_PER_ANCESTOR = 6;
const MAX_TOTAL_ANCESTOR_STATES = 25_000;

/**
 * Collects upward ancestor traces from `startId`, preserving multiple distinct lineages
 * (for pedigree collapse) up to safe bounds.
 */
function collectAncestorTraces(graph: FamilyGraph, startId: string): Map<string, AncestorTrace[]> {
  const byAncestor = new Map<string, AncestorTrace[]>();
  const initial: AncestorTrace = { nodes: [startId], familyIds: [] };
  byAncestor.set(startId, [initial]);

  const queue: AncestorTrace[] = [initial];
  let expanded = 0;

  while (queue.length > 0 && expanded < MAX_TOTAL_ANCESTOR_STATES) {
    const cur = queue.shift()!;
    const depth = cur.nodes.length - 1;
    if (depth >= MAX_ANCESTOR_DEPTH) continue;

    const currentId = cur.nodes[cur.nodes.length - 1]!;
    const parents = graph.parentsByPerson.get(currentId);
    if (!parents || parents.length === 0) continue;

    for (const link of parents) {
      // Guard against cyclic GEDCOM data.
      if (cur.nodes.includes(link.parentId)) continue;
      const existing = byAncestor.get(link.parentId);
      if (existing && existing.length >= MAX_TRACES_PER_ANCESTOR) continue;

      const next: AncestorTrace = {
        nodes: [...cur.nodes, link.parentId],
        familyIds: [...cur.familyIds, link.familyId],
      };

      if (existing) {
        // Avoid duplicate identical node paths via duplicate family records.
        const sig = next.nodes.join('\0');
        if (existing.some((t) => t.nodes.join('\0') === sig)) continue;
        existing.push(next);
      } else {
        byAncestor.set(link.parentId, [next]);
      }

      expanded++;
      queue.push(next);
    }
  }

  return byAncestor;
}

interface RawBloodCandidate {
  mrcaId: string;
  traceA: AncestorTrace;
  traceB: AncestorTrace;
  upSteps: number;
  downSteps: number;
  /** Child of MRCA on A's side (undefined when `upSteps === 0`). */
  childAId?: string;
  /** Child of MRCA on B's side (undefined when `downSteps === 0`). */
  childBId?: string;
  famAId?: string;
  famBId?: string;
}

/**
 * Checks whether two children of an MRCA share the same parent family or both parents
 * (full siblings vs. half-siblings).
 */
function areFullBranchChildren(
  graph: FamilyGraph,
  mrcaId: string,
  childAId: string,
  childBId: string,
  famAId: string | undefined,
  famBId: string | undefined,
): { isHalf: boolean; coupleSpouseId?: string } {
  const famA = famAId ? graph.familiesById.get(famAId) : undefined;
  const famB = famBId ? graph.familiesById.get(famBId) : undefined;

  if (famAId && famAId === famBId && famA) {
    const otherParent =
      famA.husb === mrcaId ? famA.wife : famA.wife === mrcaId ? famA.husb : undefined;
    const spouseId = otherParent && graph.peopleById.has(otherParent) ? otherParent : undefined;
    return { isHalf: false, coupleSpouseId: spouseId };
  }

  // Different family records could still share the same two parents in messy GEDCOMs.
  const otherA =
    famA && (famA.husb === mrcaId ? famA.wife : famA.wife === mrcaId ? famA.husb : undefined);
  const otherB =
    famB && (famB.husb === mrcaId ? famB.wife : famB.wife === mrcaId ? famB.husb : undefined);

  if (otherA && otherB && otherA === otherB && graph.peopleById.has(otherA)) {
    return { isHalf: false, coupleSpouseId: otherA };
  }

  // Check if they share any common parent besides `mrcaId`.
  const parentsA = new Set((graph.parentsByPerson.get(childAId) ?? []).map((p) => p.parentId));
  const parentsB = new Set((graph.parentsByPerson.get(childBId) ?? []).map((p) => p.parentId));
  for (const pid of parentsA) {
    if (pid !== mrcaId && parentsB.has(pid)) {
      return { isHalf: false, coupleSpouseId: pid };
    }
  }

  return { isHalf: true };
}

function getSex(graph: FamilyGraph, id: string): Sex {
  return graph.peopleById.get(id)?.sex ?? 'U';
}

function detectLineage(
  graph: FamilyGraph,
  firstParentId: string | undefined,
): 'paternal' | 'maternal' | undefined {
  if (!firstParentId) return undefined;
  const sex = getSex(graph, firstParentId);
  if (sex === 'M') return 'paternal';
  if (sex === 'F') return 'maternal';
  return undefined;
}

/** Classifies a pure blood segment (`upSteps`, `downSteps`, `isHalf`). */
export function classifyBloodRelation(
  upSteps: number,
  downSteps: number,
  isHalf: boolean,
  targetSex: Sex,
  lineage?: 'paternal' | 'maternal',
): Exclude<
  RelationClassification,
  | { kind: 'spouse' }
  | { kind: 'parent-in-law' }
  | { kind: 'child-in-law' }
  | { kind: 'sibling-in-law' }
  | { kind: 'step-parent' }
  | { kind: 'step-child' }
  | { kind: 'step-sibling' }
  | { kind: 'composed-in-law' }
  | { kind: 'connection' }
> {
  if (upSteps === 0 && downSteps === 0) {
    return { kind: 'self' };
  }
  if (downSteps === 0) {
    return { kind: 'direct-ancestor', generations: upSteps, targetSex, lineage };
  }
  if (upSteps === 0) {
    return { kind: 'direct-descendant', generations: downSteps, targetSex };
  }
  if (upSteps === 1 && downSteps === 1) {
    return { kind: 'sibling', isHalf, targetSex };
  }
  if (downSteps === 1 && upSteps >= 2) {
    return { kind: 'aunt-uncle', generationsUp: upSteps, isHalf, targetSex, lineage };
  }
  if (upSteps === 1 && downSteps >= 2) {
    return { kind: 'niece-nephew', generationsDown: downSteps, isHalf, targetSex };
  }
  const degree = Math.min(upSteps, downSteps) - 1;
  const removed = Math.abs(upSteps - downSteps);
  const removedDirection = removed === 0 ? 'none' : upSteps > downSteps ? 'up' : 'down';
  return {
    kind: 'cousin',
    degree,
    removed,
    removedDirection,
    isHalf,
    targetSex,
  };
}

/** Splits a general step sequence into alternating blood and spouse segments. */
function segmentPath(graph: FamilyGraph, steps: PathStep[]): PathSegment[] | null {
  const segments: PathSegment[] = [];
  let i = 0;

  while (i < steps.length) {
    const step = steps[i]!;
    if (step.edge === 'spouse') {
      segments.push({
        kind: 'spouse',
        fromId: step.fromId,
        toId: step.toId,
        targetSex: getSex(graph, step.toId),
        step,
      });
      i++;
      continue;
    }

    // Collect a maximal pure blood segment: zero or more `parent` edges followed by zero or more `child` edges.
    const startIdx = i;
    let upSteps = 0;
    let downSteps = 0;
    while (i < steps.length && steps[i]!.edge === 'parent') {
      upSteps++;
      i++;
    }
    while (i < steps.length && steps[i]!.edge === 'child') {
      downSteps++;
      i++;
    }

    const segSteps = steps.slice(startIdx, i);
    const fromId = segSteps[0]!.fromId;
    const toId = segSteps[segSteps.length - 1]!.toId;
    let isHalf = false;

    if (upSteps >= 1 && downSteps >= 1) {
      const upApex = segSteps[upSteps - 1]!;
      const downApex = segSteps[upSteps]!;
      const check = areFullBranchChildren(
        graph,
        upApex.toId,
        upApex.fromId,
        downApex.toId,
        upApex.familyId,
        downApex.familyId,
      );
      isHalf = check.isHalf;
      if (check.coupleSpouseId && !upApex.coupleSpouseId) {
        upApex.coupleSpouseId = check.coupleSpouseId;
      }
    }

    const firstUpParentId = upSteps >= 1 ? segSteps[0]!.toId : undefined;
    segments.push({
      kind: 'blood',
      fromId,
      toId,
      upSteps,
      downSteps,
      isHalf,
      targetSex: getSex(graph, toId),
      lineage: upSteps >= 1 ? detectLineage(graph, firstUpParentId) : undefined,
      steps: segSteps,
    });
  }

  return segments;
}

/**
 * Classifies an arbitrary relationship path (blood, in-law, step, or general connection)
 * into a structured `RelationClassification`.
 */
export function classifyPath(
  graph: FamilyGraph,
  fromId: string,
  toId: string,
  steps: PathStep[],
  explicitHalf?: boolean,
): RelationClassification {
  if (fromId === toId || steps.length === 0) {
    return { kind: 'self' };
  }

  const targetSex = getSex(graph, toId);
  const marriageCount = steps.filter((s) => s.edge === 'spouse').length;
  const segments = segmentPath(graph, steps);

  if (!segments) {
    return { kind: 'connection', degrees: steps.length, marriageCount, targetSex };
  }

  // Pure blood path (single blood segment, 0 marriages)
  if (segments.length === 1 && segments[0]!.kind === 'blood') {
    const seg = segments[0]!;
    return classifyBloodRelation(
      seg.upSteps,
      seg.downSteps,
      explicitHalf ?? seg.isHalf,
      targetSex,
      seg.lineage,
    );
  }

  // Direct spouse
  if (segments.length === 1 && segments[0]!.kind === 'spouse') {
    return { kind: 'spouse', targetSex };
  }

  // 2-segment paths with exactly 1 marriage:
  // (spouse -> blood) OR (blood -> spouse)
  if (segments.length === 2 && marriageCount === 1) {
    const [first, second] = segments;

    if (first!.kind === 'spouse' && second!.kind === 'blood') {
      const b = second!;
      // Spouse's direct ancestor -> parent-in-law / grandparent-in-law / etc.
      if (b.downSteps === 0 && b.upSteps === 1) {
        return { kind: 'parent-in-law', generations: 1, targetSex };
      }
      // Spouse's child (not own child, since otherwise a direct 1-hop blood path exists) -> step-child
      if (b.upSteps === 0 && b.downSteps === 1) {
        return { kind: 'step-child', targetSex };
      }
      // Spouse's sibling -> brother/sister-in-law
      if (b.upSteps === 1 && b.downSteps === 1) {
        return { kind: 'sibling-in-law', subtype: 'spouse-sibling', targetSex };
      }
      const bloodRel = classifyBloodRelation(
        b.upSteps,
        b.downSteps,
        b.isHalf,
        targetSex,
        b.lineage,
      );
      if (bloodRel.kind !== 'self') {
        return {
          kind: 'composed-in-law',
          order: 'spouse-then-blood',
          spouseSex: first!.targetSex,
          blood: bloodRel,
          targetSex,
        };
      }
    }

    if (first!.kind === 'blood' && second!.kind === 'spouse') {
      const b = first!;
      // Parent's other spouse -> step-parent
      if (b.upSteps === 1 && b.downSteps === 0) {
        return { kind: 'step-parent', targetSex };
      }
      // Child's spouse -> son/daughter-in-law
      if (b.upSteps === 0 && b.downSteps === 1) {
        return { kind: 'child-in-law', generations: 1, targetSex };
      }
      // Sibling's spouse -> brother/sister-in-law
      if (b.upSteps === 1 && b.downSteps === 1) {
        return { kind: 'sibling-in-law', subtype: 'sibling-spouse', targetSex };
      }
      const bloodRel = classifyBloodRelation(
        b.upSteps,
        b.downSteps,
        b.isHalf,
        b.targetSex,
        b.lineage,
      );
      if (bloodRel.kind !== 'self') {
        return {
          kind: 'composed-in-law',
          order: 'blood-then-spouse',
          spouseSex: targetSex,
          blood: bloodRel,
          targetSex,
        };
      }
    }
  }

  // 3-segment patterns:
  // - Parent -> spouse -> child = step-sibling
  // - Spouse -> sibling -> spouse = co-brother/sister-in-law (sibling-in-law)
  if (segments.length === 3) {
    const [s1, s2, s3] = segments;
    if (
      s1!.kind === 'blood' &&
      s1!.upSteps === 1 &&
      s1!.downSteps === 0 &&
      s2!.kind === 'spouse' &&
      s3!.kind === 'blood' &&
      s3!.upSteps === 0 &&
      s3!.downSteps === 1
    ) {
      return { kind: 'step-sibling', targetSex };
    }
    if (
      s1!.kind === 'spouse' &&
      s2!.kind === 'blood' &&
      s2!.upSteps === 1 &&
      s2!.downSteps === 1 &&
      s3!.kind === 'spouse'
    ) {
      return { kind: 'sibling-in-law', subtype: 'spouse-sibling-spouse', targetSex };
    }
  }

  return { kind: 'connection', degrees: steps.length, marriageCount, targetSex };
}

/** Finds all minimal blood paths (and total Wright's shared DNA estimate) between `fromId` and `toId`. */
function findBloodRelationships(
  graph: FamilyGraph,
  fromId: string,
  toId: string,
): { paths: RelationshipPath[]; estimatedSharedDna: number | null } {
  const tracesA = collectAncestorTraces(graph, fromId);
  const tracesB = collectAncestorTraces(graph, toId);

  const candidates: RawBloodCandidate[] = [];

  for (const [mrcaId, listA] of tracesA.entries()) {
    const listB = tracesB.get(mrcaId);
    if (!listB) continue;

    for (const traceA of listA) {
      // Build set of all nodes in traceA EXCEPT the final mrcaId
      const setA = new Set(traceA.nodes.slice(0, -1));
      for (const traceB of listB) {
        // Minimal / simple path check: traceA and traceB intersect ONLY at mrcaId.
        let overlaps = false;
        for (let k = 0; k < traceB.nodes.length - 1; k++) {
          if (setA.has(traceB.nodes[k]!)) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) continue;

        const upSteps = traceA.nodes.length - 1;
        const downSteps = traceB.nodes.length - 1;
        candidates.push({
          mrcaId,
          traceA,
          traceB,
          upSteps,
          downSteps,
          childAId: upSteps >= 1 ? traceA.nodes[upSteps - 1] : undefined,
          childBId: downSteps >= 1 ? traceB.nodes[downSteps - 1] : undefined,
          famAId: upSteps >= 1 ? traceA.familyIds[upSteps - 1] : undefined,
          famBId: downSteps >= 1 ? traceB.familyIds[downSteps - 1] : undefined,
        });
      }
    }
  }

  if (candidates.length === 0) {
    return { paths: [], estimatedSharedDna: null };
  }

  // Group candidates that share the exact same prefix branches on A and B sides
  // (i.e. both parents of an ancestral couple).
  const byBranchKey = new Map<string, RawBloodCandidate[]>();
  for (const c of candidates) {
    const prefixA = c.traceA.nodes.slice(0, -1).join(',');
    const prefixB = c.traceB.nodes.slice(0, -1).join(',');
    const key =
      c.upSteps === 0 || c.downSteps === 0
        ? `direct:${c.mrcaId}:${prefixA}:${prefixB}`
        : `branch:${prefixA}|${prefixB}`;
    const bucket = byBranchKey.get(key);
    if (bucket) {
      bucket.push(c);
    } else {
      byBranchKey.set(key, [c]);
    }
  }

  let sharedDnaSum = 0;
  const paths: RelationshipPath[] = [];

  for (const group of byBranchKey.values()) {
    // Sort deterministically (prefer father/husb first if couple)
    group.sort((a, b) => {
      const sexA = getSex(graph, a.mrcaId);
      const sexB = getSex(graph, b.mrcaId);
      if (sexA !== sexB) {
        if (sexA === 'M') return -1;
        if (sexB === 'M') return 1;
      }
      return a.mrcaId.localeCompare(b.mrcaId);
    });

    const primary = group[0]!;
    const second = group.length >= 2 ? group[1] : undefined;

    const upSteps = primary.upSteps;
    const downSteps = primary.downSteps;
    let isHalf = false;
    let isCoupleMrca = false;
    let coupleSpouseId: string | undefined;

    if (upSteps >= 1 && downSteps >= 1) {
      if (second) {
        isCoupleMrca = true;
        isHalf = false;
        coupleSpouseId = second.mrcaId;
      } else {
        const check = areFullBranchChildren(
          graph,
          primary.mrcaId,
          primary.childAId!,
          primary.childBId!,
          primary.famAId,
          primary.famBId,
        );
        isHalf = check.isHalf;
        if (check.coupleSpouseId) {
          isCoupleMrca = true;
          coupleSpouseId = check.coupleSpouseId;
        }
      }
    }

    const steps: PathStep[] = [];
    let hasNonBiologicalLink = false;
    for (let i = 0; i < upSteps; i++) {
      const isApex = i === upSteps - 1 && downSteps >= 1;
      const fromNodeId = primary.traceA.nodes[i]!;
      const famId = primary.traceA.familyIds[i]!;
      const pedigree = graph.pedigrees.get(`${fromNodeId}|${famId}`);
      if (pedigree) hasNonBiologicalLink = true;
      steps.push({
        fromId: fromNodeId,
        toId: primary.traceA.nodes[i + 1]!,
        edge: 'parent',
        familyId: famId,
        ...(pedigree ? { pedigree } : {}),
        ...(isApex && coupleSpouseId ? { coupleSpouseId } : {}),
      });
    }
    for (let i = downSteps - 1; i >= 0; i--) {
      const childNodeId = primary.traceB.nodes[i]!;
      const famId = primary.traceB.familyIds[i]!;
      const pedigree = graph.pedigrees.get(`${childNodeId}|${famId}`);
      if (pedigree) hasNonBiologicalLink = true;
      steps.push({
        fromId: primary.traceB.nodes[i + 1]!,
        toId: childNodeId,
        edge: 'child',
        familyId: famId,
        ...(pedigree ? { pedigree } : {}),
      });
    }

    // Wright's coefficient contribution (biological lineages only):
    // - Direct line (up=0 or down=0): 2^(-generations)
    // - Full sibling/cousin (couple or same family): 2 * 2^(-(u+d))
    // - Half sibling/cousin (single parent): 2^(-(u+d))
    if (!hasNonBiologicalLink) {
      if (upSteps === 0 || downSteps === 0) {
        sharedDnaSum += Math.pow(2, -(upSteps + downSteps));
      } else if (isHalf) {
        sharedDnaSum += Math.pow(2, -(upSteps + downSteps));
      } else {
        sharedDnaSum += 2 * Math.pow(2, -(upSteps + downSteps));
      }
    }

    const nodeIds = [...primary.traceA.nodes, ...primary.traceB.nodes.slice(0, -1).reverse()];
    const mrcaIds = coupleSpouseId ? [primary.mrcaId, coupleSpouseId] : [primary.mrcaId];
    const firstParentId = upSteps >= 1 ? primary.traceA.nodes[1] : undefined;
    const classification = classifyBloodRelation(
      upSteps,
      downSteps,
      isHalf,
      getSex(graph, toId),
      detectLineage(graph, firstParentId),
    );

    paths.push({
      id: `blood:${nodeIds.join('>')}:${coupleSpouseId ?? ''}`,
      fromId,
      toId,
      steps,
      nodeIds,
      degrees: steps.length,
      marriageCount: 0,
      isBlood: true,
      upSteps,
      downSteps,
      mrcaIds,
      isHalf,
      isCoupleMrca,
      ...(hasNonBiologicalLink ? { hasNonBiologicalLink: true } : {}),
      classification,
    });
  }

  // Sort closest biological blood relationships first:
  // 1) Biological before adoptive/foster, 2) fewer degrees, 3) smaller removed, 4) full before half
  paths.sort((a, b) => {
    if (Boolean(a.hasNonBiologicalLink) !== Boolean(b.hasNonBiologicalLink)) {
      return a.hasNonBiologicalLink ? 1 : -1;
    }
    if (a.degrees !== b.degrees) return a.degrees - b.degrees;
    const remA = Math.abs(a.upSteps - a.downSteps);
    const remB = Math.abs(b.upSteps - b.downSteps);
    if (remA !== remB) return remA - remB;
    if (a.isHalf !== b.isHalf) return a.isHalf ? 1 : -1;
    return a.id.localeCompare(b.id);
  });

  return {
    paths,
    estimatedSharedDna: sharedDnaSum > 0 ? Math.min(1, sharedDnaSum) : null,
  };
}

interface DijkstraResult {
  cost: number;
  steps: PathStep[];
  nodeIds: string[];
}

/** Runs Dijkstra shortest path avoiding optionally excluded nodes and directed edges. */
function runDijkstra(
  graph: FamilyGraph,
  fromId: string,
  toId: string,
  spouseWeight: number,
  bannedNodes?: Set<string>,
  bannedEdges?: Set<string>,
): DijkstraResult | null {
  const dist = new Map<string, number>();
  const prev = new Map<string, { fromId: string; edge: NeighborEdge }>();
  const visited = new Set<string>();

  dist.set(fromId, 0);
  // Simple binary-heap-free priority queue is fast enough for typical genealogy graphs,
  // but use a tiny min-heap so 50k-person GEDCOMs remain instant (<15ms).
  const heap: Array<{ id: string; cost: number }> = [{ id: fromId, cost: 0 }];

  const heapPush = (item: { id: string; cost: number }) => {
    heap.push(item);
    let idx = heap.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (heap[parent]!.cost <= heap[idx]!.cost) break;
      const tmp = heap[parent]!;
      heap[parent] = heap[idx]!;
      heap[idx] = tmp;
      idx = parent;
    }
  };

  const heapPop = (): { id: string; cost: number } | undefined => {
    if (heap.length === 0) return undefined;
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let idx = 0;
      while (true) {
        const left = idx * 2 + 1;
        const right = left + 1;
        let smallest = idx;
        if (left < heap.length && heap[left]!.cost < heap[smallest]!.cost) smallest = left;
        if (right < heap.length && heap[right]!.cost < heap[smallest]!.cost) smallest = right;
        if (smallest === idx) break;
        const tmp = heap[idx]!;
        heap[idx] = heap[smallest]!;
        heap[smallest] = tmp;
        idx = smallest;
      }
    }
    return top;
  };

  while (heap.length > 0) {
    const cur = heapPop()!;
    if (visited.has(cur.id)) continue;
    visited.add(cur.id);
    if (cur.id === toId) break;

    const neighbors = graph.neighborsByPerson.get(cur.id);
    if (!neighbors) continue;

    for (const edge of neighbors) {
      if (visited.has(edge.toId)) continue;
      if (bannedNodes?.has(edge.toId)) continue;
      if (bannedEdges?.has(`${cur.id}|${edge.toId}|${edge.edge}`)) continue;

      const stepCost = edge.edge === 'spouse' ? spouseWeight : 1;
      const nextCost = cur.cost + stepCost;
      const known = dist.get(edge.toId);
      if (known === undefined || nextCost < known) {
        dist.set(edge.toId, nextCost);
        prev.set(edge.toId, { fromId: cur.id, edge });
        heapPush({ id: edge.toId, cost: nextCost });
      }
    }
  }

  const finalCost = dist.get(toId);
  if (finalCost === undefined) return null;

  const steps: PathStep[] = [];
  const nodeIds: string[] = [toId];
  let cursor = toId;
  while (cursor !== fromId) {
    const entry = prev.get(cursor);
    if (!entry) return null;
    steps.push({
      fromId: entry.fromId,
      toId: cursor,
      edge: entry.edge.edge,
      familyId: entry.edge.familyId,
      ...(entry.edge.pedigree ? { pedigree: entry.edge.pedigree } : {}),
    });
    nodeIds.push(entry.fromId);
    cursor = entry.fromId;
  }

  steps.reverse();
  nodeIds.reverse();
  return { cost: finalCost, steps, nodeIds };
}

/**
 * Yen's K-shortest simple paths over the bidirectional family graph.
 * Capped conservatively so even dense trees stay responsive.
 */
function findKShortestPaths(
  graph: FamilyGraph,
  fromId: string,
  toId: string,
  spouseWeight: number,
  kMax: number,
): DijkstraResult[] {
  const first = runDijkstra(graph, fromId, toId, spouseWeight);
  if (!first) return [];

  const accepted: DijkstraResult[] = [first];
  const candidates: DijkstraResult[] = [];
  const seenKeys = new Set<string>([first.nodeIds.join('\0')]);

  const stepCost = (s: PathStep) => (s.edge === 'spouse' ? spouseWeight : 1);

  for (let k = 1; k < kMax; k++) {
    const prevPath = accepted[k - 1]!;
    for (let i = 0; i < prevPath.steps.length; i++) {
      const spurNode = prevPath.nodeIds[i]!;
      const rootNodes = prevPath.nodeIds.slice(0, i + 1);
      const rootSteps = prevPath.steps.slice(0, i);
      const rootKey = rootNodes.join('\0');

      const bannedNodes = new Set<string>(rootNodes.slice(0, -1));
      const bannedEdges = new Set<string>();

      for (const p of accepted) {
        if (p.nodeIds.length > i && p.nodeIds.slice(0, i + 1).join('\0') === rootKey) {
          const e = p.steps[i];
          if (e) {
            bannedEdges.add(`${e.fromId}|${e.toId}|${e.edge}`);
          }
        }
      }

      const spur = runDijkstra(graph, spurNode, toId, spouseWeight, bannedNodes, bannedEdges);
      if (!spur) continue;

      const totalNodes = [...rootNodes.slice(0, -1), ...spur.nodeIds];
      const totalKey = totalNodes.join('\0');
      if (seenKeys.has(totalKey)) continue;
      seenKeys.add(totalKey);

      const totalSteps = [...rootSteps, ...spur.steps];
      const rootCost = rootSteps.reduce((acc, s) => acc + stepCost(s), 0);
      candidates.push({
        cost: rootCost + spur.cost,
        steps: totalSteps,
        nodeIds: totalNodes,
      });
    }

    if (candidates.length === 0) break;
    candidates.sort((a, b) => a.cost - b.cost || a.steps.length - b.steps.length);
    const best = candidates.shift()!;
    // Keep only paths matching the shortest cost (never flood with longer detours).
    if (best.cost > first.cost + 1e-6) break;
    accepted.push(best);
  }

  return accepted;
}

function buildConnectionPath(
  graph: FamilyGraph,
  fromId: string,
  toId: string,
  steps: PathStep[],
  nodeIds: string[],
): RelationshipPath {
  const marriageCount = steps.filter((s) => s.edge === 'spouse').length;
  const classification = classifyPath(graph, fromId, toId, steps);

  let upSteps = 0;
  let downSteps = 0;
  let isBlood = false;
  let isHalf = false;
  let isCoupleMrca = false;
  let mrcaIds: string[] = [];

  if (marriageCount === 0) {
    // Verify monotonic up-then-down (pure blood)
    let seenDown = false;
    let monotonic = true;
    for (const s of steps) {
      if (s.edge === 'parent') {
        if (seenDown) {
          monotonic = false;
          break;
        }
        upSteps++;
      } else if (s.edge === 'child') {
        seenDown = true;
        downSteps++;
      }
    }
    if (monotonic) {
      isBlood = true;
      const apexId = nodeIds[upSteps]!;
      const apexUpStep = upSteps >= 1 ? steps[upSteps - 1] : undefined;
      const coupleSpouseId = apexUpStep?.coupleSpouseId;
      isCoupleMrca = Boolean(coupleSpouseId);
      mrcaIds = coupleSpouseId ? [apexId, coupleSpouseId] : [apexId];
      if (
        classification.kind === 'sibling' ||
        classification.kind === 'aunt-uncle' ||
        classification.kind === 'niece-nephew' ||
        classification.kind === 'cousin'
      ) {
        isHalf = classification.isHalf;
      }
    }
  }

  const hasNonBiologicalLink = steps.some((s) => Boolean(s.pedigree));
  const coupleTag = steps.find((s) => s.coupleSpouseId)?.coupleSpouseId ?? '';
  return {
    id: `conn:${nodeIds.join('>')}:${coupleTag}`,
    fromId,
    toId,
    steps,
    nodeIds,
    degrees: steps.length,
    marriageCount,
    isBlood,
    upSteps,
    downSteps,
    mrcaIds,
    isHalf,
    isCoupleMrca,
    ...(hasNonBiologicalLink ? { hasNonBiologicalLink: true } : {}),
    classification,
  };
}

/**
 * Canonical deduplication signature ignoring which partner of a shared couple is used
 * (both at blood MRCA apexes and at sibling/branch turnarounds inside in-law paths).
 */
function pathDedupeKey(path: RelationshipPath): string {
  if (path.isBlood && path.isCoupleMrca && path.upSteps >= 1 && path.downSteps >= 1) {
    const left = path.nodeIds.slice(0, path.upSteps).join(',');
    const right = path.nodeIds.slice(path.upSteps + 1).join(',');
    const sortedMrca = [...path.mrcaIds].sort().join('+');
    return `blood:${left}|${sortedMrca}|${right}`;
  }
  // Collapse `childA -> parent -> childB` within the same family regardless of whether
  // the path routed through the father or the mother.
  const parts: string[] = [];
  for (let i = 0; i < path.steps.length; i++) {
    const s = path.steps[i]!;
    const next = path.steps[i + 1];
    if (s.edge === 'parent' && next && next.edge === 'child' && s.familyId === next.familyId) {
      parts.push(`${s.fromId}-sib(${s.familyId})-${next.toId}`);
      i++;
      continue;
    }
    parts.push(`${s.fromId}-${s.edge}-${s.toId}`);
  }
  return parts.join('|');
}

/** Returns true if a connection path contains a redundant nuclear-family triangle detour. */
function hasRedundantFamilyDetour(graph: FamilyGraph, path: RelationshipPath): boolean {
  for (let i = 0; i < path.steps.length - 1; i++) {
    const a = path.steps[i]!;
    const b = path.steps[i + 1]!;
    // child -> parent1 -> spouse(parent2) where parent2 is already a parent of child
    if (a.edge === 'parent' && b.edge === 'spouse') {
      const parents = graph.parentsByPerson.get(a.fromId);
      if (parents?.some((p) => p.parentId === b.toId)) return true;
    }
    // spouse1 -> spouse2 -> child where child is already a child of spouse1
    if (a.edge === 'spouse' && b.edge === 'child') {
      const children = graph.childrenByPerson.get(a.fromId);
      if (children?.some((c) => c.childId === b.toId)) return true;
    }
    // parent1 -> child -> parent2 where parent1 and parent2 are spouses
    if (a.edge === 'child' && b.edge === 'parent') {
      const spouses = graph.spousesByPerson.get(a.fromId);
      if (spouses?.some((s) => s.spouseId === b.toId)) return true;
    }
  }
  return false;
}

export interface FindRelationshipsOptions {
  mode?: RelationshipMode;
  maxPaths?: number;
  /** When true, also return longer secondary blood paths (e.g. pedigree collapse). */
  includeLongerBloodPaths?: boolean;
}

/**
 * Finds relationships between `fromId` (Person A) and `toId` (Person B) in `graph`.
 */
export function findRelationships(
  graph: FamilyGraph,
  fromId: string,
  toId: string,
  options: FindRelationshipsOptions = {},
): RelationshipQueryResult {
  const mode: RelationshipMode = options.mode ?? 'closest';
  const maxPaths = Math.max(1, Math.min(20, Math.floor(options.maxPaths ?? 5)));
  const includeLongerBlood = options.includeLongerBloodPaths === true;

  if (!graph.peopleById.has(fromId) || !graph.peopleById.has(toId)) {
    return {
      fromId,
      toId,
      mode,
      paths: [],
      totalBloodPaths: 0,
      areSpouses: false,
      estimatedSharedDna: null,
    };
  }

  const areSpouses = (graph.spousesByPerson.get(fromId) ?? []).some((s) => s.spouseId === toId);

  if (fromId === toId) {
    const selfPath: RelationshipPath = {
      id: `self:${fromId}`,
      fromId,
      toId,
      steps: [],
      nodeIds: [fromId],
      degrees: 0,
      marriageCount: 0,
      isBlood: true,
      upSteps: 0,
      downSteps: 0,
      mrcaIds: [fromId],
      isHalf: false,
      isCoupleMrca: false,
      classification: { kind: 'self' },
    };
    return {
      fromId,
      toId,
      mode,
      paths: [selfPath],
      totalBloodPaths: 1,
      areSpouses: false,
      estimatedSharedDna: null,
    };
  }

  const bloodResult = findBloodRelationships(graph, fromId, toId);
  // By default keep only the shortest blood path(s); include longer secondary lines when requested.
  const minBloodDegrees = bloodResult.paths.length > 0 ? bloodResult.paths[0]!.degrees : Infinity;
  const selectedBloodPaths = includeLongerBlood
    ? bloodResult.paths
    : bloodResult.paths.filter((p) => p.degrees === minBloodDegrees);

  if (mode === 'blood') {
    return {
      fromId,
      toId,
      mode,
      paths: selectedBloodPaths.slice(0, maxPaths),
      totalBloodPaths: bloodResult.paths.length,
      areSpouses,
      estimatedSharedDna: bloodResult.estimatedSharedDna,
    };
  }

  // Merge and deduplicate cleanly.
  const merged: RelationshipPath[] = [];
  const seen = new Set<string>();
  const addUnique = (p: RelationshipPath) => {
    const key = pathDedupeKey(p);
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(p);
  };

  if (mode === 'closest') {
    // If they are direct spouses, include the 1-hop spouse path first.
    if (areSpouses) {
      const spouseEdge = (graph.spousesByPerson.get(fromId) ?? []).find((s) => s.spouseId === toId);
      if (spouseEdge) {
        addUnique(
          buildConnectionPath(
            graph,
            fromId,
            toId,
            [{ fromId, toId, edge: 'spouse', familyId: spouseEdge.familyId }],
            [fromId, toId],
          ),
        );
      }
    }

    if (selectedBloodPaths.length > 0) {
      // Blood relationship exists: show selected blood path(s), never redundant marriage detours.
      for (const p of selectedBloodPaths) {
        addUnique(p);
      }
    } else if (merged.length === 0) {
      // No blood relationship and not direct spouses: find only the shortest marriage/in-law path(s).
      const kRaw = findKShortestPaths(graph, fromId, toId, 1.35, Math.max(maxPaths * 2, 8));
      const connPaths = kRaw
        .map((r) => buildConnectionPath(graph, fromId, toId, r.steps, r.nodeIds))
        .filter((p) => !hasRedundantFamilyDetour(graph, p));
      for (const p of connPaths) {
        addUnique(p);
      }
    }
  } else {
    // 'any' mode: strict shortest degrees of separation only (deduped across couple parents).
    const kRaw = findKShortestPaths(graph, fromId, toId, 1.0, Math.max(maxPaths * 2, 8));
    const connPaths = kRaw
      .map((r) => buildConnectionPath(graph, fromId, toId, r.steps, r.nodeIds))
      .filter((p) => !hasRedundantFamilyDetour(graph, p));
    for (const p of connPaths) {
      addUnique(p);
    }
  }

  return {
    fromId,
    toId,
    mode,
    paths: merged.slice(0, maxPaths),
    totalBloodPaths: bloodResult.paths.length,
    areSpouses,
    estimatedSharedDna: bloodResult.estimatedSharedDna,
  };
}
