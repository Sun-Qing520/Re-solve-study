import { describe, expect, it } from 'vitest';
import { REQUIRED_SEED_IDS, validateBank } from '../lib/questionValidation';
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
  ['T13', 'A', 'B'],
  ['T14', 'A', 'B'],
  ['T15', 'A', 'B'],
  ['T16', 'A', 'B'],
  ['T17', 'A', 'B'],
  ['T18', 'A', 'B'],
  ['T19', 'A', 'B'],
  ['T20', 'A', 'B'],
  ['T21', 'A', 'B'],
  ['T22', 'A', 'B'],
  ['T23', 'A', 'B'],
  ['T24', 'A', 'B'],
  ['T25', 'A', 'B'],
  ['T26', 'A', 'B'],
  ['T27', 'A', 'B'],
  ['T28', 'A', 'B'],
  ['T29', 'A', 'B'],
  ['T30', 'A', 'B'],
];

describe('种子题库完整性', () => {
  it('保留原始种子题 T01—T12，且全库题号从 T01 起递增连续', () => {
    for (const requiredId of REQUIRED_SEED_IDS) {
      expect(findQuestionById(requiredId)).toBeDefined();
    }
    const ids = questionTemplates.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(30);
    const numbers = ids.map((id) => Number(id.slice(1))).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 30 }, (_, index) => index + 1));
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

  it('每道题只有一个正确选项，且三级提示按考点/过程/公式排列', () => {
    for (const question of questionTemplates) {
      const correctOptions = question.options.filter(
        (option) => option.id === question.correctOptionId,
      );
      expect(correctOptions).toHaveLength(1);
      expect(question.hints.map((hint) => hint.kind)).toEqual(['concept', 'process', 'formula']);
      expect(question.hints.map((hint) => hint.level)).toEqual([1, 2, 3]);
    }
  });

  it('模块分布为力学 11、电磁学 9、热学 4、光学与波 3、近代物理 3', () => {
    expect([...countQuestionsByModule()]).toEqual([
      ['力学', 11],
      ['电磁学', 9],
      ['热学', 4],
      ['光学与波', 3],
      ['近代物理', 3],
    ]);
  });

  it('包含 6 道高考常考图片题（T25—T30）且均附带合法配图', () => {
    const withDiagrams = questionTemplates.filter((q) => Boolean(q.diagram));
    expect(withDiagrams.map((q) => q.id)).toEqual(['T25', 'T26', 'T27', 'T28', 'T29', 'T30']);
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
