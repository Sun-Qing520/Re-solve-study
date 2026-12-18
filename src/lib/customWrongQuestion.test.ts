import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../data/questions';
import { parseBackupJson, serializeBackup } from './backup';
import { suggestDiagnosis } from './errorAdvice';
import { buildPrintHandoutItems } from './printHandout';
import {
  createWrongQuestion,
  recordAttempt,
  updateCustomWrongQuestion,
  updateDiagnosis,
  validateNewWrongQuestion,
} from './reviewFlow';
import { createMemoryStorage, loadWrongQuestions, parseWrongQuestion, saveWrongQuestions } from './storage';
import { ensureTaskVariant } from './variantFlow';
import { createWrongQuestionStore } from './wrongQuestionStore';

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

  it('编辑自有错题：同模型修改保留全部进度，改挂新模型重置旧快照并能通过持久化校验', () => {
    const t07 = findQuestionById('T07')!;
    const t25 = findQuestionById('T25')!;
    const later = new Date('2026-12-16T12:00:00+08:00');

    const created = createWrongQuestion(
      {
        templateId: 'T07',
        originalWrongOptionId: null,
        note: '初始笔记',
        customQuestion: {
          sourceLabel: '海淀一模 T7',
          stemText: '两物体碰撞粘在一起',
          imageId: 'img-1',
          matchMethod: 'keyword_suggested',
          matchConfidence: 0.85,
          matchedTerms: ['碰撞', '粘在一起'],
        },
      },
      t07,
      NOW,
      () => 'wq-edit-1',
    );

    const diagnosed = updateDiagnosis(created, 'concept_confusion', NOW);
    const tasked = ensureTaskVariant(diagnosed, t07, NOW);
    const wrongOption = tasked.activeVariant!.options.find(
      (opt) => opt.id !== tasked.activeVariant!.correctOptionId,
    )!;
    const practiced = recordAttempt(tasked, wrongOption.id, NOW, () => 'att-1', t07);
    expect(practiced.attempts).toHaveLength(1);
    expect(practiced.activeVariant?.templateId).toBe('T07');

    // 1. 内置错题禁止调用自有错题编辑
    const bankRec = createWrongQuestion(
      { templateId: 'T07', originalWrongOptionId: 'B' },
      t07,
      NOW,
      () => 'wq-bank-deny',
    );
    expect(() =>
      updateCustomWrongQuestion(
        bankRec,
        {
          templateId: 'T07',
          customQuestion: { sourceLabel: '', stemText: '测试', matchMethod: 'manual' },
        },
        t07,
        later,
      ),
    ).toThrow('仅用户自有错题');

    // 2. 同模型编辑内容：保留状态、错因、变式快照与尝试历史
    const editedSameModel = updateCustomWrongQuestion(
      practiced,
      {
        templateId: 'T07',
        note: '补充口诀',
        customQuestion: {
          sourceLabel: '海淀一模 T7（订正）',
          stemText: '两物体完全非弹性碰撞并粘在一起共速',
          imageId: 'img-2',
          myWrongAnswer: '误算为动能守恒',
          matchMethod: 'keyword_suggested',
          matchConfidence: 0.85,
          matchedTerms: ['碰撞', '粘在一起'],
        },
      },
      t07,
      later,
    );
    expect(editedSameModel.status).toBe('needs_practice');
    expect(editedSameModel.selfReportedErrorType).toBe('concept_confusion');
    expect(editedSameModel.attempts).toHaveLength(1);
    expect(editedSameModel.activeVariant?.templateId).toBe('T07');
    expect(editedSameModel.customQuestion?.sourceLabel).toBe('海淀一模 T7（订正）');
    expect(editedSameModel.customQuestion?.imageId).toBe('img-2');
    expect(editedSameModel.note).toBe('补充口诀');

    // 3. 改挂至新模型 T25：清空旧模型快照与尝试历史，重置回待定位，并可通过存储重载校验
    const rebound = updateCustomWrongQuestion(
      editedSameModel,
      {
        templateId: 'T25',
        note: '其实是 v-t 图像面积题',
        customQuestion: {
          sourceLabel: '海淀一模 T7（订正）',
          stemText: 'v-t 图像折线面积求总路程与负位移',
          matchMethod: 'manual',
        },
      },
      t25,
      later,
    );
    expect(rebound.templateId).toBe('T25');
    expect(rebound.status).toBe('needs_diagnosis');
    expect(rebound.selfReportedErrorType).toBeNull();
    expect(rebound.attempts).toEqual([]);
    expect(rebound.activeVariant).toBeUndefined();
    expect(rebound.reviewStage).toBe(0);
    expect(rebound.dueAt).toBeNull();
    expect(rebound.recurrenceCount).toBe(0);
    expect(rebound.hintProgress).toBe(0);

    const storage = createMemoryStorage();
    expect(saveWrongQuestions([rebound], storage)).toBe(true);
    const reloaded = loadWrongQuestions(storage);
    expect(reloaded.problem).toBeNull();
    expect(reloaded.records).toHaveLength(1);
    expect(reloaded.records[0].templateId).toBe('T25');
  });

  it('store 支持单条修改自有错题与单条删除，并对不存在的记录返回明确提示', () => {
    const storage = createMemoryStorage();
    const store = createWrongQuestionStore(storage);

    const added = store.addRecord(
      {
        templateId: 'T07',
        originalWrongOptionId: null,
        customQuestion: {
          sourceLabel: '五三 P42',
          stemText: '完全非弹性碰撞求动能损失',
          matchMethod: 'keyword_suggested',
        },
      },
      NOW,
    );
    expect(added.ok).toBe(true);
    const id = added.record!.id;

    const updated = store.updateCustomRecord(
      id,
      {
        templateId: 'T01',
        note: '改挂到减速反向',
        customQuestion: {
          sourceLabel: '五三 P43',
          stemText: '匀减速反向求路程',
          matchMethod: 'manual',
        },
      },
      NOW,
    );
    expect(updated.ok).toBe(true);
    expect(store.findById(id)?.templateId).toBe('T01');
    expect(store.findById(id)?.customQuestion?.sourceLabel).toBe('五三 P43');

    expect(store.deleteRecord('non-existent').ok).toBe(false);
    expect(store.deleteRecord(id).ok).toBe(true);
    expect(store.getSnapshot().records).toHaveLength(0);
    expect(loadWrongQuestions(storage).records).toHaveLength(0);
  });
});
