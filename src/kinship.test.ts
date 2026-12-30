import { validateSettingsSchema } from '@oaksjs/plugin/helpers';
import { describe, expect, it } from 'vitest';
import { buildSettingsSchema, getMessages, SUPPORTED_LOCALES } from './i18n.js';
import { formatRelationshipLabel, formatStepLabel } from './kinship.js';
import type { RelationClassification } from './types.js';

describe('i18n & kinship formatting across all 15 locales', () => {
  const sampleClassifications: RelationClassification[] = [
    { kind: 'self' },
    { kind: 'direct-ancestor', generations: 1, targetSex: 'F' },
    { kind: 'direct-ancestor', generations: 2, targetSex: 'M', lineage: 'paternal' },
    { kind: 'direct-ancestor', generations: 4, targetSex: 'F' },
    { kind: 'direct-descendant', generations: 2, targetSex: 'F' },
    { kind: 'sibling', isHalf: false, targetSex: 'M' },
    { kind: 'sibling', isHalf: true, targetSex: 'F' },
    { kind: 'aunt-uncle', generationsUp: 2, isHalf: false, targetSex: 'M', lineage: 'paternal' },
    { kind: 'niece-nephew', generationsDown: 2, isHalf: false, targetSex: 'F' },
    {
      kind: 'cousin',
      degree: 1,
      removed: 0,
      removedDirection: 'none',
      isHalf: false,
      targetSex: 'M',
    },
    {
      kind: 'cousin',
      degree: 2,
      removed: 1,
      removedDirection: 'up',
      isHalf: false,
      targetSex: 'F',
    },
    { kind: 'spouse', targetSex: 'F' },
    { kind: 'parent-in-law', generations: 1, targetSex: 'F' },
    { kind: 'child-in-law', generations: 1, targetSex: 'M' },
    { kind: 'sibling-in-law', subtype: 'spouse-sibling', targetSex: 'M' },
    { kind: 'step-parent', targetSex: 'F' },
    {
      kind: 'composed-in-law',
      order: 'spouse-then-blood',
      spouseSex: 'F',
      blood: { kind: 'direct-ancestor', generations: 2, targetSex: 'F' },
      targetSex: 'F',
    },
    { kind: 'connection', degrees: 6, marriageCount: 2, targetSex: 'U' },
  ];

  it('produces non-empty labels and valid settings schemas for all 15 supported locales', () => {
    expect(SUPPORTED_LOCALES).toHaveLength(15);
    for (const locale of SUPPORTED_LOCALES) {
      const m = getMessages(locale);
      expect(m.title.length).toBeGreaterThan(0);

      const schema = buildSettingsSchema(locale);
      const validation = validateSettingsSchema(schema);
      expect(
        validation.valid,
        `Invalid schema for ${locale}: ${validation.errors.join(', ')}`,
      ).toBe(true);

      for (const rel of sampleClassifications) {
        const label = formatRelationshipLabel(rel, locale);
        expect(label.trim().length, `Empty label for ${locale} / ${rel.kind}`).toBeGreaterThan(0);
      }

      expect(formatStepLabel('parent', 'M', locale).length).toBeGreaterThan(0);
      expect(formatStepLabel('child', 'F', locale).length).toBeGreaterThan(0);
      expect(formatStepLabel('spouse', 'U', locale).length).toBeGreaterThan(0);
    }
  });

  it('uses Polish root terminology "osoba główna" (never "korzeń")', () => {
    const pl = getMessages('pl');
    expect(pl.useRootTooltip.toLowerCase()).toContain('osobę główną');
    expect(pl.showChartForPerson.toLowerCase()).toContain('osobę główną');
    expect(JSON.stringify(pl).toLowerCase()).not.toContain('korzeń');
  });

  it('uses Swedish paternal/maternal grandparent terms when lineage is known', () => {
    expect(
      formatRelationshipLabel(
        { kind: 'direct-ancestor', generations: 2, targetSex: 'M', lineage: 'paternal' },
        'sv',
      ),
    ).toBe('farfar');
    expect(
      formatRelationshipLabel(
        { kind: 'direct-ancestor', generations: 2, targetSex: 'F', lineage: 'maternal' },
        'sv',
      ),
    ).toBe('mormor');
  });
});
