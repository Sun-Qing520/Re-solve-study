// @vitest-environment jsdom
/**
 * 核心闭环端到端兜底：录错题 → 错因自评 → 复训 → 延迟回测。
 * 直接渲染完整 App + 内存路由，只通过用户可见的文案与角色交互，防止 UI 回归。
 */
import { render, screen, within } from '@testing-library/react';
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
  const [{ App }, { wrongQuestionStore }, { displayQuestionView }] = await Promise.all([
    import('../App'),
    import('../lib/wrongQuestionStore'),
    import('../lib/variantFlow'),
  ]);
  render(createElement(MemoryRouter, { initialEntries: [initialPath] }, createElement(App)));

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
});
