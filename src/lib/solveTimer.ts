/**
 * 轻量单题用时参考工具：
 * 采用正向计时而非倒计时，减少刷题焦虑，仅在提交后给出高考物理单选的节奏参考。
 */

/** 规范化秒数为非负整数（上限 3600 秒，避免挂机产生异常大值）。 */
export function normalizeDurationSec(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return 0;
  }
  return Math.min(Math.floor(seconds), 3600);
}

/** 顶部极简栏使用的紧凑时钟格式，例如 00:24、02:15。 */
export function formatClockDuration(seconds: number): string {
  const safe = normalizeDurationSec(seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** 结果与历史记录使用的可读中文时长，例如 28 秒、1 分 24 秒。 */
export function formatReadableDuration(seconds: number): string {
  const safe = normalizeDurationSec(seconds);
  if (safe < 60) {
    return `${safe} 秒`;
  }
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return secs === 0 ? `${mins} 分` : `${mins} 分 ${secs} 秒`;
}

/** 高考物理单选节奏参考文案（仅作参考，不作评判）。 */
export function durationPaceNote(seconds: number): string {
  const safe = normalizeDurationSec(seconds);
  if (safe <= 90) {
    return '节奏稳健（高考单选建议 1.5–2 分钟内）';
  }
  if (safe <= 150) {
    return '用时适中';
  }
  return '用时偏长，可留意卡壳环节';
}
