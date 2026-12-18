// @vitest-environment jsdom
/**
 * 核心闭环端到端兜底：录错题 → 错因自评 → 复训 → 延迟回测。
 * 直接渲染完整 App + 内存路由，只通过用户可见的文案与角色交互，防止 UI 回归。
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findQuestionById } from '../data/questions';
import type { WrongQuestion } from '../types/wrongQuestion';
import './setupDom';

const TEMPLATE_ID = 'T01';
const DAY_MS = 24 * 60 * 60 * 1000;
const START = new Date('2026-03-02T09:00:00+08:00');

/** 每个用例重新加载模块，保证 store 单例从干净的 localStorage 读起。 */
async function bootApp(initialPath: string) {
  vi.resetModules();
  window.localStorage.setItem(
    'zai-hui-yi-ti/score-profile/v1',
    JSON.stringify({ version: 1, band: null, decided: true }),
  );
  const [{ App, preloadPages }, { wrongQuestionStore }, { displayQuestionView }] = await Promise.all([
    import('../App'),
    import('../lib/wrongQuestionStore'),
    import('../lib/variantFlow'),
  ]);
  await preloadPages();
  render(createElement(MemoryRouter, { initialEntries: [initialPath] }, createElement(App)));
  await waitFor(() => expect(screen.queryByText('加载中…')).toBeNull());

  const onlyRecord = (): WrongQuestion => {
    const { records } = wrongQuestionStore.getSnapshot();
    expect(records).toHaveLength(1);
    return records[0];
  };
  /** 读取练习页当前实际展示（可能是变式）的正确 / 错误选项。 */
  const currentOptions = () => {
    const record = onlyRecord();
    const question = findQuestionById(record.templateId);
    if (!question) throw new Error('题模型缺失');
    const view = displayQuestionView(record, question, new Date());
    const wrong = view.options.find((option) => option.id !== view.correctOptionId);
    if (!wrong) throw new Error('缺少错误选项');
    return { correct: view.correctOptionId, wrong: wrong.id };
  };
  return { onlyRecord, currentOptions };
}

function radioByValue(value: string): HTMLInputElement {
  const radio = screen
    .getAllByRole<HTMLInputElement>('radio')
    .find((item) => item.value === value && !item.disabled);
  if (!radio) throw new Error(`找不到可选的选项 ${value}`);
  return radio;
}

async function recordAndDiagnose(user: ReturnType<typeof userEvent.setup>) {
  // 1. 题模型库（?open=T01 默认展开该题）→ 我曾做错这道题
  expect(screen.getByRole('button', { name: new RegExp(TEMPLATE_ID) }).getAttribute('aria-expanded')).toBe('true');
  await user.click(screen.getByRole('button', { name: '我曾做错这道题' }));

  const recordDialog = screen.getByRole('dialog', { name: '记录这道错题' });
  await user.click(within(recordDialog).getByRole('button', { name: '存入错题本' }));
  expect(within(recordDialog).getByRole('alert').textContent).toContain('请选择');

  const wrongRadio = within(recordDialog)
    .getAllByRole<HTMLInputElement>('radio')
    .find((radio) => radio.value !== findQuestionById(TEMPLATE_ID)?.correctOptionId) as HTMLInputElement;
  await user.click(wrongRadio);
  await user.click(within(recordDialog).getByRole('button', { name: '存入错题本' }));

  // 2. 保存成功 → 开始错因自评
  const saved = screen.getByRole('dialog', { name: '已加入错题本' });
  await user.click(within(saved).getByRole('button', { name: '开始错因自评' }));

  const diagnosis = await screen.findByRole('dialog', { name: '错因自评' });
  await user.click(within(diagnosis).getByRole('button', { name: '确认并立即复训 →' }));
}

describe('核心闭环：录错题 → 自评 → 复训 → 回测', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: START });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('全部答对时走完一次复训并通过第 1 轮延迟回测', async () => {
    const user = userEvent.setup();
    const { onlyRecord, currentOptions } = await bootApp(`/bank?open=${TEMPLATE_ID}`);

    await recordAndDiagnose(user);
    expect(onlyRecord().status).toBe('needs_practice');
    expect(onlyRecord().selfReportedErrorType).not.toBeNull();

    // 3. 复训页：未选直接提交应提示，选对后进入待回测
    await screen.findByRole('button', { name: '提交答案' });
    await user.click(screen.getByRole('button', { name: '提交答案' }));
    expect(screen.getByRole('alert').textContent).toContain('请先选择');

    await user.click(radioByValue(currentOptions().correct));
    await user.click(screen.getByRole('button', { name: '提交答案' }));
    expect(onlyRecord().status).toBe('waiting_review');
    expect(onlyRecord().reviewStage).toBe(0);
    expect(screen.queryByRole('button', { name: '提交答案' })).toBeNull();

    // 4. 到期前回到错题本：只能查看回测安排
    await user.click(screen.getByRole('link', { name: '← 返回' }));
    await user.click(screen.getByRole('link', { name: /错题本/ }));
    expect(screen.getByRole('button', { name: '查看回测安排' })).toBeTruthy();

    // 5. 跨过 1 天后刷新时间，开始盲测回测
    vi.setSystemTime(new Date(START.getTime() + DAY_MS + 60_000));
    window.dispatchEvent(new Event('focus'));
    await user.click(await screen.findByRole('button', { name: '开始回测' }));

    await screen.findByRole('button', { name: '提交回测答案' });
    expect(screen.getByText('盲测 · 无提示')).toBeTruthy();
    await user.click(radioByValue(currentOptions().correct));
    await user.click(screen.getByRole('button', { name: '提交回测答案' }));

    const record = onlyRecord();
    expect(record.status).toBe('waiting_review');
    expect(record.reviewStage).toBe(1);
    expect(record.recurrenceCount).toBe(0);
    expect(record.attempts.map((attempt) => [attempt.kind, attempt.isCorrect])).toEqual([
      ['practice', true],
      ['review', true],
    ]);
  });

  it('回测答错会退回待复训并累计复发', async () => {
    const user = userEvent.setup();
    const { onlyRecord, currentOptions } = await bootApp(`/bank?open=${TEMPLATE_ID}`);

    await recordAndDiagnose(user);
    await screen.findByRole('button', { name: '提交答案' });
    await user.click(radioByValue(currentOptions().correct));
    await user.click(screen.getByRole('button', { name: '提交答案' }));

    vi.setSystemTime(new Date(START.getTime() + DAY_MS + 60_000));
    await user.click(screen.getByRole('link', { name: '← 返回' }));
    await user.click(screen.getByRole('link', { name: /错题本/ }));
    await user.click(await screen.findByRole('button', { name: '开始回测' }));

    await screen.findByRole('button', { name: '提交回测答案' });
    await user.click(radioByValue(currentOptions().wrong));
    await user.click(screen.getByRole('button', { name: '提交回测答案' }));

    const record = onlyRecord();
    expect(record.status).toBe('needs_practice');
    expect(record.reviewStage).toBe(0);
    expect(record.recurrenceCount).toBe(1);
    // 退回后页面重新出现复训提交入口
    expect(await screen.findByRole('button', { name: '提交答案' })).toBeTruthy();
  });

  it('录入自有试卷错题 → 自动推荐匹配题型 → 错因自评 → 变式复训全闭环', async () => {
    const user = userEvent.setup();
    const { onlyRecord, currentOptions } = await bootApp('/wrong');

    // 1. 打开「录入我的错题」弹窗
    await user.click(screen.getAllByRole('button', { name: '+ 录入我的错题' })[0]);
    const dialog = screen.getByRole('dialog', { name: '录入我的错题' });

    await user.type(within(dialog).getByLabelText('题目来源（可选）'), '海淀一模 T7');
    await user.type(
      within(dialog).getByLabelText('原题题干或物理关键词'),
      '两滑块在光滑水平面发生完全非弹性碰撞并粘在一起共速，求系统动能损失',
    );

    // 2. 等待自动推荐 T07 并验证命中特征词可见
    expect(await within(dialog).findByText(/已选：T07/)).toBeTruthy();
    expect(within(dialog).getAllByText(/命中特征/).length).toBeGreaterThan(0);

    await user.click(within(dialog).getByRole('button', { name: '存入错题本' }));

    // 3. 进入错因自评：确认展示自有错题原题信息而非内置选项
    const saved = await screen.findByRole('dialog', { name: '自有错题已加入错题本' });
    await user.click(within(saved).getByRole('button', { name: '开始错因自评' }));

    const diagnosis = await screen.findByRole('dialog', { name: '错因自评' });
    expect(within(diagnosis).getByText(/自有错题 · 海淀一模 T7/)).toBeTruthy();
    await user.click(within(diagnosis).getByRole('button', { name: '确认并立即复训 →' }));

    // 4. 进入变式复训页：支持对照我录入的原题，并可正常提交答对进入待回测
    await screen.findByRole('button', { name: '提交答案' });
    expect(screen.getByText(/对照我录入的原题（海淀一模 T7）/)).toBeTruthy();

    await user.click(radioByValue(currentOptions().correct));
    await user.click(screen.getByRole('button', { name: '提交答案' }));

    const record = onlyRecord();
    expect(record.templateId).toBe('T07');
    expect(record.originalWrongOptionId).toBeNull();
    expect(record.customQuestion?.sourceLabel).toBe('海淀一模 T7');
    expect(record.customQuestion?.matchMethod).toBe('keyword_suggested');
    expect(record.status).toBe('waiting_review');

    // 5. 返回今日页：确认未到期列表中明确展示「自有错题 · 海淀一模 T7」来源徽标
    await user.click(screen.getByRole('link', { name: '← 返回' }));
    expect(await screen.findByText(/自有错题 · 海淀一模 T7/)).toBeTruthy();
  });

  it('自有错题录入回归：改写题干会清空旧自动预选，且保存后同步撤销初筛已会标记', async () => {
    const user = userEvent.setup();
    await bootApp('/wrong');
    const { screeningStore } = await import('../lib/screeningStore');
    screeningStore.markPassed('T07');
    expect(screeningStore.getSnapshot().passedIds).toContain('T07');

    await user.click(screen.getAllByRole('button', { name: '+ 录入我的错题' })[0]);
    const dialog = screen.getByRole('dialog', { name: '录入我的错题' });
    const stemInput = within(dialog).getByLabelText('原题题干或物理关键词');

    // 先输入高匹配刹车题，触发自动预选 T02
    await user.type(stemInput, '汽车刹车 匀减速 停止');
    expect(await within(dialog).findByText(/已选：T02/)).toBeTruthy();

    // 改写为无关文本后，旧的 T02 自动预选必须清空，防止误归类
    await user.clear(stemInput);
    await user.type(stemInput, '随手记录一道待归类题');
    expect(await within(dialog).findByText('尚未选择')).toBeTruthy();

    // 改写为 T07 并保存后，应自动清除 T07 的「初筛已会」标记
    await user.clear(stemInput);
    await user.type(stemInput, '两物体发生完全非弹性碰撞粘在一起共速求动能损失');
    expect(await within(dialog).findByText(/已选：T07/)).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: '存入错题本' }));
    await screen.findByRole('dialog', { name: '自有错题已加入错题本' });

    expect(screeningStore.getSnapshot().passedIds).not.toContain('T07');
  });

  it('自有错题图片识别仅在上传图片时调用一次，后续打字不重复触发图片 OCR', async () => {
    const user = userEvent.setup();
    await bootApp('/wrong');
    const { registerQuestionRecognizer, resetQuestionRecognizer } = await import(
      '../lib/questionRecognizer'
    );
    const recognizeSpy = vi.fn(async () => ({
      extractedText: '带电粒子垂直射入有界匀强磁场，偏转角为 30 度，求轨道半径',
      extractedKeywords: ['有界磁场', '偏转角'] as const,
      providerId: 'mock-ocr',
      status: 'ready' as const,
    }));
    registerQuestionRecognizer({
      id: 'mock-ocr',
      label: '测试 OCR',
      supportsImageOcr: true,
      recognize: recognizeSpy,
    });

    try {
      await user.click(screen.getAllByRole('button', { name: '+ 录入我的错题' })[0]);
      const dialog = screen.getByRole('dialog', { name: '录入我的错题' });
      const fileInput = within(dialog).getByLabelText('上传原题图片');
      const pngFile = new File([new Uint8Array([137, 80, 78, 71])], 'exam.png', {
        type: 'image/png',
      });
      await user.upload(fileInput, pngFile);

      expect(await within(dialog).findByText(/已选：T27/)).toBeTruthy();
      expect(recognizeSpy).toHaveBeenCalledTimes(1);

      // 继续在题干框输入文字不应再次触发图片识别
      await user.type(within(dialog).getByLabelText('原题题干或物理关键词'), ' 补充备注');
      expect(recognizeSpy).toHaveBeenCalledTimes(1);
    } finally {
      resetQuestionRecognizer();
    }
  });

  it('自有错题支持同模型编辑保进度、改挂新模型重置进度以及单条删除', async () => {
    const user = userEvent.setup();
    const { onlyRecord, currentOptions } = await bootApp('/wrong');

    // 1. 录入自有错题（T07）并完成自评与复训进入待回测
    await user.click(screen.getAllByRole('button', { name: '+ 录入我的错题' })[0]);
    const createDialog = screen.getByRole('dialog', { name: '录入我的错题' });
    await user.type(within(createDialog).getByLabelText('题目来源（可选）'), '一模 T7');
    await user.type(
      within(createDialog).getByLabelText('原题题干或物理关键词'),
      '两滑块完全非弹性碰撞粘在一起共速求动能损失',
    );
    expect(await within(createDialog).findByText(/已选：T07/)).toBeTruthy();
    await user.click(within(createDialog).getByRole('button', { name: '存入错题本' }));

    const saved = await screen.findByRole('dialog', { name: '自有错题已加入错题本' });
    await user.click(within(saved).getByRole('button', { name: '开始错因自评' }));
    const diagnosis = await screen.findByRole('dialog', { name: '错因自评' });
    await user.click(within(diagnosis).getByRole('button', { name: '确认并立即复训 →' }));

    await screen.findByRole('button', { name: '提交答案' });
    await user.click(radioByValue(currentOptions().correct));
    await user.click(screen.getByRole('button', { name: '提交答案' }));
    expect(onlyRecord().status).toBe('waiting_review');
    expect(onlyRecord().attempts).toHaveLength(1);

    // 2. 回到错题本：编辑来源（同模型 T07）应完整保留待回测状态与历史尝试
    await user.click(screen.getByRole('link', { name: '← 返回' }));
    await user.click(screen.getByRole('link', { name: /错题本/ }));
    await user.click(screen.getByRole('button', { name: '编辑 / 改挂' }));

    const editDialog = screen.getByRole('dialog', { name: '编辑自有错题 / 改挂题模型' });
    const sourceInput = within(editDialog).getByLabelText('题目来源（可选）');
    await user.clear(sourceInput);
    await user.type(sourceInput, '一模 T7（订正版）');
    await user.click(within(editDialog).getByRole('button', { name: '保存修改' }));

    expect(await screen.findByText(/自有错题 · 一模 T7（订正版）/)).toBeTruthy();
    expect(onlyRecord().status).toBe('waiting_review');
    expect(onlyRecord().attempts).toHaveLength(1);

    // 3. 再次编辑并改挂到 T25：应展示重置提醒，保存后状态重置回待定位且历史尝试清空
    await user.click(screen.getByRole('button', { name: '编辑 / 改挂' }));
    const rebindDialog = screen.getByRole('dialog', { name: '编辑自有错题 / 改挂题模型' });
    const filterInput = within(rebindDialog).getByLabelText('筛选题模型');
    await user.type(filterInput, 'T25');
    await user.click(within(rebindDialog).getByRole('button', { name: /T25/ }));

    expect(within(rebindDialog).getByText(/改挂为 T25 会重置/)).toBeTruthy();
    await user.click(within(rebindDialog).getByRole('button', { name: '保存修改' }));

    expect(onlyRecord().templateId).toBe('T25');
    expect(onlyRecord().status).toBe('needs_diagnosis');
    expect(onlyRecord().attempts).toHaveLength(0);

    // 4. 单条删除该错题：二次确认后错题本归零
    await user.click(screen.getByRole('button', { name: '删除' }));
    const confirmDelete = screen.getByRole('dialog', { name: '确认删除这条错题记录？' });
    await user.click(within(confirmDelete).getByRole('button', { name: '确认删除' }));

    expect(await screen.findByText('还没有录入错题')).toBeTruthy();
  });
});
