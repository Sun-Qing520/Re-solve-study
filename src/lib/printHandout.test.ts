import { describe, expect, it } from 'vitest';
import { createDemoRecords } from '../data/demoRecords';
import { findQuestionById } from '../data/questions';
import { MAX_NOTE_LENGTH, updateRecordNote } from './reviewFlow';
import { buildPrintHandoutItems } from './printHandout';
import { ensureTaskVariant } from './variantFlow';

describe('printHandout & updateRecordNote', () => {
  const fixedNow = new Date('2026-12-16T09:00:00.000Z');

  it('builds handout items using active variant when present and template otherwise', () => {
    const demo = createDemoRecords(fixedNow);
    const practiceRecord = demo.find((r) => r.status === 'needs_practice')!;
    const template = findQuestionById(practiceRecord.templateId)!;
    const withVariant = ensureTaskVariant(practiceRecord, template, fixedNow);

    const diagnosisRecord = demo.find((r) => r.status === 'needs_diagnosis')!;
    const items = buildPrintHandoutItems([withVariant, diagnosisRecord], fixedNow);

    expect(items).toHaveLength(2);
    expect(items[0]?.isVariant).toBe(true);
    expect(items[0]?.variantSeed).toBe(withVariant.activeVariant?.seed ?? null);
    expect(items[0]?.stem).toBe(withVariant.activeVariant?.stem);

    expect(items[1]?.isVariant).toBe(false);
    expect(items[1]?.errorTypeLabel).toBe('尚未定位');
  });

  it('trims note, preserves status, and rejects notes exceeding MAX_NOTE_LENGTH', () => {
    const demo = createDemoRecords(fixedNow);
    const record = demo[0]!;
    const updated = updateRecordNote(record, '  先画受力图，再列正交分解方程  ', fixedNow);

    expect(updated.note).toBe('先画受力图，再列正交分解方程');
    expect(updated.status).toBe(record.status);
    expect(updated.updatedAt).toBe(fixedNow.toISOString());

    const unchanged = updateRecordNote(updated, '先画受力图，再列正交分解方程', new Date('2026-12-20T00:00:00.000Z'));
    expect(unchanged).toBe(updated);

    expect(() => updateRecordNote(record, '字'.repeat(MAX_NOTE_LENGTH + 1), fixedNow)).toThrow();
  });
});
