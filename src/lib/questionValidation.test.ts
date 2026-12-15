import { describe, expect, it } from 'vitest';
import { mechanicsQuestions } from '../data/questions/mechanics';
import type { QuestionTemplate } from '../types/question';
import { validateBank, validateQuestion } from './questionValidation';

const base = mechanicsQuestions[0] as QuestionTemplate;

function messagesOf(question: QuestionTemplate): string {
  return validateQuestion(question).join(' | ');
}

describe('validateQuestion 能挡住坏数据', () => {
  it('典型误选等于正确答案时报错', () => {
    expect(messagesOf({ ...base, typicalWrongOptionId: base.correctOptionId })).toContain(
      '典型误选不能与正确答案相同',
    );
  });

  it('选项内容重复时报错', () => {
    const duplicated: QuestionTemplate = {
      ...base,
      options: base.options.map((option, index) =>
        index === 1 ? { ...option, text: base.options[0].text } : option,
      ),
    };
    expect(messagesOf(duplicated)).toContain('选项内容重复');
  });

  it('提示少于三级时报错', () => {
    const shortHints = { ...base, hints: base.hints.slice(0, 2) } as unknown as QuestionTemplate;
    expect(messagesOf(shortHints)).toContain('提示应为 3 级，实际 2 级');
  });

  it('第三级提示直接报出选项时被拒绝', () => {
    const leaking: QuestionTemplate = {
      ...base,
      hints: [base.hints[0], base.hints[1], { level: 3, kind: 'formula', text: '所以选 B。' }],
    };
    expect(messagesOf(leaking)).toContain('直接暴露了答案或选项');
  });

  it('解析结论与正确答案不一致时报错', () => {
    expect(messagesOf({ ...base, correctOptionId: 'C' })).toContain('所以选 C');
  });

  it('未知错因类型与非法公式都会被记录', () => {
    const broken: QuestionTemplate = {
      ...base,
      errorTypes: ['gravity_loss' as never],
      stem: '题干里有一个未闭合的 $x=1',
    };
    const messages = messagesOf(broken);
    expect(messages).toContain('未知错因类型：gravity_loss');
    expect(messages).toContain('公式定界符 $ 未闭合');
  });
});

describe('validateBank 的整库规则', () => {
  it('缺少原始种子题时报错', () => {
    const issues = validateBank(mechanicsQuestions);
    expect(issues.some((issue) => issue.message.startsWith('缺少原始种子题'))).toBe(true);
  });

  it('题号不连续时报错', () => {
    const issues = validateBank([base, mechanicsQuestions[2] as QuestionTemplate]);
    expect(issues.some((issue) => issue.message.startsWith('题号必须从 T01 起递增连续'))).toBe(true);
  });

  it('题号重复时报错', () => {
    const issues = validateBank([base, base]);
    expect(issues.some((issue) => issue.message === '题号重复：T01')).toBe(true);
  });
});
