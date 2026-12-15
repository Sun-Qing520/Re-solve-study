import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT12Variant } from './t12';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 67 + 53);

interface T12Params {
  readonly qAbs: number;
  readonly wAbs: number;
  readonly heat: '吸热' | '放热';
  readonly work: '气体对外界做功' | '外界对气体做功';
  readonly qIn: number;
  readonly wOut: number;
  readonly dU: number;
  readonly trend: '增加' | '减少';
  readonly mag: number;
  readonly dUWrong: number;
  readonly trendW: '增加' | '减少';
  readonly magW: number;
}

function params(snapshot: VariantSnapshot): T12Params {
  return snapshot.params as unknown as T12Params;
}

function parseChange(text: string): [string, number] {
  const matched = text.match(/^(增加|减少) \$([\d.]+)\\,\\mathrm\{J\}\$$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return [matched[1] ?? '', Number(matched[2])];
}

function optionChange(snapshot: VariantSnapshot, id: string): [string, number] {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return parseChange(found.text);
}

describe('T12 热力学第一定律变式生成', () => {
  const variants = SEEDS.map((seed) => generateT12Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT12Variant(seed, AT)).toEqual(generateT12Variant(seed, AT));
    }
  });

  it('热量与功数值不等，ΔU 不为零，符号约定与原题一致', () => {
    for (const snapshot of variants) {
      const { qAbs, wAbs, heat, work, qIn, wOut, dU } = params(snapshot);
      expect(qAbs).toBeGreaterThan(0);
      expect(wAbs).toBeGreaterThan(0);
      expect(qAbs).not.toBe(wAbs);
      expect(qIn).toBe(heat === '吸热' ? qAbs : -qAbs);
      expect(wOut).toBe(work === '气体对外界做功' ? wAbs : -wAbs);
      expect(dU).toBe(qIn - wOut);
      expect(dU).not.toBe(0);
    }
  });

  it('正确选项用 ΔU=Q−W 独立复核，正写增加、负写减少', () => {
    for (const snapshot of variants) {
      const { qIn, wOut, dU, trend, mag } = params(snapshot);
      const expected = qIn - wOut;
      expect(dU).toBe(expected);
      expect(trend).toBe(expected > 0 ? '增加' : '减少');
      expect(mag).toBe(Math.abs(expected));
      expect(optionChange(snapshot, snapshot.correctOptionId)).toEqual([trend, mag]);
    }
  });

  it('典型误选是做功符号用反的 ΔU=Q+W，干扰项为方向反转', () => {
    for (const snapshot of variants) {
      const { qIn, wOut, trend, mag, dUWrong, trendW, magW } = params(snapshot);
      // 独立复核：误用 ΔU=Q+W 的真实方向与绝对值。
      const expectedWrong = qIn + wOut;
      expect(dUWrong).toBe(expectedWrong);
      expect(dUWrong).not.toBe(0);
      expect(trendW).toBe(expectedWrong > 0 ? '增加' : '减少');
      expect(magW).toBe(Math.abs(expectedWrong));
      expect(magW).not.toBe(mag);
      expect(optionChange(snapshot, snapshot.typicalWrongOptionId)).toEqual([trendW, magW]);
      const flipped = trend === '增加' ? '减少' : '增加';
      const flippedW = trendW === '增加' ? '减少' : '增加';
      const changes = snapshot.options.map((option) => parseChange(option.text));
      expect(changes).toContainEqual([flipped, mag]);
      expect(changes).toContainEqual([flippedW, magW]);
      expect(snapshot.typicalErrorNote).toContain('做功的符号用反');
    }
  });

  it('题干、提示与解析和吸放热及做功方向完全匹配', () => {
    for (const snapshot of variants) {
      const { heat, work, qIn, wOut, trend, mag } = params(snapshot);
      expect(snapshot.stem).toContain(heat === '吸热' ? '从外界吸收' : '向外界放出');
      expect(snapshot.stem).toContain(work);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(`$Q=${qIn}\\,\\mathrm{J}$`);
      expect(joined).toContain(`$W=${wOut}\\,\\mathrm{J}$`);
      expect(joined).toContain(`内能${trend}`);
      expect(joined).toContain(String(mag));
      const processHint = snapshot.hints[1]?.text ?? '';
      expect(processHint).toContain(heat === '吸热' ? '吸热使内能倾向于增加' : '放热使内能倾向于减少');
      expect(processHint).toContain(work === '气体对外界做功' ? '对外做功使内能倾向于减少' : '外界对气体做功使内能倾向于增加');
    }
  });

  it('四个选项编号齐全、内容互不重复且只有正确项符合 ΔU', () => {
    for (const snapshot of variants) {
      const { dU } = params(snapshot);
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      const matching = snapshot.options.filter((option) => {
        const [trend, value] = parseChange(option.text);
        return (trend === '增加' ? value : -value) === dU;
      });
      expect(matching).toHaveLength(1);
      expect(matching[0]?.id).toBe(snapshot.correctOptionId);
    }
  });

  it('三级提示按考点、过程、公式排列且不泄露答案', () => {
    for (const snapshot of variants) {
      expect(snapshot.hints.map((hint) => hint.kind)).toEqual(['concept', 'process', 'formula']);
      expect(snapshot.hints.map((hint) => hint.level)).toEqual([1, 2, 3]);
      for (const hint of snapshot.hints) {
        expect(hint.text).not.toMatch(/所以选|正确答案|故选/);
      }
    }
  });

  it('题干与原题不同，100 个 seed 覆盖四种符号组合', () => {
    const original = findQuestionById('T12');
    expect(original).toBeDefined();
    for (const snapshot of variants) {
      expect(snapshot.stem).not.toBe(original?.stem);
    }
    const combos = new Set(variants.map((snapshot) => {
      const { heat, work } = params(snapshot);
      return `${heat}-${work}`;
    }));
    expect(combos.size).toBe(4);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});