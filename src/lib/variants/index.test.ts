import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import type { QuestionTemplate } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import {
  VARIANT_TEMPLATE_IDS,
  applyVariant,
  generateVariant,
  isVariantTemplateId,
  supportedTemplateIds,
} from './index';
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
  it('只为 T01、T02、T08 生成变式', () => {
    expect([...VARIANT_TEMPLATE_IDS]).toEqual(['T01', 'T02', 'T08']);
    expect(supportedTemplateIds()).toEqual(['T01', 'T02', 'T08']);
    expect(isVariantTemplateId('T01')).toBe(true);
    expect(isVariantTemplateId('T03')).toBe(false);
  });

  it('三个入口生成的快照都通过校验', () => {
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

  it('未接入变式的题目与不存在的题目都会被拒绝', () => {
    expect(() => generateVariant('T03', 1, AT)).toThrow(/尚未接入变式/);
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
