import { describe, expect, it } from 'vitest';
import { findQuestionById, questionTemplates } from '../data/questions';
import type { OptionId, QuestionTemplate } from '../types/question';
import { DIAGNOSIS_RULES, suggestDiagnosis } from './errorAdvice';
import { findMathIssues } from './latex';

function question(id: string): QuestionTemplate {
  const found = findQuestionById(id);
  if (!found) throw new Error(`种子题 ${id} 不存在`);
  return found;
}

describe('suggestDiagnosis 内置规则（全库 24/24 覆盖）', () => {
  it('覆盖全题库每一道题模型的典型误选且无重复规则', () => {
    expect(DIAGNOSIS_RULES.length).toBeGreaterThanOrEqual(questionTemplates.length);
    const keys = new Set<string>();
    for (const rule of DIAGNOSIS_RULES) {
      const key = `${rule.questionId}:${rule.wrongOptionId}`;
      expect(keys.has(key)).toBe(false);
      keys.add(key);

      const q = question(rule.questionId);
      expect(rule.wrongOptionId).not.toBe(q.correctOptionId);
      expect(q.errorTypes).toContain(rule.errorType);
      expect(rule.suggestion.trim().length).toBeGreaterThan(15);
      expect(findMathIssues(rule.suggestion)).toEqual([]);
    }

    for (const q of questionTemplates) {
      const advice = suggestDiagnosis(q, q.typicalWrongOptionId);
      expect(advice.isFromRule).toBe(true);
      expect(advice.isTypicalWrongOption).toBe(true);
      expect(q.errorTypes).toContain(advice.errorType);
      expect(advice.suggestion.length).toBeGreaterThan(15);
    }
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

  it('全部规则建议文案均不宣称 AI 诊断', () => {
    for (const q of questionTemplates) {
      const advice = suggestDiagnosis(q, q.typicalWrongOptionId);
      expect(`${advice.suggestion}${advice.basis}`).not.toMatch(/AI|人工智能/);
    }
  });
});

describe('suggestDiagnosis 非典型误选回退', () => {
  it('学生选的是非典型误选项时说明差异并回退到题库说明', () => {
    const t02 = question('T02');
    const advice = suggestDiagnosis(t02, 'D' as OptionId);
    expect(advice.suggestion).toContain('不是本题记录的典型误选');
    expect(advice.suggestion).toContain(t02.typicalErrorNote);
    expect(advice.isFromRule).toBe(false);
    expect(advice.isTypicalWrongOption).toBe(false);
  });

  it('全部题目任选非典型错误选项均可给出合法建议', () => {
    for (const q of questionTemplates) {
      const nonTypical = q.options.find(
        (opt) => opt.id !== q.correctOptionId && opt.id !== q.typicalWrongOptionId,
      );
      expect(nonTypical).toBeDefined();
      const advice = suggestDiagnosis(q, nonTypical!.id);
      expect(advice.isFromRule).toBe(false);
      expect(advice.isTypicalWrongOption).toBe(false);
      expect(q.errorTypes).toContain(advice.errorType);
      expect(advice.suggestion).toContain('不是本题记录的典型误选');
    }
  });
});
