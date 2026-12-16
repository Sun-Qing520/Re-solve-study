import { isDemoRecord } from '../data/demoRecords';
import { findQuestionById } from '../data/questions';
import { isScoreBand, type ScoreBand } from '../types/difficulty';
import type { WrongQuestion } from '../types/wrongQuestion';
import { parseWrongQuestion } from './storage';

export const BACKUP_APP_ID = 're-solve-study';
export const BACKUP_FORMAT_VERSION = 1;

export interface BackupPayload {
  readonly app: typeof BACKUP_APP_ID;
  readonly formatVersion: typeof BACKUP_FORMAT_VERSION;
  readonly exportedAt: string;
  readonly wrongQuestions: readonly WrongQuestion[];
  readonly screenedPassedIds: readonly string[];
  /** 可选分数区间设置（v0.6.1+），向后兼容旧版备份。 */
  readonly scoreBand?: ScoreBand | null;
}

export type BackupImportMode = 'merge' | 'replace';

export interface BackupParseSummary {
  readonly exportedAt: string | null;
  readonly wrongQuestions: readonly WrongQuestion[];
  readonly skippedWrongQuestions: number;
  readonly screenedPassedIds: readonly string[];
  readonly skippedPassedIds: number;
  readonly demoRecordCount: number;
  readonly scoreBand?: ScoreBand | null;
}

export type BackupParseResult =
  | { readonly ok: true; readonly data: BackupParseSummary }
  | { readonly ok: false; readonly error: string };

export interface MergeBackupResult {
  readonly wrongQuestions: readonly WrongQuestion[];
  readonly screenedPassedIds: readonly string[];
  readonly addedRecords: number;
  readonly updatedRecords: number;
  readonly addedPassedIds: number;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseTimestamp(iso: string): number {
  const time = new Date(iso).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** 生成带日期的备份文件名，例如 re-solve-backup-2026-12-16.json。 */
export function backupFilename(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = pad2(now.getMonth() + 1);
  const day = pad2(now.getDate());
  return `re-solve-backup-${year}-${month}-${day}.json`;
}

export function createBackupPayload(
  records: readonly WrongQuestion[],
  passedIds: readonly string[],
  now: Date = new Date(),
  scoreBand?: ScoreBand | null,
): BackupPayload {
  const validPassed: string[] = [];
  const seen = new Set<string>();
  for (const id of passedIds) {
    if (findQuestionById(id) && !seen.has(id)) {
      seen.add(id);
      validPassed.push(id);
    }
  }
  return {
    app: BACKUP_APP_ID,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: now.toISOString(),
    wrongQuestions: [...records],
    screenedPassedIds: validPassed,
    ...(scoreBand !== undefined ? { scoreBand } : {}),
  };
}

export function serializeBackup(
  records: readonly WrongQuestion[],
  passedIds: readonly string[],
  now: Date = new Date(),
  scoreBand?: ScoreBand | null,
): string {
  return JSON.stringify(createBackupPayload(records, passedIds, now, scoreBand), null, 2);
}

/**
 * 解析并校验备份 JSON：
 * - 复用 storage.parseWrongQuestion 逐条校验错题与变式快照；
 * - 过滤不在当前题库中的初筛已会 ID 并去重；
 * - 遇到版本不符或结构错误返回可读的中文原因。
 */
export function parseBackupJson(raw: string): BackupParseResult {
  if (!raw.trim()) {
    return { ok: false, error: '备份文件内容为空，请选择有效的 JSON 备份文件。' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: '无法解析 JSON 格式，请确认选择的是本应用导出的备份文件。' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: '备份文件顶层结构不正确，无法导入。' };
  }

  if (parsed.app !== BACKUP_APP_ID) {
    return { ok: false, error: '该文件不是「再解（Re-solve）」导出的备份文件。' };
  }

  if (parsed.formatVersion !== BACKUP_FORMAT_VERSION) {
    return {
      ok: false,
      error: `不支持的备份格式版本（${String(parsed.formatVersion)}），当前仅支持第 ${BACKUP_FORMAT_VERSION} 版。`,
    };
  }

  if (!Array.isArray(parsed.wrongQuestions)) {
    return { ok: false, error: '备份文件缺少 wrongQuestions 数组字段。' };
  }

  if (parsed.screenedPassedIds !== undefined && !Array.isArray(parsed.screenedPassedIds)) {
    return { ok: false, error: '备份文件中的 screenedPassedIds 字段格式不正确。' };
  }

  const recordMap = new Map<string, WrongQuestion>();
  let skippedWrongQuestions = 0;
  for (const item of parsed.wrongQuestions) {
    const valid = parseWrongQuestion(item);
    if (!valid) {
      skippedWrongQuestions += 1;
      continue;
    }
    const existing = recordMap.get(valid.id);
    if (!existing || parseTimestamp(valid.updatedAt) >= parseTimestamp(existing.updatedAt)) {
      recordMap.set(valid.id, valid);
    }
  }
  const wrongQuestions = [...recordMap.values()];

  const rawPassedIds = (parsed.screenedPassedIds ?? []) as unknown[];
  const passedSet = new Set<string>();
  let skippedPassedIds = 0;
  for (const item of rawPassedIds) {
    if (typeof item === 'string' && findQuestionById(item)) {
      passedSet.add(item);
    } else {
      skippedPassedIds += 1;
    }
  }
  const screenedPassedIds = [...passedSet];

  if (
    parsed.wrongQuestions.length > 0 &&
    wrongQuestions.length === 0 &&
    screenedPassedIds.length === 0
  ) {
    return {
      ok: false,
      error: `备份文件中的 ${skippedWrongQuestions} 条错题记录均无法识别，未执行导入。`,
    };
  }

  const exportedAt =
    typeof parsed.exportedAt === 'string' && !Number.isNaN(new Date(parsed.exportedAt).getTime())
      ? parsed.exportedAt
      : null;

  const rawScoreBand = parsed.scoreBand;
  const parsedScoreBand: ScoreBand | null | undefined =
    rawScoreBand === undefined
      ? undefined
      : rawScoreBand === null
        ? null
        : isScoreBand(rawScoreBand)
          ? rawScoreBand
          : undefined;

  return {
    ok: true,
    data: {
      exportedAt,
      wrongQuestions,
      skippedWrongQuestions,
      screenedPassedIds,
      skippedPassedIds,
      demoRecordCount: wrongQuestions.filter(isDemoRecord).length,
      ...(parsedScoreBand !== undefined ? { scoreBand: parsedScoreBand } : {}),
    },
  };
}

/**
 * 合并导入策略：
 * - 错题按 record.id 去重，同 id 保留 updatedAt 较新的版本；
 * - 初筛已会取并集并保持顺序。
 */
export function mergeBackupData(
  currentRecords: readonly WrongQuestion[],
  currentPassedIds: readonly string[],
  incomingRecords: readonly WrongQuestion[],
  incomingPassedIds: readonly string[],
): MergeBackupResult {
  const byId = new Map<string, WrongQuestion>();
  const order: string[] = [];

  for (const record of currentRecords) {
    byId.set(record.id, record);
    order.push(record.id);
  }

  let addedRecords = 0;
  let updatedRecords = 0;
  for (const incoming of incomingRecords) {
    const existing = byId.get(incoming.id);
    if (!existing) {
      byId.set(incoming.id, incoming);
      order.push(incoming.id);
      addedRecords += 1;
      continue;
    }
    if (parseTimestamp(incoming.updatedAt) > parseTimestamp(existing.updatedAt)) {
      byId.set(incoming.id, incoming);
      updatedRecords += 1;
    }
  }

  const wrongQuestions = order
    .map((id) => byId.get(id))
    .filter((item): item is WrongQuestion => item !== undefined);

  const passedSet = new Set<string>(currentPassedIds);
  let addedPassedIds = 0;
  for (const id of incomingPassedIds) {
    if (!passedSet.has(id) && findQuestionById(id)) {
      passedSet.add(id);
      addedPassedIds += 1;
    }
  }

  return {
    wrongQuestions,
    screenedPassedIds: [...passedSet],
    addedRecords,
    updatedRecords,
    addedPassedIds,
  };
}
