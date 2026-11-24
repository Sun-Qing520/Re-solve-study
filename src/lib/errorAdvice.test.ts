import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../data/questions';
import type { OptionId, QuestionTemplate } from '../types/question';
import { DIAGNOSIS_RULES, suggestDiagnosis } from './errorAdvice';

function question(id: string): QuestionTemplate {
  const found = findQuestionById(id);
  if (!found) throw new Error(`种子题 ${id} 不存在`);
  return found;
}

describe('suggestDiagnosis 内置规则', () => {
  it('至少覆盖三条基于典型误选的规则', () => {
    expect(DIAGNOSIS_RULES.length).toBeGreaterThanOrEqual(3);
  });

  it('T02 误选 A 建议检查是否忽略汽车已经停止', () => {
    const advice = suggestDiagnosis(question('T02'), 'A');
    expect(advice.suggestion).toContain('汽车已经停止');
    expect(advice.errorType).toBe('process_omission');
    expect(advice.isFromRule).toBe(true);
  });

  it('T03 误选 A 建议检查是否直接把支持力写成 mg', () => {
    const advice = suggestDiagnosis(question('T03'), 'A');
    expect(advice.suggestion).toContain('支持力');
    expect(advice.suggestion).toContain('mg');
    expect(advice.errorType).toBe('force_analysis');
    expect(advice.isFromRule).toBe(true);
  });

  it('T08 误选 C 建议检查是否把正电荷结论套用于负电荷', () => {
    const advice = suggestDiagnosis(question('T08'), 'C');
    expect(advice.suggestion).toContain('正电荷');
    expect(advice.suggestion).toContain('负电荷');
    expect(advice.isFromRule).toBe(true);
  });
});

describe('suggestDiagnosis 回退到题库既有说明', () => {
  it('其余题目直接复用 typicalErrorNote，不编造新结论', () => {
    const t05 = question('T05');
    const advice = suggestDiagnosis(t05, t05.typicalWrongOptionId);
    expect(advice.suggestion).toBe(t05.typicalErrorNote);
    expect(advice.isFromRule).toBe(false);
    expect(t05.errorTypes).toContain(advice.errorType);
  });

  it('全题库都能给出建议且错因合法', () => {
    const ids = ['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10', 'T11', 'T12'];
    for (const id of ids) {
      const q = question(id);
      const advice = suggestDiagnosis(q, q.typicalWrongOptionId);
      expect(advice.errorType).toBeTruthy();
      expect(advice.suggestion.length).toBeGreaterThan(0);
    }
  });

  it('学生选的是非典型误选项时说明差异', () => {
    const t02 = question('T02');
    const advice = suggestDiagnosis(t02, 'D' as OptionId);
    expect(advice.suggestion).toContain('不是本题记录的典型误选');
    expect(advice.suggestion).toContain(t02.typicalErrorNote);
    expect(advice.isTypicalWrongOption).toBe(false);
  });

  it('建议文案不宣称 AI 诊断', () => {
    const advice = suggestDiagnosis(question('T02'), 'A');
    expect(`${advice.suggestion}${advice.basis}`).not.toMatch(/AI|人工智能/);
  });
});
