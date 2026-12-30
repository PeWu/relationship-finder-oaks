import type { Sex } from '@oaksjs/plugin/types';
import { getMessages, resolveLocale, type SupportedLocale } from './i18n.js';
import type { EdgeKind, RelationClassification } from './types.js';

function pickSex(sex: Sex, male: string, female: string, neutral: string): string {
  if (sex === 'M') return male;
  if (sex === 'F') return female;
  return neutral;
}

function englishOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const mod10 = n % 10;
  if (mod10 === 1) return `${n}st`;
  if (mod10 === 2) return `${n}nd`;
  if (mod10 === 3) return `${n}rd`;
  return `${n}th`;
}

function englishRemoved(r: number): string {
  if (r <= 0) return '';
  if (r === 1) return 'once removed';
  if (r === 2) return 'twice removed';
  if (r === 3) return '3 times removed';
  return `${r} times removed`;
}

function englishGreatPrefix(greats: number): string {
  if (greats <= 0) return '';
  if (greats === 1) return 'great-';
  return `${englishOrdinal(greats)} great-`;
}

function formatEnglish(rel: RelationClassification): string {
  switch (rel.kind) {
    case 'self':
      return 'same person';
    case 'direct-ancestor': {
      if (rel.generations === 1) return pickSex(rel.targetSex, 'father', 'mother', 'parent');
      const base = pickSex(rel.targetSex, 'grandfather', 'grandmother', 'grandparent');
      return `${englishGreatPrefix(rel.generations - 2)}${base}`;
    }
    case 'direct-descendant': {
      if (rel.generations === 1) return pickSex(rel.targetSex, 'son', 'daughter', 'child');
      const base = pickSex(rel.targetSex, 'grandson', 'granddaughter', 'grandchild');
      return `${englishGreatPrefix(rel.generations - 2)}${base}`;
    }
    case 'sibling': {
      const prefix = rel.isHalf ? 'half-' : '';
      return `${prefix}${pickSex(rel.targetSex, 'brother', 'sister', 'sibling')}`;
    }
    case 'aunt-uncle': {
      const half = rel.isHalf ? 'half-' : '';
      const base = pickSex(rel.targetSex, 'uncle', 'aunt', 'aunt/uncle');
      if (rel.generationsUp === 2) return `${half}${base}`;
      return `${half}${englishGreatPrefix(rel.generationsUp - 2)}${base}`;
    }
    case 'niece-nephew': {
      const half = rel.isHalf ? 'half-' : '';
      const base = pickSex(rel.targetSex, 'nephew', 'niece', 'niece/nephew');
      if (rel.generationsDown === 2) return `${half}${base}`;
      if (rel.generationsDown === 3) return `${half}grand-${base}`;
      return `${half}${englishGreatPrefix(rel.generationsDown - 3)}grand-${base}`;
    }
    case 'cousin': {
      const half = rel.isHalf ? 'half ' : '';
      const deg = `${englishOrdinal(rel.degree)} cousin`;
      const rem = englishRemoved(rel.removed);
      return rem ? `${half}${deg} ${rem}` : `${half}${deg}`;
    }
    case 'spouse':
      return pickSex(rel.targetSex, 'husband', 'wife', 'spouse');
    case 'parent-in-law': {
      if (rel.generations === 1) {
        return pickSex(rel.targetSex, 'father-in-law', 'mother-in-law', 'parent-in-law');
      }
      const base = pickSex(
        rel.targetSex,
        'grandfather-in-law',
        'grandmother-in-law',
        'grandparent-in-law',
      );
      return `${englishGreatPrefix(rel.generations - 2)}${base}`;
    }
    case 'child-in-law':
      return pickSex(rel.targetSex, 'son-in-law', 'daughter-in-law', 'child-in-law');
    case 'sibling-in-law':
      return pickSex(rel.targetSex, 'brother-in-law', 'sister-in-law', 'sibling-in-law');
    case 'step-parent':
      return pickSex(rel.targetSex, 'stepfather', 'stepmother', 'stepparent');
    case 'step-child':
      return pickSex(rel.targetSex, 'stepson', 'stepdaughter', 'stepchild');
    case 'step-sibling':
      return pickSex(rel.targetSex, 'stepbrother', 'stepsister', 'stepsibling');
    case 'composed-in-law': {
      const spouseWord = pickSex(rel.spouseSex, 'husband', 'wife', 'spouse');
      const bloodText = formatEnglish(rel.blood);
      if (rel.order === 'spouse-then-blood') {
        return `${spouseWord}'s ${bloodText}`;
      }
      return `${bloodText}'s ${spouseWord}`;
    }
    case 'connection': {
      const deg = rel.degrees === 1 ? '1st-degree' : `${englishOrdinal(rel.degrees)}-degree`;
      return `${deg} connection`;
    }
  }
}

function polishPraPrefix(count: number): string {
  if (count <= 0) return '';
  if (count <= 3) return 'pra'.repeat(count);
  return `${count}× pra-`;
}

/** Genitive singular form of a Polish blood/spouse noun for natural compositions (`babcia żony`, `żona wuja`). */
function polishGenitive(rel: RelationClassification): string {
  switch (rel.kind) {
    case 'spouse':
      return pickSex(rel.targetSex, 'męża', 'żony', 'małżonka');
    case 'direct-ancestor':
      if (rel.generations === 1) return pickSex(rel.targetSex, 'ojca', 'matki', 'rodzica');
      return `${polishPraPrefix(rel.generations - 2)}${pickSex(rel.targetSex, 'dziadka', 'babci', 'dziadka/babci')}`;
    case 'direct-descendant':
      if (rel.generations === 1) return pickSex(rel.targetSex, 'syna', 'córki', 'dziecka');
      return `${polishPraPrefix(rel.generations - 2)}${pickSex(rel.targetSex, 'wnuka', 'wnuczki', 'wnuka/wnuczki')}`;
    case 'sibling':
      return `${rel.isHalf ? (rel.targetSex === 'F' ? 'przyrodniej ' : 'przyrodniego ') : ''}${pickSex(rel.targetSex, 'brata', 'siostry', 'rodzeństwa')}`;
    case 'aunt-uncle': {
      const prefix = polishPraPrefix(rel.generationsUp - 2);
      if (rel.targetSex === 'M') {
        const stem = rel.lineage === 'paternal' ? 'stryja' : 'wuja';
        return `${prefix}${stem}`;
      }
      if (rel.targetSex === 'F') return `${prefix}ciotki`;
      return `${prefix}wuja/ciotki`;
    }
    case 'niece-nephew': {
      const prefix = polishPraPrefix(rel.generationsDown - 2);
      return `${prefix}${pickSex(rel.targetSex, 'siostrzeńca/bratanka', 'siostrzenicy/bratanicy', 'siostrzeńca/siostrzenicy')}`;
    }
    case 'cousin': {
      const noun = pickSex(rel.targetSex, 'kuzyna', 'kuzynki', 'kuzyna/kuzynki');
      if (rel.degree === 1 && rel.removed === 0) return noun;
      return `${noun} (${rel.degree}. st.${rel.removed > 0 ? `, ±${rel.removed} pok.` : ''})`;
    }
    default:
      return formatPolish(rel);
  }
}

function formatPolish(rel: RelationClassification): string {
  switch (rel.kind) {
    case 'self':
      return 'ta sama osoba';
    case 'direct-ancestor': {
      if (rel.generations === 1) return pickSex(rel.targetSex, 'ojciec', 'matka', 'rodzic');
      const base = pickSex(rel.targetSex, 'dziadek', 'babcia', 'dziadek/babcia');
      return `${polishPraPrefix(rel.generations - 2)}${base}`;
    }
    case 'direct-descendant': {
      if (rel.generations === 1) return pickSex(rel.targetSex, 'syn', 'córka', 'dziecko');
      const base = pickSex(rel.targetSex, 'wnuk', 'wnuczka', 'wnuk/wnuczka');
      return `${polishPraPrefix(rel.generations - 2)}${base}`;
    }
    case 'sibling': {
      if (!rel.isHalf) return pickSex(rel.targetSex, 'brat', 'siostra', 'rodzeństwo');
      return pickSex(
        rel.targetSex,
        'brat przyrodni',
        'siostra przyrodnia',
        'rodzeństwo przyrodnie',
      );
    }
    case 'aunt-uncle': {
      const pra = polishPraPrefix(rel.generationsUp - 2);
      const halfSuffix = rel.isHalf ? ' (przyrodnie)' : '';
      if (rel.targetSex === 'M') {
        const word = rel.lineage === 'paternal' ? 'stryj' : 'wuj';
        return `${pra}${word}${halfSuffix}`;
      }
      if (rel.targetSex === 'F') {
        return `${pra}ciotka${halfSuffix}`;
      }
      return `${pra}wuj/ciotka${halfSuffix}`;
    }
    case 'niece-nephew': {
      const pra = polishPraPrefix(rel.generationsDown - 2);
      const halfSuffix = rel.isHalf ? ' (przyrodnie)' : '';
      return `${pra}${pickSex(rel.targetSex, 'bratanek / siostrzeniec', 'bratanica / siostrzenica', 'dziecko rodzeństwa')}${halfSuffix}`;
    }
    case 'cousin': {
      const halfSuffix = rel.isHalf ? ' (przyrodnie)' : '';
      const base = pickSex(rel.targetSex, 'kuzyn', 'kuzynka', 'kuzyn/kuzynka');
      if (rel.removed === 0) {
        if (rel.degree === 1) return `${base}${halfSuffix}`;
        return `${base} ${rel.degree}. stopnia${halfSuffix}`;
      }
      // Natural Polish phrasing for "removed": distinguish older vs. younger generation
      if (rel.degree === 1 && rel.removed === 1) {
        if (rel.removedDirection === 'up') {
          return `${base} rodzica${halfSuffix}`;
        }
        return `${pickSex(rel.targetSex, 'syn', 'córka', 'dziecko')} kuzyna/kuzynki${halfSuffix}`;
      }
      const dir = rel.removedDirection === 'up' ? `+${rel.removed}` : `-${rel.removed}`;
      return `${base} ${rel.degree}. stopnia (${dir} pok.)${halfSuffix}`;
    }
    case 'spouse':
      return pickSex(rel.targetSex, 'mąż', 'żona', 'małżonek');
    case 'parent-in-law':
      return pickSex(rel.targetSex, 'teść', 'teściowa', 'teść/teściowa');
    case 'child-in-law':
      return pickSex(rel.targetSex, 'zięć', 'synowa', 'zięć/synowa');
    case 'sibling-in-law':
      return pickSex(rel.targetSex, 'szwagier', 'szwagierka', 'szwagier/szwagierka');
    case 'step-parent':
      return pickSex(rel.targetSex, 'ojczym', 'macocha', 'ojczym/macocha');
    case 'step-child':
      return pickSex(rel.targetSex, 'pasierb', 'pasierbica', 'pasierb/pasierbica');
    case 'step-sibling':
      return pickSex(rel.targetSex, 'brat przybrany', 'siostra przybrana', 'rodzeństwo przybrane');
    case 'composed-in-law': {
      if (rel.order === 'spouse-then-blood') {
        const spouseGen = pickSex(rel.spouseSex, 'męża', 'żony', 'małżonka');
        return `${formatPolish(rel.blood)} ${spouseGen}`;
      }
      const spouseNom = pickSex(rel.targetSex, 'mąż', 'żona', 'małżonek');
      return `${spouseNom} ${polishGenitive(rel.blood)}`;
    }
    case 'connection':
      return `połączenie ${rel.degrees}. stopnia`;
  }
}

interface CompactLocaleTerms {
  self: string;
  father: string;
  mother: string;
  parent: string;
  grandfather: string;
  grandmother: string;
  grandparent: string;
  greatPrefix: (n: number) => string;
  son: string;
  daughter: string;
  child: string;
  grandson: string;
  granddaughter: string;
  grandchild: string;
  brother: string;
  sister: string;
  sibling: string;
  halfPrefix: string;
  uncle: string;
  aunt: string;
  auntUncle: string;
  nephew: string;
  niece: string;
  nieceNephew: string;
  cousinM: string;
  cousinF: string;
  cousinN: string;
  husband: string;
  wife: string;
  spouse: string;
  fatherInLaw: string;
  motherInLaw: string;
  parentInLaw: string;
  sonInLaw: string;
  daughterInLaw: string;
  childInLaw: string;
  brotherInLaw: string;
  sisterInLaw: string;
  siblingInLaw: string;
  stepfather: string;
  stepmother: string;
  stepparent: string;
  stepson: string;
  stepdaughter: string;
  stepchild: string;
  stepbrother: string;
  stepsister: string;
  stepsibling: string;
  compose: (head: string, owner: string) => string;
  connection: (deg: number) => string;
}

const COMPACT_TERMS: Partial<Record<SupportedLocale, CompactLocaleTerms>> = {
  de: {
    self: 'dieselbe Person',
    father: 'Vater',
    mother: 'Mutter',
    parent: 'Elternteil',
    grandfather: 'Großvater',
    grandmother: 'Großmutter',
    grandparent: 'Großelternteil',
    greatPrefix: (n) => (n === 1 ? 'Ur' : `${n}× Ur-`),
    son: 'Sohn',
    daughter: 'Tochter',
    child: 'Kind',
    grandson: 'Enkel',
    granddaughter: 'Enkelin',
    grandchild: 'Enkelkind',
    brother: 'Bruder',
    sister: 'Schwester',
    sibling: 'Geschwister',
    halfPrefix: 'Halb',
    uncle: 'Onkel',
    aunt: 'Tante',
    auntUncle: 'Onkel/Tante',
    nephew: 'Neffe',
    niece: 'Nichte',
    nieceNephew: 'Neffe/Nichte',
    cousinM: 'Cousin',
    cousinF: 'Cousine',
    cousinN: 'Cousin/Cousine',
    husband: 'Ehemann',
    wife: 'Ehefrau',
    spouse: 'Ehepartner',
    fatherInLaw: 'Schwiegervater',
    motherInLaw: 'Schwiegermutter',
    parentInLaw: 'Schwiegerelternteil',
    sonInLaw: 'Schwiegersohn',
    daughterInLaw: 'Schwiegertochter',
    childInLaw: 'Schwiegerkind',
    brotherInLaw: 'Schwager',
    sisterInLaw: 'Schwägerin',
    siblingInLaw: 'Schwager/Schwägerin',
    stepfather: 'Stiefvater',
    stepmother: 'Stiefmutter',
    stepparent: 'Stiefelternteil',
    stepson: 'Stiefsohn',
    stepdaughter: 'Stieftochter',
    stepchild: 'Stiefkind',
    stepbrother: 'Stiefbruder',
    stepsister: 'Stiefschwester',
    stepsibling: 'Stiefgeschwister',
    compose: (head, owner) => `${head} (${owner})`,
    connection: (deg) => `Verbindung (${deg}. Grad)`,
  },
  fr: {
    self: 'même personne',
    father: 'père',
    mother: 'mère',
    parent: 'parent',
    grandfather: 'grand-père',
    grandmother: 'grand-mère',
    grandparent: 'grand-parent',
    greatPrefix: (n) => (n === 1 ? 'arrière-' : `${n}× arrière-`),
    son: 'fils',
    daughter: 'fille',
    child: 'enfant',
    grandson: 'petit-fils',
    granddaughter: 'petite-fille',
    grandchild: 'petit-enfant',
    brother: 'frère',
    sister: 'sœur',
    sibling: 'frère/sœur',
    halfPrefix: 'demi-',
    uncle: 'oncle',
    aunt: 'tante',
    auntUncle: 'oncle/tante',
    nephew: 'neveu',
    niece: 'nièce',
    nieceNephew: 'neveu/nièce',
    cousinM: 'cousin',
    cousinF: 'cousine',
    cousinN: 'cousin(e)',
    husband: 'époux',
    wife: 'épouse',
    spouse: 'conjoint',
    fatherInLaw: 'beau-père',
    motherInLaw: 'belle-mère',
    parentInLaw: 'beau-parent',
    sonInLaw: 'gendre',
    daughterInLaw: 'belle-fille',
    childInLaw: 'beau-fils/belle-fille',
    brotherInLaw: 'beau-frère',
    sisterInLaw: 'belle-sœur',
    siblingInLaw: 'beau-frère/belle-sœur',
    stepfather: 'beau-père',
    stepmother: 'belle-mère',
    stepparent: 'beau-parent',
    stepson: 'beau-fils',
    stepdaughter: 'belle-fille',
    stepchild: 'bel-enfant',
    stepbrother: 'demi-frère par alliance',
    stepsister: 'demi-sœur par alliance',
    stepsibling: 'frère/sœur par alliance',
    compose: (head, owner) => `${head} de ${owner}`,
    connection: (deg) => `lien au ${deg}e degré`,
  },
  es: {
    self: 'la misma persona',
    father: 'padre',
    mother: 'madre',
    parent: 'progenitor',
    grandfather: 'abuelo',
    grandmother: 'abuela',
    grandparent: 'abuelo/a',
    greatPrefix: (n) => (n === 1 ? 'bis' : n === 2 ? 'tatar' : `${n}× bis`),
    son: 'hijo',
    daughter: 'hija',
    child: 'hijo/a',
    grandson: 'nieto',
    granddaughter: 'nieta',
    grandchild: 'nieto/a',
    brother: 'hermano',
    sister: 'hermana',
    sibling: 'hermano/a',
    halfPrefix: 'medio ',
    uncle: 'tío',
    aunt: 'tía',
    auntUncle: 'tío/a',
    nephew: 'sobrino',
    niece: 'sobrina',
    nieceNephew: 'sobrino/a',
    cousinM: 'primo',
    cousinF: 'prima',
    cousinN: 'primo/a',
    husband: 'esposo',
    wife: 'esposa',
    spouse: 'cónyuge',
    fatherInLaw: 'suegro',
    motherInLaw: 'suegra',
    parentInLaw: 'suegro/a',
    sonInLaw: 'yerno',
    daughterInLaw: 'nuera',
    childInLaw: 'yerno/nuera',
    brotherInLaw: 'cuñado',
    sisterInLaw: 'cuñada',
    siblingInLaw: 'cuñado/a',
    stepfather: 'padrastro',
    stepmother: 'madrastra',
    stepparent: 'padrastro/madrastra',
    stepson: 'hijastro',
    stepdaughter: 'hijastra',
    stepchild: 'hijastro/a',
    stepbrother: 'hermanastro',
    stepsister: 'hermanastra',
    stepsibling: 'hermanastro/a',
    compose: (head, owner) => `${head} de ${owner}`,
    connection: (deg) => `conexión de ${deg}.º grado`,
  },
  cs: {
    self: 'táž osoba',
    father: 'otec',
    mother: 'matka',
    parent: 'rodič',
    grandfather: 'dědeček',
    grandmother: 'babička',
    grandparent: 'prarodič',
    greatPrefix: (n) => (n <= 3 ? 'pra'.repeat(n) : `${n}× pra-`),
    son: 'syn',
    daughter: 'dcera',
    child: 'dítě',
    grandson: 'vnuk',
    granddaughter: 'vnučka',
    grandchild: 'vnouče',
    brother: 'bratr',
    sister: 'sestra',
    sibling: 'sourozenec',
    halfPrefix: 'nevlastní ',
    uncle: 'strýc',
    aunt: 'teta',
    auntUncle: 'strýc/teta',
    nephew: 'synovec',
    niece: 'neteř',
    nieceNephew: 'synovec/neteř',
    cousinM: 'bratranec',
    cousinF: 'sestřenice',
    cousinN: 'bratranec/sestřenice',
    husband: 'manžel',
    wife: 'manželka',
    spouse: 'partner',
    fatherInLaw: 'tchán',
    motherInLaw: 'tchyně',
    parentInLaw: 'tchán/tchyně',
    sonInLaw: 'zeť',
    daughterInLaw: 'snacha',
    childInLaw: 'zeť/snacha',
    brotherInLaw: 'švagr',
    sisterInLaw: 'švagrová',
    siblingInLaw: 'švagr/švagrová',
    stepfather: 'otčím',
    stepmother: 'macecha',
    stepparent: 'nevlastní rodič',
    stepson: 'nevlastní syn',
    stepdaughter: 'nevlastní dcera',
    stepchild: 'nevlastní dítě',
    stepbrother: 'nevlastní bratr',
    stepsister: 'nevlastní sestra',
    stepsibling: 'nevlastní sourozenec',
    compose: (head, owner) => `${head} (${owner})`,
    connection: (deg) => `spojení ${deg}. stupně`,
  },
  it: {
    self: 'stessa persona',
    father: 'padre',
    mother: 'madre',
    parent: 'genitore',
    grandfather: 'nonno',
    grandmother: 'nonna',
    grandparent: 'nonno/a',
    greatPrefix: (n) => (n === 1 ? 'bis' : `${n}× bis`),
    son: 'figlio',
    daughter: 'figlia',
    child: 'figlio/a',
    grandson: 'nipote',
    granddaughter: 'nipote',
    grandchild: 'nipote',
    brother: 'fratello',
    sister: 'sorella',
    sibling: 'fratello/sorella',
    halfPrefix: 'fratellastro/sorellastra · ',
    uncle: 'zio',
    aunt: 'zia',
    auntUncle: 'zio/a',
    nephew: 'nipote',
    niece: 'nipote',
    nieceNephew: 'nipote',
    cousinM: 'cugino',
    cousinF: 'cugina',
    cousinN: 'cugino/a',
    husband: 'marito',
    wife: 'moglie',
    spouse: 'coniuge',
    fatherInLaw: 'suocero',
    motherInLaw: 'suocera',
    parentInLaw: 'suocero/a',
    sonInLaw: 'genero',
    daughterInLaw: 'nuora',
    childInLaw: 'genero/nuora',
    brotherInLaw: 'cognato',
    sisterInLaw: 'cognata',
    siblingInLaw: 'cognato/a',
    stepfather: 'patrigno',
    stepmother: 'matrigna',
    stepparent: 'genitore acquisito',
    stepson: 'figliastro',
    stepdaughter: 'figliastra',
    stepchild: 'figliastro/a',
    stepbrother: 'fratellastro',
    stepsister: 'sorellastra',
    stepsibling: 'fratellastro/sorellastra',
    compose: (head, owner) => `${head} di ${owner}`,
    connection: (deg) => `legame di ${deg}° grado`,
  },
  nl: {
    self: 'dezelfde persoon',
    father: 'vader',
    mother: 'moeder',
    parent: 'ouder',
    grandfather: 'grootvader',
    grandmother: 'grootmoeder',
    grandparent: 'grootouder',
    greatPrefix: (n) => (n === 1 ? 'over' : `${n}× over-`),
    son: 'zoon',
    daughter: 'dochter',
    child: 'kind',
    grandson: 'kleinzoon',
    granddaughter: 'kleindochter',
    grandchild: 'kleinkind',
    brother: 'broer',
    sister: 'zus',
    sibling: 'broer/zus',
    halfPrefix: 'half',
    uncle: 'oom',
    aunt: 'tante',
    auntUncle: 'oom/tante',
    nephew: 'neef',
    niece: 'nicht',
    nieceNephew: 'neef/nicht',
    cousinM: 'neef',
    cousinF: 'nicht',
    cousinN: 'neef/nicht',
    husband: 'echtgenoot',
    wife: 'echtgenote',
    spouse: 'partner',
    fatherInLaw: 'schoonvader',
    motherInLaw: 'schoonmoeder',
    parentInLaw: 'schoonouder',
    sonInLaw: 'schoonzoon',
    daughterInLaw: 'schoondochter',
    childInLaw: 'schoonkind',
    brotherInLaw: 'zwager',
    sisterInLaw: 'schoonzus',
    siblingInLaw: 'zwager/schoonzus',
    stepfather: 'stiefvader',
    stepmother: 'stiefmoeder',
    stepparent: 'stiefouder',
    stepson: 'stiefzoon',
    stepdaughter: 'stiefdochter',
    stepchild: 'stiefkind',
    stepbrother: 'stiefbroer',
    stepsister: 'stiefzus',
    stepsibling: 'stiefbroer/stiefzus',
    compose: (head, owner) => `${head} van ${owner}`,
    connection: (deg) => `verbinding (${deg}e graad)`,
  },
  pt: {
    self: 'mesma pessoa',
    father: 'pai',
    mother: 'mãe',
    parent: 'genitor',
    grandfather: 'avô',
    grandmother: 'avó',
    grandparent: 'avô/avó',
    greatPrefix: (n) => (n === 1 ? 'bis' : n === 2 ? 'tris' : `${n}× bis`),
    son: 'filho',
    daughter: 'filha',
    child: 'filho(a)',
    grandson: 'neto',
    granddaughter: 'neta',
    grandchild: 'neto(a)',
    brother: 'irmão',
    sister: 'irmã',
    sibling: 'irmão/irmã',
    halfPrefix: 'meio-',
    uncle: 'tio',
    aunt: 'tia',
    auntUncle: 'tio/tia',
    nephew: 'sobrinho',
    niece: 'sobrinha',
    nieceNephew: 'sobrinho(a)',
    cousinM: 'primo',
    cousinF: 'prima',
    cousinN: 'primo(a)',
    husband: 'marido',
    wife: 'esposa',
    spouse: 'cônjuge',
    fatherInLaw: 'sogro',
    motherInLaw: 'sogra',
    parentInLaw: 'sogro(a)',
    sonInLaw: 'genro',
    daughterInLaw: 'nora',
    childInLaw: 'genro/nora',
    brotherInLaw: 'cunhado',
    sisterInLaw: 'cunhada',
    siblingInLaw: 'cunhado(a)',
    stepfather: 'padrasto',
    stepmother: 'madrasta',
    stepparent: 'padrasto/madrasta',
    stepson: 'enteado',
    stepdaughter: 'enteada',
    stepchild: 'enteado(a)',
    stepbrother: 'meio-irmão',
    stepsister: 'meia-irmã',
    stepsibling: 'meio-irmão(ã)',
    compose: (head, owner) => `${head} de ${owner}`,
    connection: (deg) => `conexão de ${deg}º grau`,
  },
  sv: {
    self: 'samma person',
    father: 'far',
    mother: 'mor',
    parent: 'förälder',
    grandfather: 'farfar/morfar',
    grandmother: 'farmor/mormor',
    grandparent: 'far-/morförälder',
    greatPrefix: (n) => (n === 1 ? 'gammel' : `${n}× gammel-`),
    son: 'son',
    daughter: 'dotter',
    child: 'barn',
    grandson: 'barnbarn (son)',
    granddaughter: 'barnbarn (dotter)',
    grandchild: 'barnbarn',
    brother: 'bror',
    sister: 'syster',
    sibling: 'syskon',
    halfPrefix: 'halv',
    uncle: 'farbror/morbror',
    aunt: 'faster/moster',
    auntUncle: 'far-/morbror eller faster/moster',
    nephew: 'brorson/systerson',
    niece: 'brorsdotter/systerdotter',
    nieceNephew: 'syskonbarn',
    cousinM: 'kusin',
    cousinF: 'kusin',
    cousinN: 'kusin',
    husband: 'make',
    wife: 'maka',
    spouse: 'partner',
    fatherInLaw: 'svärfar',
    motherInLaw: 'svärmor',
    parentInLaw: 'svärförälder',
    sonInLaw: 'svärson',
    daughterInLaw: 'svärdotter',
    childInLaw: 'svärbarn',
    brotherInLaw: 'svåger',
    sisterInLaw: 'svägerska',
    siblingInLaw: 'svåger/svägerska',
    stepfather: 'styvfar',
    stepmother: 'styvmor',
    stepparent: 'styvförälder',
    stepson: 'styvson',
    stepdaughter: 'styvdotter',
    stepchild: 'styvbarn',
    stepbrother: 'styvbror',
    stepsister: 'styvsyster',
    stepsibling: 'styvsyskon',
    compose: (head, owner) => `${owner}s ${head}`,
    connection: (deg) => `koppling (${deg} steg)`,
  },
  ru: {
    self: 'тот же человек',
    father: 'отец',
    mother: 'мать',
    parent: 'родитель',
    grandfather: 'дедушка',
    grandmother: 'бабушка',
    grandparent: 'дедушка/бабушка',
    greatPrefix: (n) => (n <= 3 ? 'пра'.repeat(n) : `${n}× пра-`),
    son: 'сын',
    daughter: 'дочь',
    child: 'ребёнок',
    grandson: 'внук',
    granddaughter: 'внучка',
    grandchild: 'внук/внучка',
    brother: 'брат',
    sister: 'сестра',
    sibling: 'брат/сестра',
    halfPrefix: 'сводный/единокровный ',
    uncle: 'дядя',
    aunt: 'тётя',
    auntUncle: 'дядя/тётя',
    nephew: 'племянник',
    niece: 'племянница',
    nieceNephew: 'племянник/племянница',
    cousinM: 'двоюродный брат',
    cousinF: 'двоюродная сестра',
    cousinN: 'двоюродный брат/сестра',
    husband: 'муж',
    wife: 'жена',
    spouse: 'супруг(а)',
    fatherInLaw: 'тесть/свёкор',
    motherInLaw: 'тёща/свекровь',
    parentInLaw: 'родитель супруга',
    sonInLaw: 'зять',
    daughterInLaw: 'невестка',
    childInLaw: 'зять/невестка',
    brotherInLaw: 'шурин/деверь/зять',
    sisterInLaw: 'золовка/свояченица/невестка',
    siblingInLaw: 'свойственник',
    stepfather: 'отчим',
    stepmother: 'мачеха',
    stepparent: 'отчим/мачеха',
    stepson: 'пасынок',
    stepdaughter: 'падчерица',
    stepchild: 'пасынок/падчерица',
    stepbrother: 'сводный брат',
    stepsister: 'сводная сестра',
    stepsibling: 'сводный брат/сестра',
    compose: (head, owner) => `${head} (${owner})`,
    connection: (deg) => `связь (${deg} шагов)`,
  },
  uk: {
    self: 'та сама особа',
    father: 'батько',
    mother: 'мати',
    parent: 'батько/мати',
    grandfather: 'дідусь',
    grandmother: 'бабуся',
    grandparent: 'дідусь/бабуся',
    greatPrefix: (n) => (n <= 3 ? 'пра'.repeat(n) : `${n}× пра-`),
    son: 'син',
    daughter: 'дочка',
    child: 'дитина',
    grandson: 'онук',
    granddaughter: 'онука',
    grandchild: 'онук/онука',
    brother: 'брат',
    sister: 'сестра',
    sibling: 'брат/сестра',
    halfPrefix: 'зведений ',
    uncle: 'дядько',
    aunt: 'тітка',
    auntUncle: 'дядько/тітка',
    nephew: 'племінник',
    niece: 'племінниця',
    nieceNephew: 'племінник/племінниця',
    cousinM: 'двоюрідний брат',
    cousinF: 'двоюрідна сестра',
    cousinN: 'двоюрідний брат/сестра',
    husband: 'чоловік',
    wife: 'дружина',
    spouse: 'подружжя',
    fatherInLaw: 'тесть/свекор',
    motherInLaw: 'теща/свекруха',
    parentInLaw: 'батько/мати подружжя',
    sonInLaw: 'зять',
    daughterInLaw: 'невістка',
    childInLaw: 'зять/невістка',
    brotherInLaw: 'шурин/дівер/зять',
    sisterInLaw: 'зовиця/своячка/невістка',
    siblingInLaw: 'свояк/своячка',
    stepfather: 'вітчим',
    stepmother: 'мачуха',
    stepparent: 'вітчим/мачуха',
    stepson: 'пасинок',
    stepdaughter: 'падчерка',
    stepchild: 'пасинок/падчерка',
    stepbrother: 'зведений брат',
    stepsister: 'зведена сестра',
    stepsibling: 'зведений брат/сестра',
    compose: (head, owner) => `${head} (${owner})`,
    connection: (deg) => `звʼязок (${deg} кроків)`,
  },
  bg: {
    self: 'същото лице',
    father: 'баща',
    mother: 'майка',
    parent: 'родител',
    grandfather: 'дядо',
    grandmother: 'баба',
    grandparent: 'дядо/баба',
    greatPrefix: (n) => (n <= 3 ? 'пра'.repeat(n) : `${n}× пра-`),
    son: 'син',
    daughter: 'дъщеря',
    child: 'дете',
    grandson: 'внук',
    granddaughter: 'внучка',
    grandchild: 'внук/внучка',
    brother: 'брат',
    sister: 'сестра',
    sibling: 'брат/сестра',
    halfPrefix: 'полу',
    uncle: 'чичо/вуйчо',
    aunt: 'леля',
    auntUncle: 'чичо/леля',
    nephew: 'племенник',
    niece: 'племенница',
    nieceNephew: 'племенник/племенница',
    cousinM: 'братовчед',
    cousinF: 'братовчедка',
    cousinN: 'братовчед/ка',
    husband: 'съпруг',
    wife: 'съпруга',
    spouse: 'съпруг/а',
    fatherInLaw: 'тъст/свекър',
    motherInLaw: 'тъща/свекърва',
    parentInLaw: 'тъст/тъща',
    sonInLaw: 'зет',
    daughterInLaw: 'снаха',
    childInLaw: 'зет/снаха',
    brotherInLaw: 'шурей/девер/зет',
    sisterInLaw: 'зълва/балдаза/снаха',
    siblingInLaw: 'сват/сватя',
    stepfather: 'пастрок',
    stepmother: 'мащеха',
    stepparent: 'пастрок/мащеха',
    stepson: 'доведен син',
    stepdaughter: 'доведена дъщеря',
    stepchild: 'доведено дете',
    stepbrother: 'доведен брат',
    stepsister: 'доведена сестра',
    stepsibling: 'доведен брат/сестра',
    compose: (head, owner) => `${head} (${owner})`,
    connection: (deg) => `връзка (${deg} стъпки)`,
  },
  fi: {
    self: 'sama henkilö',
    father: 'isä',
    mother: 'äiti',
    parent: 'vanhempi',
    grandfather: 'isoisä',
    grandmother: 'isoäiti',
    grandparent: 'isovanhempi',
    greatPrefix: (n) => `${n}× iso-`,
    son: 'poika',
    daughter: 'tytär',
    child: 'lapsi',
    grandson: 'pojanpoika/tyttärenpoika',
    granddaughter: 'pojantytär/tyttärentytär',
    grandchild: 'lapsenlapsi',
    brother: 'veli',
    sister: 'sisar',
    sibling: 'sisarus',
    halfPrefix: 'puoli',
    uncle: 'setä/eno',
    aunt: 'täti',
    auntUncle: 'setä/eno/täti',
    nephew: 'veljen-/sisarenpoika',
    niece: 'veljen-/sisarentytär',
    nieceNephew: 'sisaruksen lapsi',
    cousinM: 'serkku',
    cousinF: 'serkku',
    cousinN: 'serkku',
    husband: 'aviomies',
    wife: 'vaimo',
    spouse: 'puoliso',
    fatherInLaw: 'appi',
    motherInLaw: 'anoppi',
    parentInLaw: 'appivanhempi',
    sonInLaw: 'vävy',
    daughterInLaw: 'miniä',
    childInLaw: 'vävy/miniä',
    brotherInLaw: 'lanko',
    sisterInLaw: 'käly',
    siblingInLaw: 'lanko/käly',
    stepfather: 'isäpuoli',
    stepmother: 'äitipuoli',
    stepparent: 'vanhempipuoli',
    stepson: 'poikapuoli',
    stepdaughter: 'tytärpuoli',
    stepchild: 'lapsipuoli',
    stepbrother: 'velipuoli',
    stepsister: 'sisarpuoli',
    stepsibling: 'sisaruspuoli',
    compose: (head, owner) => `${head} (${owner})`,
    connection: (deg) => `yhteys (${deg} askelta)`,
  },
  hu: {
    self: 'ugyanaz a személy',
    father: 'apa',
    mother: 'anya',
    parent: 'szülő',
    grandfather: 'nagyapa',
    grandmother: 'nagyanya',
    grandparent: 'nagyszülő',
    greatPrefix: (n) => (n === 1 ? 'déd' : n === 2 ? 'ük' : `${n}× déd-`),
    son: 'fiú',
    daughter: 'lány',
    child: 'gyermek',
    grandson: 'unoka',
    granddaughter: 'unoka',
    grandchild: 'unoka',
    brother: 'fivér',
    sister: 'nővér/húg',
    sibling: 'testvér',
    halfPrefix: 'fél',
    uncle: 'nagybácsi',
    aunt: 'nagynéni',
    auntUncle: 'nagybácsi/nagynéni',
    nephew: 'unokaöcs',
    niece: 'unokahúg',
    nieceNephew: 'unokaöcs/unokahúg',
    cousinM: 'unokatestvér',
    cousinF: 'unokatestvér',
    cousinN: 'unokatestvér',
    husband: 'férj',
    wife: 'feleség',
    spouse: 'házastárs',
    fatherInLaw: 'após',
    motherInLaw: 'anyós',
    parentInLaw: 'após/anyós',
    sonInLaw: 'vő',
    daughterInLaw: 'meny',
    childInLaw: 'vő/meny',
    brotherInLaw: 'sógor',
    sisterInLaw: 'sógornő',
    siblingInLaw: 'sógor/sógornő',
    stepfather: 'mostohaapa',
    stepmother: 'mostohaanya',
    stepparent: 'mostohaszülő',
    stepson: 'mostohafiú',
    stepdaughter: 'mostohalány',
    stepchild: 'mostohagyermek',
    stepbrother: 'mostohafivér',
    stepsister: 'mostohanővér',
    stepsibling: 'mostohatestvér',
    compose: (head, owner) => `${owner} – ${head}`,
    connection: (deg) => `kapcsolat (${deg} lépés)`,
  },
};

function formatCompact(
  rel: RelationClassification,
  t: CompactLocaleTerms,
  locale: SupportedLocale,
): string {
  switch (rel.kind) {
    case 'self':
      return t.self;
    case 'direct-ancestor': {
      if (rel.generations === 1) return pickSex(rel.targetSex, t.father, t.mother, t.parent);
      // Swedish paternal/maternal distinction for grandparents
      if (locale === 'sv' && rel.generations === 2 && rel.lineage) {
        if (rel.lineage === 'paternal')
          return pickSex(rel.targetSex, 'farfar', 'farmor', t.grandparent);
        return pickSex(rel.targetSex, 'morfar', 'mormor', t.grandparent);
      }
      const base = pickSex(rel.targetSex, t.grandfather, t.grandmother, t.grandparent);
      return `${rel.generations > 2 ? t.greatPrefix(rel.generations - 2) : ''}${base}`;
    }
    case 'direct-descendant': {
      if (rel.generations === 1) return pickSex(rel.targetSex, t.son, t.daughter, t.child);
      const base = pickSex(rel.targetSex, t.grandson, t.granddaughter, t.grandchild);
      return `${rel.generations > 2 ? t.greatPrefix(rel.generations - 2) : ''}${base}`;
    }
    case 'sibling':
      return `${rel.isHalf ? t.halfPrefix : ''}${pickSex(rel.targetSex, t.brother, t.sister, t.sibling)}`;
    case 'aunt-uncle': {
      if (locale === 'sv' && rel.generationsUp === 2 && rel.lineage) {
        if (rel.lineage === 'paternal')
          return pickSex(rel.targetSex, 'farbror', 'faster', t.auntUncle);
        return pickSex(rel.targetSex, 'morbror', 'moster', t.auntUncle);
      }
      const base = pickSex(rel.targetSex, t.uncle, t.aunt, t.auntUncle);
      const pre = rel.generationsUp > 2 ? t.greatPrefix(rel.generationsUp - 2) : '';
      return `${rel.isHalf ? t.halfPrefix : ''}${pre}${base}`;
    }
    case 'niece-nephew': {
      const base = pickSex(rel.targetSex, t.nephew, t.niece, t.nieceNephew);
      const pre = rel.generationsDown > 2 ? t.greatPrefix(rel.generationsDown - 2) : '';
      return `${rel.isHalf ? t.halfPrefix : ''}${pre}${base}`;
    }
    case 'cousin': {
      const base = pickSex(rel.targetSex, t.cousinM, t.cousinF, t.cousinN);
      const half = rel.isHalf ? t.halfPrefix : '';
      if (rel.degree === 1 && rel.removed === 0) return `${half}${base}`;
      const parts: string[] = [];
      if (rel.degree > 1) parts.push(`${rel.degree}.`);
      if (rel.removed > 0) parts.push(`${rel.removedDirection === 'up' ? '+' : '-'}${rel.removed}`);
      return `${half}${base} (${parts.join(', ')})`;
    }
    case 'spouse':
      return pickSex(rel.targetSex, t.husband, t.wife, t.spouse);
    case 'parent-in-law':
      return pickSex(rel.targetSex, t.fatherInLaw, t.motherInLaw, t.parentInLaw);
    case 'child-in-law':
      return pickSex(rel.targetSex, t.sonInLaw, t.daughterInLaw, t.childInLaw);
    case 'sibling-in-law':
      return pickSex(rel.targetSex, t.brotherInLaw, t.sisterInLaw, t.siblingInLaw);
    case 'step-parent':
      return pickSex(rel.targetSex, t.stepfather, t.stepmother, t.stepparent);
    case 'step-child':
      return pickSex(rel.targetSex, t.stepson, t.stepdaughter, t.stepchild);
    case 'step-sibling':
      return pickSex(rel.targetSex, t.stepbrother, t.stepsister, t.stepsibling);
    case 'composed-in-law': {
      const spouseText = pickSex(rel.spouseSex, t.husband, t.wife, t.spouse);
      const bloodText = formatCompact(rel.blood, t, locale);
      if (rel.order === 'spouse-then-blood') {
        return t.compose(bloodText, spouseText);
      }
      return t.compose(spouseText, bloodText);
    }
    case 'connection':
      return t.connection(rel.degrees);
  }
}

/** Capitalizes the first character of a formatted kinship label for display headings. */
export function capitalizeFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** Formats a structured `RelationClassification` into a concise localized label. */
export function formatRelationshipLabel(
  rel: RelationClassification,
  locale: string | undefined,
): string {
  const loc = resolveLocale(locale);
  if (loc === 'en') return formatEnglish(rel);
  if (loc === 'pl') return formatPolish(rel);
  const terms = COMPACT_TERMS[loc];
  return terms ? formatCompact(rel, terms, loc) : formatEnglish(rel);
}

/** Formats a full human-readable sentence describing how Person B relates to Person A. */
export function formatRelationshipSentence(
  nameA: string,
  nameB: string,
  rel: RelationClassification,
  locale: string | undefined,
): string {
  const m = getMessages(locale);
  if (rel.kind === 'self') {
    return m.sentenceSamePerson(nameA);
  }
  return m.sentenceIs(nameA, nameB, formatRelationshipLabel(rel, locale));
}

/** Formats a single directed step label (e.g., `father`, `daughter`, `wife`, `brother`) in the active locale. */
export function formatStepLabel(
  edge: EdgeKind,
  targetSex: Sex,
  locale: string | undefined,
  options?: { isHalf?: boolean },
): string {
  const m = getMessages(locale);
  if (edge === 'parent') return pickSex(targetSex, m.stepFather, m.stepMother, m.stepParent);
  if (edge === 'child') return pickSex(targetSex, m.stepSon, m.stepDaughter, m.stepChild);
  if (edge === 'sibling') {
    return formatRelationshipLabel(
      { kind: 'sibling', isHalf: Boolean(options?.isHalf), targetSex },
      locale,
    );
  }
  return pickSex(targetSex, m.stepHusband, m.stepWife, m.stepSpouse);
}

/** Formats a theoretical shared DNA coefficient (`0..1`) as a clean percentage string. */
export function formatSharedDnaPercent(coeff: number): string {
  const pct = coeff * 100;
  if (pct >= 10) return `${pct.toFixed(1).replace(/\.0$/, '')}%`;
  if (pct >= 1) return `${pct.toFixed(2).replace(/0$/, '').replace(/\.0$/, '')}%`;
  if (pct >= 0.1) return `${pct.toFixed(2)}%`;
  return `${pct.toFixed(3)}%`;
}
