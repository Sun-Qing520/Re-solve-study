import { describe, expect, it } from 'vitest';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { T20_PROCESSES, generateT20Variant, judgeT20 } from './t20';
import type { T20Process } from './t20';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 109 + 101);

type Trend = '增大' | '减小' | '不变';

interface T20Params {
  readonly process: T20Process;
  readonly Ek: Trend;
  readonly n: Trend;
  readonly p: Trend;
}

function params(snapshot: VariantSnapshot): T20Params {
  return snapshot.params as unknown as T20Params;
}

function parseTrends(text: string): [Trend, Trend, Trend] {
  const matched = text.match(/^分子平均动能(增大|减小|不变)，分子数密度(增大|减小|不变)，压强(增大|减小|不变)$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return [matched[1] as Trend, matched[2] as Trend, matched[3] as Trend];
}

function optionTrends(snapshot: VariantSnapshot, id: string): [Trend, Trend, Trend] {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return parseTrends(found.text);
}

/** 测试侧独立推导：平均动能随 T、数密度随 1/V、压强由 pV/T=C。 */
function expected(process: T20Process): [Trend, Trend, Trend] {
  switch (process) {
    case 'isoT_compress':
      return ['不变', '增大', '增大'];
    case 'isoT_expand':
      return ['不变', '减小', '减小'];
    case 'isoP_expand':
    case 'isoP_heat':
      return ['增大', '减小', '不变'];
    case 'isoP_compress':
      return ['减小', '增大', '不变'];
    case 'isoV_heat':
      return ['增大', '不变', '增大'];
    case 'isoV_cool':
      return ['减小', '不变', '减小'];
  }
}

describe('T20 理想气体微观解释条件组合变式', () => {
  const variants = SEEDS.map((seed) => generateT20Variant(seed, AT));

  it('候选过程共 7 种，剔除原题等温压缩后 6 种可达', () => {
    expect(T20_PROCESSES).toHaveLength(7);
    expect(new Set(T20_PROCESSES).size).toBe(7);
    expect(T20_PROCESSES).toContain('isoT_compress');
  });

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT20Variant(seed, AT)).toEqual(generateT20Variant(seed, AT));
    }
  });

  it('全部 6 种可达过程都被覆盖，原题等温压缩不出现', () => {
    const many = Array.from({ length: 800 }, (_, index) => generateT20Variant(index * 113 + 103, AT));
    const seen = new Set(many.map((snapshot) => params(snapshot).process));
    expect(seen.size).toBe(6);
    expect(seen.has('isoT_compress')).toBe(false);
  });

  it('正确选项与独立物理推导一致', () => {
    for (const snapshot of variants) {
      const { process, Ek, n, p } = params(snapshot);
      const want = expected(process);
      expect([Ek, n, p]).toEqual(want);
      expect(optionTrends(snapshot, snapshot.correctOptionId)).toEqual(want);
      expect(judgeT20(process)).toEqual({ Ek, n, p });
    }
  });

  it('等温过程平均动能不变，等容过程数密度不变，等压过程压强不变', () => {
    for (const snapshot of variants) {
      const { process, Ek, n, p } = params(snapshot);
      if (process === 'isoT_compress' || process === 'isoT_expand') {
        expect(Ek).toBe('不变');
      }
      if (process === 'isoV_heat' || process === 'isoV_cool') {
        expect(n).toBe('不变');
      }
      if (process === 'isoP_expand' || process === 'isoP_compress' || process === 'isoP_heat') {
        expect(p).toBe('不变');
      }
    }
  });

  it('四个选项编号齐全、表述互斥且只有正确项符合物理', () => {
    for (const snapshot of variants) {
      const want = expected(params(snapshot).process).join(',');
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      const matching = snapshot.options.filter((option) => parseTrends(option.text).join(',') === want);
      expect(matching).toHaveLength(1);
      expect(matching[0]?.id).toBe(snapshot.correctOptionId);
    }
  });

  it('典型误选混淆温度与体积对平均动能的影响', () => {
    for (const snapshot of variants) {
      const { process } = params(snapshot);
      const correct = expected(process);
      const typical = optionTrends(snapshot, snapshot.typicalWrongOptionId);
      expect(typical).not.toEqual(correct);
      // 典型误选的平均动能判断与正确值不同，数密度/压强保持正确。
      expect(typical[0]).not.toBe(correct[0]);
      expect(typical[1]).toBe(correct[1]);
      expect(typical[2]).toBe(correct[2]);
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

  it('题干随过程同步措辞，解析以正确选项收尾', () => {
    for (const snapshot of variants) {
      const { process, Ek, p } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(`分子平均动能${Ek}`);
      expect(joined).toContain(`压强${p}`);
      expect(snapshot.stem).toContain('一定质量的理想气体');
      expect(snapshot.stem).toContain(process === 'isoP_heat' ? '等压升温' : '等');
    }
  });

  it('不同 seed 会切换过程与选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(4);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});