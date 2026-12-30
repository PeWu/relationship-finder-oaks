import type { Sex, SimpleIndividual } from '@oaksjs/plugin/types';

/** Pathfinding strategy selectable in plugin settings. */
export type RelationshipMode = 'closest' | 'blood' | 'any';

/** Display layout mode selectable in plugin settings. */
export type ViewLayoutMode = 'auto' | 'graph' | 'trail';

/** How sibling turns (`parent -> child`) are displayed in the graph and step trail. */
export type SiblingDisplayMode = 'via-parents' | 'direct';

/** Directed family graph edge connecting two consecutive people in a path. */
export type EdgeKind = 'parent' | 'child' | 'spouse' | 'sibling';

/** One directed step along a relationship path (`fromId` -> `toId`). */
export interface PathStep {
  fromId: string;
  toId: string;
  edge: EdgeKind;
  familyId: string;
  /**
   * Optional second parent ID when `toId` is a shared ancestral apex whose partner
   * in `familyId` is also a common ancestor for the exact same adjacent branches.
   */
  coupleSpouseId?: string;
  /** True when `edge === 'sibling'` represents half-siblings (only one shared parent). */
  isHalfSibling?: boolean;
  /** Non-biological parent-child pedigree tag when present (e.g. `'adopted'`, `'foster'`). */
  pedigree?: string;
}

/** Semantic blood relationship segment (purely upward then downward, 0 marriages). */
export interface BloodSegment {
  kind: 'blood';
  fromId: string;
  toId: string;
  upSteps: number;
  downSteps: number;
  isHalf: boolean;
  targetSex: Sex;
  /** Lineage of the first upward step from `fromId`, when unambiguous. */
  lineage?: 'paternal' | 'maternal';
  /** Number of steps along this segment. */
  steps: PathStep[];
}

/** Semantic spouse hop segment. */
export interface SpouseSegment {
  kind: 'spouse';
  fromId: string;
  toId: string;
  targetSex: Sex;
  step: PathStep;
}

export type PathSegment = BloodSegment | SpouseSegment;

/** Locale-independent structured classification of how `toId` is related to `fromId`. */
export type RelationClassification =
  | { kind: 'self' }
  | {
      kind: 'direct-ancestor';
      generations: number;
      targetSex: Sex;
      lineage?: 'paternal' | 'maternal';
    }
  | {
      kind: 'direct-descendant';
      generations: number;
      targetSex: Sex;
    }
  | {
      kind: 'sibling';
      isHalf: boolean;
      targetSex: Sex;
    }
  | {
      kind: 'aunt-uncle';
      /** 2 = aunt/uncle, 3 = great-aunt/great-uncle, 4 = 2nd great-aunt/uncle, ... */
      generationsUp: number;
      isHalf: boolean;
      targetSex: Sex;
      lineage?: 'paternal' | 'maternal';
    }
  | {
      kind: 'niece-nephew';
      /** 2 = niece/nephew, 3 = grand-niece/nephew, 4 = great-grand-niece/nephew, ... */
      generationsDown: number;
      isHalf: boolean;
      targetSex: Sex;
    }
  | {
      kind: 'cousin';
      /** 1 = 1st cousin, 2 = 2nd cousin, ... */
      degree: number;
      /** 0 = same generation, 1 = once removed, 2 = twice removed, ... */
      removed: number;
      /** `'up'` means target is in an older generation (`upSteps > downSteps`); `'down'` means younger. */
      removedDirection: 'up' | 'down' | 'none';
      isHalf: boolean;
      targetSex: Sex;
    }
  | {
      kind: 'spouse';
      targetSex: Sex;
    }
  | {
      kind: 'parent-in-law';
      generations: number;
      targetSex: Sex;
    }
  | {
      kind: 'child-in-law';
      generations: number;
      targetSex: Sex;
    }
  | {
      kind: 'sibling-in-law';
      subtype: 'spouse-sibling' | 'sibling-spouse' | 'spouse-sibling-spouse';
      targetSex: Sex;
    }
  | {
      kind: 'step-parent';
      targetSex: Sex;
    }
  | {
      kind: 'step-child';
      targetSex: Sex;
    }
  | {
      kind: 'step-sibling';
      targetSex: Sex;
    }
  | {
      /** Single-marriage composition: e.g. `wife's grandmother` or `first cousin's husband`. */
      kind: 'composed-in-law';
      order: 'spouse-then-blood' | 'blood-then-spouse';
      spouseSex: Sex;
      blood: Exclude<
        RelationClassification,
        | { kind: 'self' }
        | { kind: 'spouse' }
        | { kind: 'parent-in-law' }
        | { kind: 'child-in-law' }
        | { kind: 'sibling-in-law' }
        | { kind: 'step-parent' }
        | { kind: 'step-child' }
        | { kind: 'step-sibling' }
        | { kind: 'composed-in-law' }
        | { kind: 'connection' }
      >;
      targetSex: Sex;
    }
  | {
      kind: 'connection';
      degrees: number;
      marriageCount: number;
      targetSex: Sex;
    };

/** One computed path connecting `fromId` (Person A) to `toId` (Person B). */
export interface RelationshipPath {
  id: string;
  fromId: string;
  toId: string;
  steps: PathStep[];
  nodeIds: string[];
  /** Number of graph hops (`steps.length`). */
  degrees: number;
  /** Number of spouse hops in the path. */
  marriageCount: number;
  /** True when the entire path is a pure blood relationship (`marriageCount === 0`). */
  isBlood: boolean;
  /** Upward generations from `fromId` to MRCA (meaningful when `isBlood`). */
  upSteps: number;
  /** Downward generations from MRCA to `toId` (meaningful when `isBlood`). */
  downSteps: number;
  /** Common ancestor ID(s) at the apex of a blood path (1 for single/direct, 2 for ancestral couple). */
  mrcaIds: string[];
  /** True if blood path is through a single shared parent with different second parents/families. */
  isHalf: boolean;
  /** True if both parents in the apex family are shared MRCAs. */
  isCoupleMrca: boolean;
  /** True if any parent-child edge along this path is marked non-biological (e.g. adopted/foster). */
  hasNonBiologicalLink?: boolean;
  /** Semantic classification for localized labeling. */
  classification: RelationClassification;
}

/** Complete result of a relationship query between `fromId` and `toId`. */
export interface RelationshipQueryResult {
  fromId: string;
  toId: string;
  mode: RelationshipMode;
  paths: RelationshipPath[];
  /** Total number of blood paths found (even if capped by `maxPaths`). */
  totalBloodPaths: number;
  /** True when `fromId` and `toId` are direct spouses in addition to any blood relationship. */
  areSpouses: boolean;
  /**
   * Theoretical Wright's coefficient of relationship (0..1) summed across distinct biological blood MRCAs,
   * or `null` when no biological blood relationship exists or `fromId === toId`.
   */
  estimatedSharedDna: number | null;
}

/** Declarative settings exposed to the OAKS host shell. */
export interface RelationshipSettings {
  [key: string]: boolean | number | string;
  mode: RelationshipMode;
  viewLayout: ViewLayoutMode;
  siblingStyle: SiblingDisplayMode;
  showDates: boolean;
  showPortraits: boolean;
  showEdgeLabels: boolean;
  showGenGrid: boolean;
  maxPaths: number;
}

/** Persisted opaque plugin state synchronized with URL / host shell. */
export interface RelationshipPluginState {
  personAId?: string | null;
  personBId?: string | null;
  activePathIndex?: number;
}

/** Lightweight searchable entry for the in-plugin person combobox. */
export interface PersonOption {
  id: string;
  name: string;
  foldedName: string;
  lifespan: string;
  sex: SimpleIndividual['sex'];
  person: SimpleIndividual;
}
