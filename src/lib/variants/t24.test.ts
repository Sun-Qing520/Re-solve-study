import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT24Variant } from './t24';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 149 + 139);

interface T24Params {
  readonly mode: 'group' | 'single';
  readonly n: number;
  readonly count?: number;
  readonly typicalCount?: number;
  readonly distractorCount?: number;
  readonly maxCount?: number;
  readonly minCount?: number;
  readonly typicalMax?: number;
  readonly overcountMax?: number;
  readonly distractorMax?: number;
}

function params(snapshot: VariantSnapshot): T24Params {
  return snapshot.params as unknown as T24Params;
}

function combinations(n: number): number {
  return (n * (n - 1)) / 2;
}

function parseGroup(text: string): { count: number; maxFrom: number; maxTo: number; minFrom: number; minTo: number } {
  const matched = text.match(/^\$(\d+)\$ 种，最大 \$(\d+)\\to(\d+)\$，最小 \$(\d+)\\to(\d+)\$$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return {
    count: Number(matched[1]),
    maxFrom: Number(matched[2]),
    maxTo: Number(matched[3]),
    minFrom: Number(matched[4]),
    minTo: Number(matched[5]),
  };
}

function parseSingle(text: string): { max: number; min: number } {
  const matched = text.match(/^最多 \$(\d+)\$ 种，最少 \$(\d+)\$ 种$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return { max: Number(matched[1]), min: Number(matched[2]) };
}

function optionText(snapshot: VariantSnapshot, id: string): string {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return found.text;
}

describe('T24 氢原子跃迁变式生成', () => {
  const variants = SEEDS.map((seed) => generateT24Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT24Variant(seed, AT)).toEqual(generateT24Variant(seed, AT));
    }
  });

  it('一群模式种数为 C(n,2)，最大 n→1、最小 n→(n−1)，n 避开 2 与原题 4', () => {
    const groups = variants.filter((snapshot) => params(snapshot).mode === 'group');
    expect(groups.length).toBeGreaterThan(0);
    for (const snapshot of groups) {
      const { n, count, typicalCount, distractorCount } = params(snapshot);
      expect([3, 5, 6, 7, 8]).toContain(n);
      expect(count).toBe(combinations(n));
      expect(typicalCount).toBe(n - 1);
      expect(distractorCount).toBe(n * (n - 1));
      const correct = parseGroup(optionText(snapshot, snapshot.correctOptionId));
      expect(correct).toEqual({ count: combinations(n), maxFrom: n, maxTo: 1, minFrom: n, minTo: n - 1 });
      const typical = parseGroup(optionText(snapshot, snapshot.typicalWrongOptionId));
      expect(typical.count).toBe(n - 1);
      // n=3 时 C(3,2)=3，干扰项用 n(n-1)=6 而非 n，避免撞车。
      if (n === 3) {
        expect(distractorCount).not.toBe(n);
      }
    }
  });

  it('单个模式最多 n−1 种、最少 1 种，典型误选套用一群结论 C(n,2)', () => {
    const singles = variants.filter((snapshot) => params(snapshot).mode === 'single');
    expect(singles.length).toBeGreaterThan(0);
    for (const snapshot of singles) {
      const { n, maxCount, minCount, typicalMax, overcountMax, distractorMax } = params(snapshot);
      expect([3, 4, 5, 6, 7, 8]).toContain(n);
      expect(maxCount).toBe(n - 1);
      expect(minCount).toBe(1);
      expect(typicalMax).toBe(combinations(n));
      expect(overcountMax).toBe(n === 3 ? n + 1 : n);
      expect(distractorMax).toBe(n * (n - 1));
      expect(parseSingle(optionText(snapshot, snapshot.correctOptionId))).toEqual({ max: n - 1, min: 1 });
      expect(parseSingle(optionText(snapshot, snapshot.typicalWrongOptionId))).toEqual({ max: combinations(n), min: 1 });
      // 四个选项最少都是 1 种，最多种数互不重复，且不再出现「最少大于最多」。
      const parsed = snapshot.options.map((option) => parseSingle(option.text));
      for (const item of parsed) {
        expect(item.min).toBe(1);
        expect(item.max).toBeGreaterThanOrEqual(item.min);
      }
      expect(new Set(parsed.map((item) => item.max)).size).toBe(4);
      expect(parsed.map((item) => item.max)).toEqual(expect.arrayContaining([n - 1, combinations(n), overcountMax, n * (n - 1)]));
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((option) => option.text)).size).toBe(4);
      const parse = params(snapshot).mode === 'group' ? parseGroup : parseSingle;
      for (const option of snapshot.options) {
        expect(() => parse(option.text)).not.toThrow();
      }
    }
  });

  it('三级提示按考点、过程、公式排列且不泄露答案', () => {
    for (const snapshot of variants) {
      expect(snapshot.hints.map((hint) => hint.kind)).toEqual(['concept', 'process', 'formula']);
      for (const hint of snapshot.hints) {
        expect(hint.text).not.toMatch(/所以选|正确答案|故选/);
      }
    }
  });

  it('题干随模式同步措辞，解析以正确选项收尾且与原题不同', () => {
    const original = findQuestionById('T24');
    for (const snapshot of variants) {
      const { mode } = params(snapshot);
      expect(snapshot.stem).toContain(mode === 'group' ? '大量氢原子' : '单个氢原子');
      expect(snapshot.stem).not.toBe(original?.stem);
      expect(snapshot.solutionSteps.join('\n')).toContain('所以选 ' + snapshot.correctOptionId);
    }
  });

  it('两种模式合计 11 种可达变式，正确选项位置不固定', () => {
    const many = Array.from({ length: 1000 }, (_, index) => generateT24Variant(index * 151 + 149, AT));
    const seen = new Set(many.map((snapshot) => {
      const { mode, n } = params(snapshot);
      return `${mode}-${n}`;
    }));
    expect(seen.size).toBe(11);
    expect(seen.has('group-4')).toBe(false);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});