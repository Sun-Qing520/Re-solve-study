import { describe, expect, it } from 'vitest';
import { EXPECTED_QUESTION_IDS, validateBank } from '../lib/questionValidation';
import { countQuestionsByModule, findQuestionById, questionTemplates } from './questions';

/** 答案速查表来自 docs/physics_seed_questions.md，导入后必须逐题一致。 */
const ANSWER_KEY: readonly (readonly [string, 'A' | 'B' | 'C' | 'D', 'A' | 'B' | 'C' | 'D'])[] = [
  ['T01', 'B', 'A'],
  ['T02', 'B', 'A'],
  ['T03', 'B', 'A'],
  ['T04', 'B', 'A'],
  ['T05', 'C', 'A'],
  ['T06', 'A', 'B'],
  ['T07', 'A', 'B'],
  ['T08', 'B', 'C'],
  ['T09', 'B', 'C'],
  ['T10', 'A', 'B'],
  ['T11', 'A', 'B'],
  ['T12', 'B', 'A'],
];

describe('种子题库完整性', () => {
  it('恰好包含 T01—T12 共 12 道题', () => {
    expect(questionTemplates).toHaveLength(12);
    expect(questionTemplates.map((question) => question.id)).toEqual([...EXPECTED_QUESTION_IDS]);
  });

  it('静态校验没有发现问题', () => {
    const issues = validateBank(questionTemplates);
    expect(issues.map((issue) => `${issue.questionId}: ${issue.message}`)).toEqual([]);
  });

  it.each(ANSWER_KEY)('%s 的正确答案与典型误选与文档一致', (id, correct, wrong) => {
    const question = findQuestionById(id);
    expect(question?.correctOptionId).toBe(correct);
    expect(question?.typicalWrongOptionId).toBe(wrong);
  });

  it('每道题只有一个正确选项，且四级提示按考点/过程/公式排列', () => {
    for (const question of questionTemplates) {
      const correctOptions = question.options.filter(
        (option) => option.id === question.correctOptionId,
      );
      expect(correctOptions).toHaveLength(1);
      expect(question.hints.map((hint) => hint.kind)).toEqual(['concept', 'process', 'formula']);
      expect(question.hints.map((hint) => hint.level)).toEqual([1, 2, 3]);
    }
  });

  it('模块分布为力学 7、电磁学 4、热学 1', () => {
    expect([...countQuestionsByModule()]).toEqual([
      ['力学', 7],
      ['电磁学', 4],
      ['热学', 1],
    ]);
  });

  it('所有错因类型都在六种编码之内', () => {
    const used = new Set(questionTemplates.flatMap((question) => [...question.errorTypes]));
    expect([...used].sort()).toEqual(
      [
        'calculation',
        'concept_confusion',
        'direction_sign',
        'force_analysis',
        'law_condition',
        'process_omission',
      ].sort(),
    );
  });
});
