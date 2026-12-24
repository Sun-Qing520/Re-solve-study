/**
 * RecordWrongDialog 内置题录错弹窗组件测试：
 * 覆盖未选校验、拒绝将正确选项录为错误选项、保存后同步撤销初筛已会、以及同题重复录入二次确认。
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { findQuestionById } from '../data/questions';

async function loadModules() {
  vi.resetModules();
  const [{ RecordWrongDialog }, { wrongQuestionStore }, { screeningStore }] = await Promise.all([
    import('./RecordWrongDialog'),
    import('../lib/wrongQuestionStore'),
    import('../lib/screeningStore'),
  ]);
  return { RecordWrongDialog, wrongQuestionStore, screeningStore };
}

describe('RecordWrongDialog 内置题录错交互测试', () => {
  it('拦截未选与把正确选项当错选；合法提交后写入错题本并撤销初筛已会', async () => {
    const user = userEvent.setup();
    const { RecordWrongDialog, wrongQuestionStore, screeningStore } = await loadModules();
    const t01 = findQuestionById('T01')!;
    screeningStore.markPassed('T01');

    render(
      <MemoryRouter>
        <RecordWrongDialog question={t01} open onClose={vi.fn()} />
      </MemoryRouter>,
    );

    const dialog = screen.getByRole('dialog', { name: '记录这道错题' });

    // 1. 未选选项提交
    await user.click(within(dialog).getByRole('button', { name: '存入错题本' }));
    expect(within(dialog).getByRole('alert').textContent).toContain('请选择你当时选错的选项');

    // 2. 选择正确选项作为错选应被拒绝
    const correctRadio = within(dialog)
      .getAllByRole<HTMLInputElement>('radio')
      .find((radio) => radio.value === t01.correctOptionId)!;
    await user.click(correctRadio);
    await user.click(within(dialog).getByRole('button', { name: '存入错题本' }));
    expect(within(dialog).getByRole('alert').textContent).toContain('不能作为');

    // 3. 选择错误选项并填写备注，保存成功并撤销初筛已会
    const wrongRadio = within(dialog)
      .getAllByRole<HTMLInputElement>('radio')
      .find((radio) => radio.value !== t01.correctOptionId)!;
    await user.click(wrongRadio);
    await user.type(within(dialog).getByLabelText('备注（可选）'), '忘记分段算路程');
    await user.click(within(dialog).getByRole('button', { name: '存入错题本' }));

    expect(await screen.findByRole('dialog', { name: '已加入错题本' })).toBeTruthy();
    const records = wrongQuestionStore.getSnapshot().records;
    expect(records).toHaveLength(1);
    expect(records[0].templateId).toBe('T01');
    expect(records[0].originalWrongOptionId).toBe(wrongRadio.value);
    expect(records[0].note).toBe('忘记分段算路程');
    expect(screeningStore.getSnapshot().passedIds).not.toContain('T01');
  });

  it('同一题模型重复录入时会弹出二次确认，确认后才新增独立记录', async () => {
    const user = userEvent.setup();
    const { RecordWrongDialog, wrongQuestionStore } = await loadModules();
    const t02 = findQuestionById('T02')!;
    const wrongOption = t02.options.find((opt) => opt.id !== t02.correctOptionId)!.id;
    wrongQuestionStore.addRecord({ templateId: 'T02', originalWrongOptionId: wrongOption });

    render(
      <MemoryRouter>
        <RecordWrongDialog question={t02} open onClose={vi.fn()} />
      </MemoryRouter>,
    );

    const dialog = screen.getByRole('dialog', { name: '记录这道错题' });
    const wrongRadio = within(dialog)
      .getAllByRole<HTMLInputElement>('radio')
      .find((radio) => radio.value === wrongOption)!;
    await user.click(wrongRadio);
    await user.click(within(dialog).getByRole('button', { name: '存入错题本' }));

    const confirm = await screen.findByRole('dialog', { name: '这道题模型已经录入过错题' });
    expect(wrongQuestionStore.getSnapshot().records).toHaveLength(1);

    await user.click(within(confirm).getByRole('button', { name: '仍然再记一条' }));
    expect(await screen.findByRole('dialog', { name: '已加入错题本' })).toBeTruthy();
    expect(wrongQuestionStore.getSnapshot().records).toHaveLength(2);
  });
});
