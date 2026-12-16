import { describe, expect, it } from 'vitest';
import { questionTemplates } from '../data/questions';
import { isVariantTemplateId } from './variants/index';
import { DEFAULT_BANK_FILTER, filterQuestionBank, variantCoverage } from './questionFilter';

function idsOf(filter: Parameters<typeof filterQuestionBank>[1]): string[] {
  return filterQuestionBank(questionTemplates, filter).map((question) => question.id);
}

describe('filterQuestionBank 题模型检索', () => {
  it('默认条件返回全部题目', () => {
    expect(idsOf(DEFAULT_BANK_FILTER)).toHaveLength(questionTemplates.length);
  });

  it('按模块精确筛选', () => {
    expect(idsOf({ ...DEFAULT_BANK_FILTER, module: '光学与波' })).toEqual(['T21', 'T22', 'T29']);
    expect(idsOf({ ...DEFAULT_BANK_FILTER, module: '近代物理' })).toEqual(['T23', 'T24', 'T30']);
  });

  it('关键词对题号大小写不敏感，并匹配标题与知识点', () => {
    expect(idsOf({ ...DEFAULT_BANK_FILTER, keyword: 't13' })).toEqual(['T13']);
    expect(idsOf({ ...DEFAULT_BANK_FILTER, keyword: '平抛' })).toEqual(['T13']);
    expect(idsOf({ ...DEFAULT_BANK_FILTER, keyword: '光电效应' })).toEqual(['T23', 'T30']);
  });

  it('只看图片题时仅返回附带配图的题目', () => {
    expect(idsOf({ ...DEFAULT_BANK_FILTER, diagramOnly: true })).toEqual([
      'T25',
      'T26',
      'T27',
      'T28',
      'T29',
      'T30',
    ]);
  });

  it('按难度精准筛选基础、中档、拔高各 10 题', () => {
    expect(idsOf({ ...DEFAULT_BANK_FILTER, difficulty: 'basic' })).toHaveLength(10);
    expect(idsOf({ ...DEFAULT_BANK_FILTER, difficulty: 'medium' })).toHaveLength(10);
    expect(idsOf({ ...DEFAULT_BANK_FILTER, difficulty: 'hard' })).toHaveLength(10);
  });

  it('关键词两端空白被忽略，纯空白不过滤', () => {
    expect(idsOf({ ...DEFAULT_BANK_FILTER, keyword: '  T21  ' })).toEqual(['T21']);
    expect(idsOf({ ...DEFAULT_BANK_FILTER, keyword: '   ' })).toHaveLength(questionTemplates.length);
  });

  it('按错因筛选只返回包含该错因的题目', () => {
    const result = filterQuestionBank(questionTemplates, { ...DEFAULT_BANK_FILTER, errorType: 'direction_sign' });
    expect(result.length).toBeGreaterThan(0);
    for (const question of result) {
      expect(question.errorTypes).toContain('direction_sign');
    }
    expect(result.map((question) => question.id)).toContain('T15');
  });

  it('模块、关键词、错因三者取交集', () => {
    expect(idsOf({ module: '力学', keyword: '动量', errorType: '全部' })).toEqual(['T07', 'T15']);
    expect(idsOf({ module: '力学', keyword: '动量', errorType: 'direction_sign' })).toEqual(['T15']);
  });

  it('无匹配时返回空列表', () => {
    expect(idsOf({ ...DEFAULT_BANK_FILTER, keyword: '不存在的关键词xyz' })).toEqual([]);
    expect(idsOf({ module: '热学', keyword: '光电', errorType: '全部' })).toEqual([]);
  });
});

describe('variantCoverage 变式覆盖统计', () => {
  it('全部 30 道题均已接入，没有未接入题号', () => {
    const coverage = variantCoverage(questionTemplates, isVariantTemplateId);
    expect(coverage.supportedCount).toBe(30);
    expect(coverage.unsupportedIds).toEqual([]);
  });

  it('全部接入时没有未接入题号', () => {
    const coverage = variantCoverage(questionTemplates, () => true);
    expect(coverage.supportedCount).toBe(questionTemplates.length);
    expect(coverage.unsupportedIds).toEqual([]);
  });
});