import { describe, expect, it } from 'vitest';
import {
  durationPaceNote,
  formatClockDuration,
  formatReadableDuration,
  normalizeDurationSec,
} from './solveTimer';

describe('solveTimer 单题用时工具', () => {
  it('规范化非法、负数与超长时长', () => {
    expect(normalizeDurationSec(-5)).toBe(0);
    expect(normalizeDurationSec(Number.NaN)).toBe(0);
    expect(normalizeDurationSec(42.9)).toBe(42);
    expect(normalizeDurationSec(9999)).toBe(3600);
  });

  it('格式化紧凑时钟与可读中文时长', () => {
    expect(formatClockDuration(0)).toBe('00:00');
    expect(formatClockDuration(9)).toBe('00:09');
    expect(formatClockDuration(125)).toBe('02:05');

    expect(formatReadableDuration(28)).toBe('28 秒');
    expect(formatReadableDuration(60)).toBe('1 分');
    expect(formatReadableDuration(84)).toBe('1 分 24 秒');
  });

  it('按用时区间给出温和节奏参考', () => {
    expect(durationPaceNote(45)).toContain('节奏稳健');
    expect(durationPaceNote(120)).toContain('用时适中');
    expect(durationPaceNote(200)).toContain('用时偏长');
  });
});
