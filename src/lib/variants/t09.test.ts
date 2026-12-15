import { describe, expect, it } from 'vitest';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { T09_COMBOS, generateT09Variant, judgeT09 } from './t09';
import type { T09Op, T09Supply } from './t09';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 47 + 37);

type Trend = '增大' | '减小' | '不变';

interface T09Params {
  readonly supply: T09Supply;
  readonly op: T09Op;
  readonly C: Trend;
  readonly U: Trend;
  readonly Q: Trend;
  readonly E: Trend;
}

function params(snapshot: VariantSnapshot): T09Params {
  return snapshot.params as unknown as T09Params;
}

function parseTrends(text: string): [Trend, Trend, Trend, Trend] {
  const matched = text.match(/^电容(增大|减小|不变)，电压(增大|减小|不变)，电荷量(增大|减小|不变)，板间场强(增大|减小|不变)$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return [matched[1] as Trend, matched[2] as Trend, matched[3] as Trend, matched[4] as Trend];
}

function optionTrends(snapshot: VariantSnapshot, id: string): [Trend, Trend, Trend, Trend] {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return parseTrends(found.text);
}

/** 测试侧独立推导：按供电条件与操作直接写出四个量的趋势。 */
function expected(supply: T09Supply, op: T09Op): [Trend, Trend, Trend, Trend] {
  const cByOp: Record<T09Op, Trend> = {
    d_up: '减小',
    d_down: '增大',
    S_up: '增大',
    S_down: '减小',
    dielectric: '增大',
  };
  const C = cByOp[op];
  const opposite: Trend = C === '增大' ? '减小' : '增大';
  if (supply === 'connected') {
    const E: Trend = op === 'd_up' ? '减小' : op === 'd_down' ? '增大' : '不变';
    return [C, '不变', C, E];
  }
  const E: Trend = op === 'd_up' || op === 'd_down' ? '不变' : op === 'S_down' ? '增大' : '减小';
  return [C, opposite, '不变', E];
}

describe('T09 电容器条件组合变式', () => {
  const variants = SEEDS.map((seed) => generateT09Variant(seed, AT));

  it('候选组合恰好是两种供电状态 × 五种操作', () => {
    expect(T09_COMBOS).toHaveLength(10);
    const keys = T09_COMBOS.map((combo) => `${combo.supply}-${combo.op}`);
    expect(new Set(keys).size).toBe(10);
  });

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT09Variant(seed, AT)).toEqual(generateT09Variant(seed, AT));
    }
  });

  it('全部 10 种组合都被覆盖', () => {
    const many = Array.from({ length: 600 }, (_, index) => generateT09Variant(index * 53 + 41, AT));
    const seen = new Set(many.map((snapshot) => {
      const { supply, op } = params(snapshot);
      return `${supply}-${op}`;
    }));
    expect(seen.size).toBe(10);
  });

  it('正确选项与独立物理推导完全一致', () => {
    for (const snapshot of variants) {
      const { supply, op, C, U, Q, E } = params(snapshot);
      const want = expected(supply, op);
      expect([C, U, Q, E]).toEqual(want);
      expect(optionTrends(snapshot, snapshot.correctOptionId)).toEqual(want);
      expect(judgeT09(supply, op)).toEqual({ C, U, Q, E });
    }
  });

  it('连接时 U 不变、改 S/εr 时 E 不变；断开时 Q 不变、改 d 时 E 不变', () => {
    for (const snapshot of variants) {
      const { supply, op, U, Q, E } = params(snapshot);
      if (supply === 'connected') {
        expect(U).toBe('不变');
        if (op === 'S_up' || op === 'S_down' || op === 'dielectric') {
          expect(E).toBe('不变');
        }
      } else {
        expect(Q).toBe('不变');
        if (op === 'd_up' || op === 'd_down') {
          expect(E).toBe('不变');
        }
      }
    }
  });

  it('典型误选恰好是另一种供电条件的结论', () => {
    for (const snapshot of variants) {
      const { supply, op } = params(snapshot);
      const other: T09Supply = supply === 'connected' ? 'disconnected' : 'connected';
      expect(optionTrends(snapshot, snapshot.typicalWrongOptionId)).toEqual(expected(other, op));
    }
  });

  it('四个选项编号齐全、表述互斥且只有正确项符合物理', () => {
    for (const snapshot of variants) {
      const { supply, op } = params(snapshot);
      const want = expected(supply, op).join(',');
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      const matching = snapshot.options.filter((option) => parseTrends(option.text).join(',') === want);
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

  it('题干与解析随供电状态和操作同步措辞，并以正确选项收尾', () => {
    for (const snapshot of variants) {
      const { supply, op, C, E } = params(snapshot);
      expect(snapshot.stem).toContain(supply === 'connected' ? '始终与电源保持连接' : '充电后与电源断开');
      const opWords: Record<T09Op, string> = {
        d_up: '增大两极板间距离',
        d_down: '减小两极板间距离',
        S_up: '增大两极板正对面积',
        S_down: '减小两极板正对面积',
        dielectric: '插入电介质',
      };
      expect(snapshot.stem).toContain(opWords[op]);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(`电容 $C$ ${C}`);
      expect(joined).toContain(`场强 $E$ ${E}`);
    }
  });

  it('不同 seed 会切换组合与选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(4);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});