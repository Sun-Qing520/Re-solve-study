import { describe, expect, it } from 'vitest';
import { createDemoRecords } from '../data/demoRecords';
import {
  BACKUP_APP_ID,
  BACKUP_FORMAT_VERSION,
  backupFilename,
  createBackupPayload,
  mergeBackupData,
  parseBackupJson,
  serializeBackup,
} from './backup';

describe('backup', () => {
  const fixedNow = new Date('2026-12-16T08:30:00.000Z');

  it('generates readable dated backup filenames', () => {
    const localDate = new Date(2026, 11, 16, 15, 0, 0);
    expect(backupFilename(localDate)).toBe('re-solve-backup-2026-12-16.json');
  });

  it('round-trips wrong questions and screened passed ids faithfully', () => {
    const demo = createDemoRecords(fixedNow);
    const json = serializeBackup(demo, ['T01', 'T02', 'T01', 'UNKNOWN'], fixedNow);
    const parsed = parseBackupJson(json);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    expect(parsed.data.exportedAt).toBe(fixedNow.toISOString());
    expect(parsed.data.wrongQuestions).toHaveLength(demo.length);
    expect(parsed.data.screenedPassedIds).toEqual(['T01', 'T02']);
    expect(parsed.data.skippedWrongQuestions).toBe(0);
    expect(parsed.data.skippedPassedIds).toBe(0);
    expect(parsed.data.demoRecordCount).toBe(demo.length);
  });

  it('rejects empty, malformed, foreign-app, or unsupported-version payloads', () => {
    expect(parseBackupJson('   ').ok).toBe(false);
    expect(parseBackupJson('{bad json').ok).toBe(false);
    expect(parseBackupJson('[]').ok).toBe(false);
    expect(
      parseBackupJson(JSON.stringify({ app: 'other-app', formatVersion: 1, wrongQuestions: [] })).ok,
    ).toBe(false);
    expect(
      parseBackupJson(
        JSON.stringify({ app: BACKUP_APP_ID, formatVersion: 99, wrongQuestions: [] }),
      ).ok,
    ).toBe(false);
  });

  it('skips corrupt records while preserving valid ones and reports counts', () => {
    const demo = createDemoRecords(fixedNow).slice(0, 2);
    const payload = {
      app: BACKUP_APP_ID,
      formatVersion: BACKUP_FORMAT_VERSION,
      exportedAt: fixedNow.toISOString(),
      wrongQuestions: [demo[0], { id: 'broken', templateId: 'T999' }, demo[1]],
      screenedPassedIds: ['T03', 'NOT_A_QUESTION', 123],
    };

    const parsed = parseBackupJson(JSON.stringify(payload));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    expect(parsed.data.wrongQuestions).toHaveLength(2);
    expect(parsed.data.skippedWrongQuestions).toBe(1);
    expect(parsed.data.screenedPassedIds).toEqual(['T03']);
    expect(parsed.data.skippedPassedIds).toBe(2);
  });

  it('fails if every wrong question in a non-empty backup is invalid', () => {
    const payload = {
      app: BACKUP_APP_ID,
      formatVersion: BACKUP_FORMAT_VERSION,
      exportedAt: fixedNow.toISOString(),
      wrongQuestions: [{ id: 'broken' }],
      screenedPassedIds: [],
    };
    const parsed = parseBackupJson(JSON.stringify(payload));
    expect(parsed.ok).toBe(false);
  });

  it('merges backup data by keeping newer updatedAt and unioning passed ids', () => {
    const demo = createDemoRecords(fixedNow);
    const r0 = demo[0]!;
    const r1 = demo[1]!;
    const r2 = demo[2]!;

    const olderR0 = { ...r0, note: '旧笔记', updatedAt: '2026-12-10T00:00:00.000Z' };
    const newerR0 = { ...r0, note: '新笔记', updatedAt: '2026-12-16T00:00:00.000Z' };
    const olderR1 = { ...r1, note: '导入的旧版本', updatedAt: '2026-12-01T00:00:00.000Z' };
    const newerR1 = { ...r1, note: '本地的新版本', updatedAt: '2026-12-16T00:00:00.000Z' };

    const merged = mergeBackupData(
      [olderR0, newerR1],
      ['T01', 'T02'],
      [newerR0, olderR1, r2],
      ['T02', 'T05'],
    );

    expect(merged.addedRecords).toBe(1);
    expect(merged.updatedRecords).toBe(1);
    expect(merged.addedPassedIds).toBe(1);
    expect(merged.wrongQuestions).toHaveLength(3);
    expect(merged.wrongQuestions.find((r) => r.id === r0.id)?.note).toBe('新笔记');
    expect(merged.wrongQuestions.find((r) => r.id === r1.id)?.note).toBe('本地的新版本');
    expect(merged.screenedPassedIds).toEqual(['T01', 'T02', 'T05']);
  });

  it('creates normalized payload with deduplicated valid passed ids', () => {
    const payload = createBackupPayload([], ['T04', 'T04', 'T999'], fixedNow);
    expect(payload.app).toBe(BACKUP_APP_ID);
    expect(payload.formatVersion).toBe(BACKUP_FORMAT_VERSION);
    expect(payload.screenedPassedIds).toEqual(['T04']);
  });
});
