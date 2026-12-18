import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../data/questions';
import { parseBackupJson, serializeBackup } from './backup';
import { suggestDiagnosis } from './errorAdvice';
import { buildPrintHandoutItems } from './printHandout';
import { createWrongQuestion, validateNewWrongQuestion } from './reviewFlow';
import { createMemoryStorage, loadWrongQuestions, parseWrongQuestion, saveWrongQuestions } from './storage';

const NOW = new Date('2026-12-16T10:00:00+08:00');

describe('自有错题数据结构、校验、持久化与兼容链路', () => {
  it('校验自有错题必须提供题干或图片，且 originalWrongOptionId 为 null', () => {
    const t07 = findQuestionById('T07');
    expect(t07).toBeDefined();

    expect(
      validateNewWrongQuestion(
        {
          templateId: 'T07',
          originalWrongOptionId: null,
          customQuestion: {
            sourceLabel: '海淀一模 T7',
            stemText: '',
            matchMethod: 'manual',
          },
        },
        t07,
      ),
    ).toContain('请至少填写原题题干/关键词，或上传一张错题图片。');

    expect(
      validateNewWrongQuestion(
        {
          templateId: 'T07',
          originalWrongOptionId: 'A',
          customQuestion: {
            sourceLabel: '海淀一模 T7',
            stemText: '两物体碰后粘在一起',
            matchMethod: 'keyword_suggested',
          },
        },
        t07,
      ),
    ).toContain('自有错题不需要绑定内置题目的错误选项。');

    expect(
      validateNewWrongQuestion(
        {
          templateId: 'T07',
          originalWrongOptionId: null,
          customQuestion: {
            sourceLabel: '五三 P42',
            stemText: '',
            imageId: 'img-123',
            matchMethod: 'manual',
          },
        },
        t07,
      ),
    ).toEqual([]);
  });

  it('自有错题支持 localStorage v2 读写、JSON 备份恢复、错因参考与打印讲义', () => {
    const t07 = findQuestionById('T07')!;
    const t02 = findQuestionById('T02')!;

    const customRec = createWrongQuestion(
      {
        templateId: 'T07',
        originalWrongOptionId: null,
        note: '碰后共速动能必有损失',
        customQuestion: {
          sourceLabel: '  海淀一模 T7  ',
          stemText: '  两滑块碰撞后粘在一起共速，求损失动能  ',
          imageId: 'img-abc',
          myWrongAnswer: '误选动能守恒',
          matchMethod: 'keyword_suggested',
          matchConfidence: 0.87,
          matchedTerms: ['碰撞', '粘在一起'],
        },
      },
      t07,
      NOW,
      () => 'wq-custom-1',
    );

    const bankRec = createWrongQuestion(
      { templateId: 'T02', originalWrongOptionId: 'A', note: '刹车提前停' },
      t02,
      NOW,
      () => 'wq-bank-1',
    );

    const storage = createMemoryStorage();
    expect(saveWrongQuestions([customRec, bankRec], storage)).toBe(true);

    const loaded = loadWrongQuestions(storage);
    expect(loaded.problem).toBeNull();
    expect(loaded.records).toHaveLength(2);
    expect(loaded.records[0].originalWrongOptionId).toBeNull();
    expect(loaded.records[0].customQuestion?.sourceLabel).toBe('海淀一模 T7');
    expect(loaded.records[0].customQuestion?.matchedTerms).toEqual(['碰撞', '粘在一起']);

    // 破坏 customQuestion 字段时跳过该损坏记录，不污染其他记录
    expect(
      parseWrongQuestion({
        ...customRec,
        customQuestion: { sourceLabel: '坏数据', stemText: '', matchMethod: 'manual' },
      }),
    ).toBeNull();

    // JSON 备份导出与导入无损保留自有错题
    const json = serializeBackup([customRec, bankRec], ['T01'], NOW);
    const parsedBackup = parseBackupJson(json);
    expect(parsedBackup.ok).toBe(true);
    if (parsedBackup.ok) {
      expect(parsedBackup.data.wrongQuestions).toHaveLength(2);
      expect(parsedBackup.data.wrongQuestions[0].customQuestion?.imageId).toBe('img-abc');
    }

    // 错因自评在 originalWrongOptionId === null 时回退到题模型参考
    const advice = suggestDiagnosis(t07, null);
    expect(advice.isFromRule).toBe(false);
    expect(advice.basis).toContain('T07');

    // 打印讲义保留自有错题来源信息
    const items = buildPrintHandoutItems([customRec], NOW);
    expect(items).toHaveLength(1);
    expect(items[0].originalWrongOptionId).toBeNull();
    expect(items[0].customSourceLabel).toBe('海淀一模 T7');
  });
});
