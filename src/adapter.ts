import { mergeSimpleData } from '@oaksjs/plugin/helpers';
import type {
  HubData,
  HubEvent,
  HubPerson,
  SimpleData,
  SimpleEvent,
  SimpleFamily,
  SimpleIndividual,
} from '@oaksjs/plugin/types';

/** Normalized dataset consumed by `relationship-finder-oaks` (from either `hub` or `simple`). */
export interface NormalizedFamilyData {
  simple: SimpleData;
  /** Non-birth parent-family pedigree tags keyed by `${childId}|${familyId}` (e.g. `'adopted'`, `'foster'`). */
  pedigrees: Map<string, string>;
}

function resolveHubEvent(
  ref: string | HubEvent,
  eventById: Map<string, HubEvent>,
): HubEvent | undefined {
  return typeof ref === 'string' ? eventById.get(ref) : ref;
}

function toSimpleEvent(ev: HubEvent | undefined): SimpleEvent | undefined {
  if (!ev) return undefined;
  return {
    type: ev.type,
    date: ev.date,
    place: ev.place?.name ?? ev.place?.title,
    description: ev.description,
  };
}

function extractBirthDeath(
  person: HubPerson,
  eventById: Map<string, HubEvent>,
): { birth?: SimpleEvent; death?: SimpleEvent } {
  let birth: SimpleEvent | undefined;
  let death: SimpleEvent | undefined;
  for (const ref of person.events ?? []) {
    const ev = resolveHubEvent(ref, eventById);
    if (!ev) continue;
    const t = ev.type.toUpperCase();
    if (!birth && (t === 'BIRT' || t === 'BIRTH')) birth = toSimpleEvent(ev);
    else if (!death && (t === 'DEAT' || t === 'DEATH')) death = toSimpleEvent(ev);
  }
  return { birth, death };
}

/** Converts an OAKS `HubData` payload into `NormalizedFamilyData`, preserving `parentFamilyLinks` pedigrees. */
export function normalizeHubData(hub: HubData): NormalizedFamilyData {
  const eventById = new Map<string, HubEvent>();
  for (const ev of hub.events ?? []) {
    eventById.set(ev.id, ev);
  }

  const pedigrees = new Map<string, string>();
  const individuals: SimpleIndividual[] = hub.people.map((p) => {
    const { birth, death } = extractBirthDeath(p, eventById);
    for (const link of p.parentFamilyLinks ?? []) {
      const ped = link.pedigree?.trim().toLowerCase();
      if (ped && ped !== 'birth' && ped !== 'biological') {
        pedigrees.set(`${p.id}|${link.familyId}`, ped);
      }
    }
    return {
      id: p.id,
      name: {
        given: p.primaryName.given,
        surname: p.primaryName.surname,
        prefix: p.primaryName.prefix,
        suffix: p.primaryName.suffix,
        full: p.primaryName.full,
      },
      sex: p.sex,
      birth,
      death,
      famc: [...p.parentFamilyIds],
      fams: [...p.spouseFamilyIds],
      mediaIds: [...p.mediaIds],
      primaryMediaId: p.primaryMediaId,
    };
  });

  const families: SimpleFamily[] = hub.families.map((f) => ({
    id: f.id,
    husb: f.partner1Id,
    wife: f.partner2Id,
    children: [...f.childIds],
  }));

  return {
    simple: { individuals, families },
    pedigrees,
  };
}

/** Normalizes either a `HubData` or `SimpleData` payload into `NormalizedFamilyData`. */
export function normalizeFormatData(
  format: 'hub' | 'simple',
  payload: HubData | SimpleData,
): NormalizedFamilyData {
  if (format === 'hub') {
    return normalizeHubData(payload as HubData);
  }
  return {
    simple: payload as SimpleData,
    pedigrees: new Map(),
  };
}

/** Merges two `NormalizedFamilyData` snapshots cleanly (preserving pedigree tags). */
export function mergeNormalizedData(
  base: NormalizedFamilyData,
  incoming: NormalizedFamilyData,
): NormalizedFamilyData {
  const pedigrees = new Map(base.pedigrees);
  for (const [k, v] of incoming.pedigrees.entries()) {
    pedigrees.set(k, v);
  }
  return {
    simple: mergeSimpleData(base.simple, incoming.simple),
    pedigrees,
  };
}
