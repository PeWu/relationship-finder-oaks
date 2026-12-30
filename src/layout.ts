import type { SimpleIndividual } from '@oaksjs/plugin/types';
import type { FamilyGraph } from './graph.js';
import type { EdgeKind, PathStep, RelationshipPath, SiblingDisplayMode } from './types.js';

export const CARD_W = 196;
export const CARD_H = 68;
export const COL_STEP = 256;
export const SIBLING_COL_STEP = 316;
export const ROW_STEP = 116;
export const PAD_X = 36;
export const PAD_Y = 32;
export const GEN_GUTTER = 74;

export type NodeRole = 'start' | 'end' | 'mrca' | 'mrca-spouse' | 'intermediate';

export interface LayoutNode {
  id: string;
  person: SimpleIndividual;
  /** Generation relative to Person A (`0` = Person A's generation, `+1` = parents, `-1` = children). */
  gen: number;
  /** 0-based visual row from top (`0` = oldest generation). */
  row: number;
  /** Horizontal column coordinate (can be fractional, e.g. `0.5` for centered single apex). */
  col: number;
  /** Top-left card coordinates in SVG space. */
  x: number;
  y: number;
  width: number;
  height: number;
  role: NodeRole;
  /** 0-based step order along the path, or `-1` for a secondary couple-MRCA spouse. */
  orderIndex: number;
}

export interface LayoutEdge {
  id: string;
  fromId: string;
  toId: string;
  edge: EdgeKind;
  /** True for the horizontal marriage bar uniting a couple-MRCA apex. */
  isCoupleBar?: boolean;
  /** True when this upward edge enters a shared ancestral couple bar ("parents"). */
  toCoupleApex?: boolean;
  /** True when `edge === 'sibling'` represents half-siblings. */
  isHalfSibling?: boolean;
  /** Optional anchor override for couple-apex T-junction connectors. */
  fromPoint: { x: number; y: number };
  toPoint: { x: number; y: number };
  /** SVG `d` path string. */
  svgPath: string;
  /** Midpoint for optional step label pill. */
  labelPoint: { x: number; y: number };
  /** Target sex for localized step label formatting. */
  targetSex: SimpleIndividual['sex'];
  /** Non-biological parent-child pedigree tag (e.g. `'adopted'`, `'foster'`). */
  pedigree?: string;
}

export interface GenerationRowGuide {
  gen: number;
  row: number;
  yCenter: number;
}

export interface GraphLayout {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  generationGuides: GenerationRowGuide[];
  width: number;
  height: number;
  minGen: number;
  maxGen: number;
}

/**
 * Transforms a `RelationshipPath` according to `siblingStyle`:
 * - `'via-parents'`: preserves `parent -> child` turnarounds (showing both parents when shared).
 * - `'direct'`: collapses every `parent -> child` sibling turnaround into a single horizontal
 *   `'sibling'` step (`brother`/`sister`/`half-brother`/`half-sister`).
 */
export function prepareDisplayPath(
  path: RelationshipPath,
  siblingStyle: SiblingDisplayMode = 'via-parents',
): RelationshipPath {
  if (siblingStyle !== 'direct' || path.steps.length < 2) {
    return path;
  }

  const nextSteps: PathStep[] = [];
  const nextNodeIds: string[] = [path.nodeIds[0]!];
  let collapsed = false;

  for (let i = 0; i < path.steps.length; i++) {
    const cur = path.steps[i]!;
    const next = path.steps[i + 1];
    if (cur.edge === 'parent' && next && next.edge === 'child') {
      const isHalf =
        path.isBlood && i === path.upSteps - 1
          ? path.isHalf
          : !cur.coupleSpouseId && cur.familyId !== next.familyId;
      const pedigree = cur.pedigree ?? next.pedigree;
      nextSteps.push({
        fromId: cur.fromId,
        toId: next.toId,
        edge: 'sibling',
        familyId: cur.familyId,
        isHalfSibling: isHalf,
        ...(pedigree ? { pedigree } : {}),
      });
      nextNodeIds.push(next.toId);
      collapsed = true;
      i++;
      continue;
    }
    nextSteps.push(cur);
    nextNodeIds.push(cur.toId);
  }

  if (!collapsed) return path;

  return {
    ...path,
    steps: nextSteps,
    nodeIds: nextNodeIds,
    isCoupleMrca: false,
  };
}

function buildOrthogonalPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  edge: EdgeKind,
  forcedMidY?: number,
): { svgPath: string; labelPoint: { x: number; y: number } } {
  if (edge === 'spouse' || edge === 'sibling') {
    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2;
    return {
      svgPath: `M ${from.x} ${from.y} L ${to.x} ${to.y}`,
      labelPoint: { x: midX, y: midY - 12 },
    };
  }

  if (Math.abs(from.x - to.x) < 1) {
    return {
      svgPath: `M ${from.x} ${from.y} L ${to.x} ${to.y}`,
      labelPoint: { x: from.x, y: (from.y + to.y) / 2 },
    };
  }

  // Smooth orthogonal elbow with subtle rounded corners
  const midY = forcedMidY ?? (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy1 = midY - from.y;
  const dy2 = to.y - midY;
  const r = Math.min(10, Math.abs(dx) / 2, Math.abs(dy1) / 2, Math.abs(dy2) / 2);

  if (r < 2) {
    return {
      svgPath: `M ${from.x} ${from.y} L ${from.x} ${midY} L ${to.x} ${midY} L ${to.x} ${to.y}`,
      labelPoint: { x: (from.x + to.x) / 2, y: midY },
    };
  }

  const sx = dx > 0 ? 1 : -1;
  const sy1 = dy1 >= 0 ? 1 : -1;
  const sy2 = dy2 >= 0 ? 1 : -1;
  const svgPath = [
    `M ${from.x} ${from.y}`,
    `L ${from.x} ${midY - sy1 * r}`,
    `Q ${from.x} ${midY} ${from.x + sx * r} ${midY}`,
    `L ${to.x - sx * r} ${midY}`,
    `Q ${to.x} ${midY} ${to.x} ${midY + sy2 * r}`,
    `L ${to.x} ${to.y}`,
  ].join(' ');

  return {
    svgPath,
    labelPoint: { x: (from.x + to.x) / 2, y: midY },
  };
}

/**
 * Computes a generation-aligned, overlap-free SVG layout for a single `RelationshipPath`.
 */
export function computePathLayout(
  graph: FamilyGraph,
  rawPath: RelationshipPath,
  options: { showGenGrid?: boolean; siblingStyle?: SiblingDisplayMode } = {},
): GraphLayout {
  const path = prepareDisplayPath(rawPath, options.siblingStyle ?? 'via-parents');
  const showGenGrid = options.showGenGrid !== false;
  const leftOffset = PAD_X + (showGenGrid ? GEN_GUTTER : 0);
  const hasSiblingEdge = path.steps.some((s) => s.edge === 'sibling');
  const colStep = hasSiblingEdge ? SIBLING_COL_STEP : COL_STEP;

  // 1. Compute relative generation for every node in path.nodeIds
  const gens: number[] = [0];
  for (let i = 0; i < path.steps.length; i++) {
    const prevGen = gens[i]!;
    const edge = path.steps[i]!.edge;
    if (edge === 'parent') gens.push(prevGen + 1);
    else if (edge === 'child') gens.push(prevGen - 1);
    else gens.push(prevGen);
  }

  const minGen = Math.min(...gens);
  const maxGen = Math.max(...gens);

  // 2. Assign logical columns (overlap-free)
  interface PlacedDraft {
    id: string;
    gen: number;
    row: number;
    col: number;
    role: NodeRole;
    orderIndex: number;
  }

  interface CoupleApexSpec {
    upStepIndex: number;
    downStepIndex: number;
    leftId: string;
    rightId: string;
  }

  const drafts: PlacedDraft[] = [];
  const draftById = new Map<string, PlacedDraft>();
  const coupleApexes: CoupleApexSpec[] = [];
  const mrcaSet = new Set(path.mrcaIds);

  const isPureArch =
    path.isBlood &&
    !hasSiblingEdge &&
    path.upSteps >= 1 &&
    path.downSteps >= 1 &&
    path.nodeIds.length >= 3;
  const isDirectLine =
    path.isBlood && !hasSiblingEdge && (path.upSteps === 0 || path.downSteps === 0);

  const roleFor = (id: string, idx: number): NodeRole => {
    if (idx === 0) return 'start';
    if (idx === path.nodeIds.length - 1) return 'end';
    if (path.isBlood && !hasSiblingEdge && mrcaSet.has(id)) return 'mrca';
    return 'intermediate';
  };

  if (path.nodeIds.length === 1) {
    const id = path.nodeIds[0]!;
    const d: PlacedDraft = { id, gen: 0, row: 0, col: 0, role: 'start', orderIndex: 0 };
    drafts.push(d);
    draftById.set(id, d);
  } else if (isDirectLine) {
    for (let i = 0; i < path.nodeIds.length; i++) {
      const id = path.nodeIds[i]!;
      const gen = gens[i]!;
      const d: PlacedDraft = {
        id,
        gen,
        row: maxGen - gen,
        col: 0,
        role: roleFor(id, i),
        orderIndex: i,
      };
      drafts.push(d);
      draftById.set(id, d);
    }
  } else if (isPureArch) {
    const apexIdx = path.upSteps;
    for (let i = 0; i < path.nodeIds.length; i++) {
      const id = path.nodeIds[i]!;
      const gen = gens[i]!;
      let col: number;
      if (i < apexIdx) {
        col = 0;
      } else if (i > apexIdx) {
        col = 1;
      } else {
        col = path.isCoupleMrca && path.mrcaIds.length === 2 ? 0 : 0.5;
      }
      const d: PlacedDraft = {
        id,
        gen,
        row: maxGen - gen,
        col,
        role: roleFor(id, i),
        orderIndex: i,
      };
      drafts.push(d);
      draftById.set(id, d);
    }

    // Add second parent of shared ancestral couple right next to the primary apex
    if (path.isCoupleMrca && path.mrcaIds.length === 2) {
      const primaryId = path.mrcaIds[0]!;
      const spouseId = path.mrcaIds[1]!;
      if (!draftById.has(spouseId) && graph.peopleById.has(spouseId)) {
        const apexGen = gens[apexIdx]!;
        const spouseDraft: PlacedDraft = {
          id: spouseId,
          gen: apexGen,
          row: maxGen - apexGen,
          col: 1,
          role: 'mrca-spouse',
          orderIndex: -1,
        };
        drafts.push(spouseDraft);
        draftById.set(spouseId, spouseDraft);
        coupleApexes.push({
          upStepIndex: apexIdx - 1,
          downStepIndex: apexIdx,
          leftId: primaryId,
          rightId: spouseId,
        });
      }
    }
  } else {
    // General path (with spouse bridges, sibling links, or reversals): monotonic left-to-right column allocation
    const occupied = new Map<string, boolean>();
    const mark = (row: number, col: number) => occupied.set(`${row}:${col}`, true);
    const isFree = (row: number, col: number) => !occupied.has(`${row}:${col}`);

    let curCol = 0;
    let lastVertical: 'parent' | 'child' | null = null;

    for (let i = 0; i < path.nodeIds.length; i++) {
      const id = path.nodeIds[i]!;
      const gen = gens[i]!;
      const row = maxGen - gen;

      if (i > 0) {
        const prevEdge = path.steps[i - 1]!.edge;
        if (prevEdge === 'spouse' || prevEdge === 'sibling') {
          curCol += 1;
          lastVertical = null;
        } else if (prevEdge === 'child' && lastVertical === 'parent') {
          // Arch peak turnaround inside a compound path -> step right
          curCol += 1;
          lastVertical = 'child';
        } else if (prevEdge === 'parent' && lastVertical === 'child') {
          // Valley turnaround -> step right
          curCol += 1;
          lastVertical = 'parent';
        } else {
          lastVertical = prevEdge;
        }
      }

      while (!isFree(row, curCol)) {
        curCol += 1;
      }
      mark(row, curCol);

      const d: PlacedDraft = {
        id,
        gen,
        row,
        col: curCol,
        role: roleFor(id, i),
        orderIndex: i,
      };
      drafts.push(d);
      draftById.set(id, d);

      // If this node is the peak of a `parent -> child` turnaround with a shared second parent
      // (e.g. `wife ↑ [wife's father ═ wife's mother] ↓ wife's brother`), display BOTH parents!
      const incoming = i > 0 ? path.steps[i - 1] : undefined;
      const outgoing = path.steps[i];
      if (
        incoming?.edge === 'parent' &&
        outgoing?.edge === 'child' &&
        incoming.coupleSpouseId &&
        !draftById.has(incoming.coupleSpouseId) &&
        graph.peopleById.has(incoming.coupleSpouseId) &&
        isFree(row, curCol + 1)
      ) {
        const spouseId = incoming.coupleSpouseId;
        mark(row, curCol + 1);
        const spouseDraft: PlacedDraft = {
          id: spouseId,
          gen,
          row,
          col: curCol + 1,
          role: path.isBlood ? 'mrca-spouse' : 'intermediate',
          orderIndex: -1,
        };
        drafts.push(spouseDraft);
        draftById.set(spouseId, spouseDraft);
        coupleApexes.push({
          upStepIndex: i - 1,
          downStepIndex: i,
          leftId: id,
          rightId: spouseId,
        });
      }
    }
  }

  // Normalize columns so minCol = 0
  const minCol = Math.min(...drafts.map((d) => d.col));
  const maxCol = Math.max(...drafts.map((d) => d.col));
  const rowCount = maxGen - minGen + 1;

  const nodes: LayoutNode[] = [];
  const nodeById = new Map<string, LayoutNode>();

  for (const d of drafts) {
    const person = graph.peopleById.get(d.id);
    if (!person) continue;
    const normCol = d.col - minCol;
    const x = leftOffset + normCol * colStep;
    const y = PAD_Y + d.row * ROW_STEP;
    const node: LayoutNode = {
      id: d.id,
      person,
      gen: d.gen,
      row: d.row,
      col: normCol,
      x,
      y,
      width: CARD_W,
      height: CARD_H,
      role: d.role,
      orderIndex: d.orderIndex,
    };
    nodes.push(node);
    nodeById.set(node.id, node);
  }

  // 3. Build edges (including couple bars for every shared couple apex)
  const edges: LayoutEdge[] = [];
  interface ResolvedCoupleApex {
    midPoint: { x: number; y: number };
    bottomY: number;
  }
  const upApexByStep = new Map<number, ResolvedCoupleApex>();
  const downApexByStep = new Map<number, ResolvedCoupleApex>();

  for (const apex of coupleApexes) {
    const n1 = nodeById.get(apex.leftId);
    const n2 = nodeById.get(apex.rightId);
    if (!n1 || !n2) continue;
    const leftNode = n1.x <= n2.x ? n1 : n2;
    const rightNode = n1.x <= n2.x ? n2 : n1;
    const fromPt = { x: leftNode.x + leftNode.width, y: leftNode.y + leftNode.height / 2 };
    const toPt = { x: rightNode.x, y: rightNode.y + rightNode.height / 2 };
    const midPoint = { x: (fromPt.x + toPt.x) / 2, y: fromPt.y };
    const bottomY = Math.max(leftNode.y + leftNode.height, rightNode.y + rightNode.height);

    edges.push({
      id: `couple:${leftNode.id}:${rightNode.id}`,
      fromId: leftNode.id,
      toId: rightNode.id,
      edge: 'spouse',
      isCoupleBar: true,
      fromPoint: fromPt,
      toPoint: toPt,
      svgPath: `M ${fromPt.x} ${fromPt.y} L ${toPt.x} ${toPt.y}`,
      labelPoint: { x: midPoint.x, y: midPoint.y - 12 },
      targetSex: rightNode.person.sex,
    });

    const resolved: ResolvedCoupleApex = { midPoint, bottomY };
    upApexByStep.set(apex.upStepIndex, resolved);
    downApexByStep.set(apex.downStepIndex, resolved);
  }

  interface DraftEdge {
    id: string;
    fromId: string;
    toId: string;
    edge: EdgeKind;
    toCoupleApex: boolean;
    isHalfSibling?: boolean;
    fromPoint: { x: number; y: number };
    toPoint: { x: number; y: number };
    fromSide: 'top' | 'bottom' | 'left' | 'right' | 'couple';
    toSide: 'top' | 'bottom' | 'left' | 'right' | 'couple';
    forcedMidY?: number;
    targetSex: SimpleIndividual['sex'];
    pedigree?: string;
  }

  const draftEdges: DraftEdge[] = [];

  for (let i = 0; i < path.steps.length; i++) {
    const step = path.steps[i]!;
    const fromNode = nodeById.get(step.fromId);
    const toNode = nodeById.get(step.toId);
    if (!fromNode || !toNode) continue;

    let fromPoint: { x: number; y: number };
    let toPoint: { x: number; y: number };
    let fromSide: DraftEdge['fromSide'];
    let toSide: DraftEdge['toSide'];
    let forcedMidY: number | undefined;
    let toCoupleApex = false;

    const upApex = upApexByStep.get(i);
    const downApex = downApexByStep.get(i);

    if (step.edge === 'spouse' || step.edge === 'sibling') {
      if (fromNode.x <= toNode.x) {
        fromPoint = { x: fromNode.x + fromNode.width, y: fromNode.y + fromNode.height / 2 };
        toPoint = { x: toNode.x, y: toNode.y + toNode.height / 2 };
        fromSide = 'right';
        toSide = 'left';
      } else {
        fromPoint = { x: fromNode.x, y: fromNode.y + fromNode.height / 2 };
        toPoint = { x: toNode.x + toNode.width, y: toNode.y + toNode.height / 2 };
        fromSide = 'left';
        toSide = 'right';
      }
    } else if (upApex) {
      // Branch climbing into a shared couple bar
      fromPoint = { x: fromNode.x + fromNode.width / 2, y: fromNode.y };
      toPoint = { x: upApex.midPoint.x - 5, y: upApex.midPoint.y + 4 };
      fromSide = 'top';
      toSide = 'couple';
      forcedMidY = (upApex.bottomY + fromNode.y) / 2;
      toCoupleApex = true;
    } else if (downApex) {
      // Branch descending from a shared couple bar
      fromPoint = { x: downApex.midPoint.x + 5, y: downApex.midPoint.y + 4 };
      toPoint = { x: toNode.x + toNode.width / 2, y: toNode.y };
      fromSide = 'couple';
      toSide = 'top';
      forcedMidY = (downApex.bottomY + toNode.y) / 2;
    } else if (step.edge === 'parent') {
      // Moving upward: top of child -> bottom of parent
      fromPoint = { x: fromNode.x + fromNode.width / 2, y: fromNode.y };
      toPoint = { x: toNode.x + toNode.width / 2, y: toNode.y + toNode.height };
      fromSide = 'top';
      toSide = 'bottom';
    } else {
      // Moving downward: bottom of parent -> top of child
      fromPoint = { x: fromNode.x + fromNode.width / 2, y: fromNode.y + fromNode.height };
      toPoint = { x: toNode.x + toNode.width / 2, y: toNode.y };
      fromSide = 'bottom';
      toSide = 'top';
    }

    draftEdges.push({
      id: `step:${i}:${step.fromId}:${step.toId}`,
      fromId: step.fromId,
      toId: step.toId,
      edge: step.edge,
      toCoupleApex,
      isHalfSibling: step.isHalfSibling,
      fromPoint,
      toPoint,
      fromSide,
      toSide,
      forcedMidY,
      targetSex: toNode.person.sex,
      pedigree: step.pedigree,
    });
  }

  // Spread horizontal ports whenever 2+ vertical edges share the same top/bottom card edge
  // (e.g. upward arrow to father + downward arrow to son) so stems, arrowheads, and labels never overlap.
  interface PortRef {
    point: { x: number; y: number };
    otherX: number;
  }
  const portsByNodeSide = new Map<string, { node: LayoutNode; refs: PortRef[] }>();
  const registerPort = (
    nodeId: string,
    side: DraftEdge['fromSide'],
    point: { x: number; y: number },
    otherX: number,
  ) => {
    if (side !== 'top' && side !== 'bottom') return;
    const node = nodeById.get(nodeId);
    if (!node) return;
    const key = `${nodeId}:${side}`;
    let bucket = portsByNodeSide.get(key);
    if (!bucket) {
      bucket = { node, refs: [] };
      portsByNodeSide.set(key, bucket);
    }
    bucket.refs.push({ point, otherX });
  };

  for (const de of draftEdges) {
    registerPort(de.fromId, de.fromSide, de.fromPoint, de.toPoint.x);
    registerPort(de.toId, de.toSide, de.toPoint, de.fromPoint.x);
  }

  for (const { node, refs } of portsByNodeSide.values()) {
    if (refs.length < 2) continue;
    refs.sort((a, b) => a.otherX - b.otherX);
    const centerX = node.x + node.width / 2;
    const minX = node.x + 26;
    const maxX = node.x + node.width - 26;

    if (refs.length === 2) {
      const [leftRef, rightRef] = refs;
      const leftIsStraight = Math.abs(leftRef!.otherX - centerX) <= 10;
      const rightIsStraight = Math.abs(rightRef!.otherX - centerX) <= 10;
      if (leftIsStraight && rightRef!.otherX > centerX + 10) {
        // Vertical incoming/outgoing stays centered; rightward branch exits cleanly on the right side
        leftRef!.point.x = centerX;
        rightRef!.point.x = maxX;
      } else if (rightIsStraight && leftRef!.otherX < centerX - 10) {
        // Leftward branch exits cleanly on the left side; vertical edge stays centered
        leftRef!.point.x = minX;
        rightRef!.point.x = centerX;
      } else {
        // Symmetric split (e.g. single-parent arch apex: left branch & right branch)
        leftRef!.point.x = centerX - 24;
        rightRef!.point.x = centerX + 24;
      }
    } else {
      const span = maxX - minX;
      refs.forEach((ref, idx) => {
        ref.point.x = minX + (span * idx) / (refs.length - 1);
      });
    }
  }

  for (const de of draftEdges) {
    const routed = buildOrthogonalPath(de.fromPoint, de.toPoint, de.edge, de.forcedMidY);
    edges.push({
      id: de.id,
      fromId: de.fromId,
      toId: de.toId,
      edge: de.edge,
      ...(de.toCoupleApex ? { toCoupleApex: true } : {}),
      ...(de.isHalfSibling ? { isHalfSibling: true } : {}),
      fromPoint: de.fromPoint,
      toPoint: de.toPoint,
      svgPath: routed.svgPath,
      labelPoint: routed.labelPoint,
      targetSex: de.targetSex,
      ...(de.pedigree ? { pedigree: de.pedigree } : {}),
    });
  }

  // 4. Generation row guides
  const generationGuides: GenerationRowGuide[] = [];
  for (let row = 0; row < rowCount; row++) {
    generationGuides.push({
      gen: maxGen - row,
      row,
      yCenter: PAD_Y + row * ROW_STEP + CARD_H / 2,
    });
  }

  const width = leftOffset + (maxCol - minCol) * colStep + CARD_W + PAD_X;
  const height = PAD_Y * 2 + (rowCount - 1) * ROW_STEP + CARD_H;

  return {
    nodes,
    edges,
    generationGuides,
    width,
    height,
    minGen,
    maxGen,
  };
}
