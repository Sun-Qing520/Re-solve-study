import { describe, expect, it } from 'vitest';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { T17_COMBOS, generateT17Variant, judgeT17 } from './t17';
import type { T17Ask, T17Dir, T17Type } from './t17';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 97 + 79);

type Trend = '增大' | '减小' | '不变';

interface T17Params {
  readonly type: T17Type;
  readonly dir: T17Dir;
  readonly ask: T17Ask;
  readonly U2: Trend;
  readonly I: Trend;
  readonly P: Trend;
}

function params(snapshot: VariantSnapshot): T17Params {
  return snapshot.params as unknown as T17Params;
}

interface Parsed {
  readonly U2: Trend;
  readonly iLabel: string;
  readonly I: Trend;
  readonly pLabel: string;
  readonly P: Trend;
}

function parseOption(text: string): Parsed {
  const matched = text.match(/^\$U_2\$(增大|减小|不变)，\$I_(\d)\$(增大|减小|不变)，\$P_(\d)\$(增大|减小|不变)$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return {
    U2: matched[1] as Trend,
    iLabel: matched[2] ?? '',
    I: matched[3] as Trend,
    pLabel: matched[4] ?? '',
    P: matched[5] as Trend,
  };
}

function optionParsed(snapshot: VariantSnapshot, id: string): Parsed {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return parseOption(found.text);
}

function opposite(t: Trend): Trend {
  return t === '增大' ? '减小' : t === '减小' ? '增大' : '不变';
}

/** 测试侧独立推导被问三个量的趋势。 */
function expected(type: T17Type, dir: T17Dir): [Trend, Trend, Trend] {
  if (type === 'load') {
    const fall: Trend = dir === 'up' ? '减小' : '增大';
    return ['不变', fall, fall];
  }
  const rise: Trend = dir === 'up' ? '增大' : '减小';
  return [rise, rise, rise];
}

describe('T17 理想变压器条件组合变式', () => {
  const variants = SEEDS.map((seed) => generateT17Variant(seed, AT));

  it('候选组合共 8 种（负载类两种问法），剔除原题后 7 种可达', () => {
    expect(T17_COMBOS).toHaveLength(8);
    const keys = T17_COMBOS.map((c) => `${c.type}-${c.dir}-${c.ask}`);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain('load-up-secondary');
  });

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT17Variant(seed, AT)).toEqual(generateT17Variant(seed, AT));
    }
  });

  it('全部 7 种可达组合都被覆盖，原题组合不出现', () => {
    const many = Array.from({ length: 800 }, (_, index) => generateT17Variant(index * 101 + 83, AT));
    const seen = new Set(many.map((snapshot) => {
      const { type, dir, ask } = params(snapshot);
      return `${type}-${dir}-${ask}`;
    }));
    expect(seen.size).toBe(7);
    expect(seen.has('load-up-secondary')).toBe(false);
  });

  it('正确选项与独立物理推导一致，问法标签随 ask 切换', () => {
    for (const snapshot of variants) {
      const { type, dir, ask, U2, I, P } = params(snapshot);
      const want = expected(type, dir);
      expect([U2, I, P]).toEqual(want);
      expect(judgeT17({ type, dir, ask })).toEqual({ U2, I, P });
      const correct = optionParsed(snapshot, snapshot.correctOptionId);
      expect([correct.U2, correct.I, correct.P]).toEqual(want);
      expect(correct.iLabel).toBe(ask === 'secondary' ? '2' : '1');
      expect(correct.pLabel).toBe(ask === 'secondary' ? '1' : '2');
    }
  });

  it('负载类 U2 不变，输入/匝数类三量同向', () => {
    for (const snapshot of variants) {
      const { type, U2, I, P } = params(snapshot);
      if (type === 'load') {
        expect(U2).toBe('不变');
        expect(I).toBe(P);
      } else {
        expect(U2).toBe(I);
        expect(I).toBe(P);
        expect(U2).not.toBe('不变');
      }
    }
  });

  it('典型误选混淆电压/功率决定关系，四个选项互斥且唯一正确', () => {
    for (const snapshot of variants) {
      const { type, dir, ask } = params(snapshot);
      const [u2, i, p] = expected(type, dir);
      const typical = optionParsed(snapshot, snapshot.typicalWrongOptionId);
      if (type === 'load') {
        expect([typical.U2, typical.I, typical.P]).toEqual([opposite(i), i, opposite(i)]);
      } else {
        expect([typical.U2, typical.I, typical.P]).toEqual([u2, i, '不变']);
      }
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      const want = [u2, i, p].join(',');
      const matching = snapshot.options.filter((option) => {
        const parsed = parseOption(option.text);
        return [parsed.U2, parsed.I, parsed.P].join(',') === want;
      });
      expect(matching).toHaveLength(1);
      expect(matching[0]?.id).toBe(snapshot.correctOptionId);
      for (const option of snapshot.options) {
        const parsed = parseOption(option.text);
        expect(parsed.iLabel).toBe(ask === 'secondary' ? '2' : '1');
        expect(parsed.pLabel).toBe(ask === 'secondary' ? '1' : '2');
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

  it('题干随场景与方向同步措辞，解析以正确选项收尾', () => {
    for (const snapshot of variants) {
      const { type, dir } = params(snapshot);
      const dirWord = dir === 'up' ? '增大' : '减小';
      if (type === 'load') {
        expect(snapshot.stem).toContain('负载电阻');
      } else if (type === 'input') {
        expect(snapshot.stem).toContain('原线圈输入电压');
      } else {
        expect(snapshot.stem).toContain('副线圈匝数');
      }
      expect(snapshot.stem).toContain(dirWord);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
    }
  });

  it('不同 seed 会切换组合与选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(4);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});