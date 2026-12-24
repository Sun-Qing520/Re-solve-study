import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import type { QuestionTemplate } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import {
  VARIANT_TEMPLATE_IDS,
  applyVariant,
  buildGeneratorRegistry,
  generateVariant,
  isVariantTemplateId,
  supportedTemplateIds,
} from './index';
import { variantSignature } from './primitives';
import { T08_COMBOS } from './t08';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');

function template(id: string): QuestionTemplate {
  const found = findQuestionById(id);
  if (!found) {
    throw new Error(`种子题 ${id} 不存在`);
  }
  return found;
}

describe('generateVariant 入口', () => {
  it('全部 30 道题模型都接入变式引擎', () => {
    expect([...VARIANT_TEMPLATE_IDS]).toEqual([
      'T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10', 'T11', 'T12',
      'T13', 'T14', 'T15', 'T16', 'T17', 'T18', 'T19', 'T20', 'T21', 'T22', 'T23', 'T24',
      'T25', 'T26', 'T27', 'T28', 'T29', 'T30',
    ]);
    expect(supportedTemplateIds()).toEqual([...VARIANT_TEMPLATE_IDS]);
    expect(isVariantTemplateId('T24')).toBe(true);
    expect(isVariantTemplateId('T99')).toBe(false);
  });

  it('buildGeneratorRegistry 自动发现按数字序排列并校验导出名', () => {
    const stub = (seed: number, now: Date) => generateVariant('T01', seed, now);
    const registry = buildGeneratorRegistry({
      './t100.ts': { generateT100Variant: stub },
      './t02.ts': { generateT02Variant: stub },
      './t10.ts': { generateT10Variant: stub },
      './primitives.ts': { ignored: stub },
    });
    expect(registry.ids).toEqual(['T02', 'T10', 'T100']);
    expect(Object.keys(registry.generators)).toEqual(['T02', 'T10', 'T100']);

    expect(() =>
      buildGeneratorRegistry({
        './t31.ts': { wrongExport: stub },
      }),
    ).toThrow(/generateT31Variant/);
  });

  it('每个入口生成的快照都通过校验', () => {
    for (const templateId of VARIANT_TEMPLATE_IDS) {
      for (const seed of [0, 1, 7, 42, 999, 123456]) {
        const snapshot = generateVariant(templateId, seed, AT);
        expect(snapshot.templateId).toBe(templateId);
        expect(snapshot.seed).toBe(seed);
        expect(snapshot.generatedAt).toBe(AT.toISOString());
        expect(validateVariant(snapshot)).toEqual([]);
      }
    }
  });

  it('不存在的题目会被拒绝', () => {
    expect(() => generateVariant('T99', 1, AT)).toThrow(/不在变式题清单/);
  });

  it('非法种子被拒绝', () => {
    expect(() => generateVariant('T01', 1.5, AT)).toThrow(/种子/);
    expect(() => generateVariant('T01', -1, AT)).toThrow(/种子/);
    expect(() => generateVariant('T01', Number.NaN, AT)).toThrow(/种子/);
    expect(() => generateVariant('T01', Number.MAX_SAFE_INTEGER + 1, AT)).toThrow(/种子/);
  });

  it('生成器内部不使用 Math.random', () => {
    const original = Math.random;
    Math.random = () => {
      throw new Error('变式生成器不允许读取 Math.random');
    };
    try {
      for (const templateId of VARIANT_TEMPLATE_IDS) {
        expect(generateVariant(templateId, 2026, AT).templateId).toBe(templateId);
      }
    } finally {
      Math.random = original;
    }
  });

  it('生成器不修改题库原题', () => {
    const before = VARIANT_TEMPLATE_IDS.map((id) => structuredClone(template(id)));
    for (const templateId of VARIANT_TEMPLATE_IDS) {
      for (const seed of [3, 77, 4111]) {
        generateVariant(templateId, seed, AT);
      }
    }
    const after = VARIANT_TEMPLATE_IDS.map((id) => structuredClone(template(id)));
    expect(after).toEqual(before);
  });

  it('生成的快照是合法 JSON 且字段齐备', () => {
    const snapshot = generateVariant('T01', 5, AT);
    const parsed = JSON.parse(JSON.stringify(snapshot)) as VariantSnapshot;
    expect(parsed).toEqual(snapshot);
    expect(Object.keys(parsed).sort()).toEqual(
      [
        'correctOptionId',
        'generatedAt',
        'hints',
        'kind',
        'options',
        'params',
        'seed',
        'solutionSteps',
        'stem',
        'templateId',
        'typicalErrorNote',
        'typicalWrongOptionId',
      ].sort(),
    );
  });
});

describe('applyVariant 生成练习视图', () => {
  it('用快照内容替换题面，保留题模型身份与错因信息', () => {
    const base = template('T02');
    const snapshot = generateVariant('T02', 41, AT);
    const view = applyVariant(base, snapshot);

    expect(view.id).toBe('T02');
    expect(view.title).toBe(base.title);
    expect(view.knowledgePoint).toBe(base.knowledgePoint);
    expect(view.module).toBe(base.module);
    expect(view.errorTypes).toEqual(base.errorTypes);
    expect(view.variantConstraints).toEqual(base.variantConstraints);
    expect(view.stem).toBe(snapshot.stem);
    expect(view.options).toEqual(snapshot.options);
    expect(view.correctOptionId).toBe(snapshot.correctOptionId);
    expect(view.typicalWrongOptionId).toBe(snapshot.typicalWrongOptionId);
    expect(view.hints).toEqual(snapshot.hints);
    expect(view.solutionSteps).toEqual(snapshot.solutionSteps);
  });

  it('替换后原题对象本身不变', () => {
    const base = template('T08');
    const originalStem = base.stem;
    applyVariant(base, generateVariant('T08', 9, AT));
    expect(base.stem).toBe(originalStem);
    expect(findQuestionById('T08')?.stem).toBe(originalStem);
  });

  it('视图仍然通过题库级校验', () => {
    for (const templateId of VARIANT_TEMPLATE_IDS) {
      const view = applyVariant(template(templateId), generateVariant(templateId, 128, AT));
      expect(validateVariant(view)).toEqual([]);
    }
  });
});

describe('validateVariant 能抓出坏快照', () => {
  const snapshot = generateVariant('T01', 6, AT);

  it('重复选项文本会被发现', () => {
    const broken: VariantSnapshot = {
      ...snapshot,
      options: snapshot.options.map((option, index) =>
        index === 3 ? { ...option, text: snapshot.options[0]?.text ?? '' } : option,
      ),
    };
    expect(validateVariant(broken).length).toBeGreaterThan(0);
  });

  it('解析结论与正确选项不一致会被发现', () => {
    const broken: VariantSnapshot = {
      ...snapshot,
      solutionSteps: [...snapshot.solutionSteps.slice(0, -1), `所以选 不是答案。`],
    };
    expect(validateVariant(broken).join('')).toContain('结论句');
  });

  it('提示泄露答案会被发现', () => {
    const broken: VariantSnapshot = {
      ...snapshot,
      hints: [{ level: 1, kind: 'concept', text: '所以选 B。' }, snapshot.hints[1], snapshot.hints[2]],
    };
    expect(validateVariant(broken).join('')).toContain('暴露了答案');
  });

  it('非法的变式类型与题号会被发现', () => {
    const broken = { ...snapshot, templateId: 'T99', kind: 'magic' } as unknown as VariantSnapshot;
    const issues = validateVariant(broken);
    expect(issues.join('')).toContain('T99');
    expect(issues.join('')).toContain('变式类型');
  });
});

describe('generateVariant 历史签名去重', () => {
  it('不传 options 时与原有 2/3 参调用完全一致', () => {
    for (const templateId of VARIANT_TEMPLATE_IDS) {
      for (const seed of [0, 5, 42]) {
        expect(generateVariant(templateId, seed, AT, {})).toEqual(generateVariant(templateId, seed, AT));
        expect(generateVariant(templateId, seed, AT, { excludeSignatures: new Set() })).toEqual(
          generateVariant(templateId, seed, AT),
        );
      }
    }
  });

  it('命中排除签名时按确定性偏移换题，且结果可复现', () => {
    for (const templateId of VARIANT_TEMPLATE_IDS) {
      const first = generateVariant(templateId, 42, AT);
      const excluded = new Set([variantSignature(first)]);
      const second = generateVariant(templateId, 42, AT, { excludeSignatures: excluded });
      expect(variantSignature(second)).not.toBe(variantSignature(first));
      expect(generateVariant(templateId, 42, AT, { excludeSignatures: excluded })).toEqual(second);
      expect(validateVariant(second)).toEqual([]);
    }
  });

  it('连续多轮生成不会重复命中已做过的变式', () => {
    const rounds: Record<string, number> = {
      T01: 20, T02: 20, T03: 20, T04: 20, T05: 20, T06: 8, T07: 15, T08: 10,
      T09: 8, T10: 15, T11: 15, T12: 12, T13: 12, T14: 15, T15: 15, T16: 8, T17: 6, T18: 15,
      T19: 15, T20: 6, T21: 15, T22: 12, T23: 15, T24: 8,
      T25: 12, T26: 6, T27: 10, T28: 12, T29: 12, T30: 10,
    };
    for (const templateId of VARIANT_TEMPLATE_IDS) {
      const seen = new Set<string>();
      let recent: string | undefined;
      for (let round = 0; round < (rounds[templateId] ?? 10); round += 1) {
        const snapshot = generateVariant(templateId, 1000 + round * 7, AT, {
          excludeSignatures: seen,
          recentSignature: recent,
        });
        const signature = variantSignature(snapshot);
        expect(seen.has(signature)).toBe(false);
        seen.add(signature);
        recent = signature;
      }
    }
  });

  it('T08 组合池被历史全部覆盖时不抛错，且优先避开最近一次作答', () => {
    const pool = new Set<string>();
    for (let seed = 0; seed < 600; seed += 1) {
      pool.add(variantSignature(generateVariant('T08', seed * 31 + 7, AT)));
    }
    expect(pool.size).toBe(T08_COMBOS.length);

    const recentSnapshot = generateVariant('T08', 42, AT);
    const recent = variantSignature(recentSnapshot);
    const fallback = generateVariant('T08', 42, AT, {
      excludeSignatures: pool,
      recentSignature: recent,
    });
    expect(validateVariant(fallback)).toEqual([]);
    expect(variantSignature(fallback)).not.toBe(recent);
    // 池子做完也绝不抛错：不给 recent 时照样返回可用快照。
    expect(validateVariant(generateVariant('T08', 42, AT, { excludeSignatures: pool }))).toEqual([]);
  });

  it('去重路径同样不读取 Math.random、不改写原题', () => {
    const original = Math.random;
    Math.random = () => {
      throw new Error('变式生成器不允许读取 Math.random');
    };
    const before = structuredClone(template('T08'));
    try {
      const first = generateVariant('T08', 9, AT);
      const second = generateVariant('T08', 9, AT, {
        excludeSignatures: new Set([variantSignature(first)]),
      });
      expect(second.templateId).toBe('T08');
    } finally {
      Math.random = original;
    }
    expect(structuredClone(template('T08'))).toEqual(before);
  });
});
