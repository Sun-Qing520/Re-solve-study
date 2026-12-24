// @vitest-environment jsdom
/**
 * CustomWrongDialog 组件级行为锁死测试：
 * 覆盖表单打开/关闭重开清空、新建与编辑模式切换无残留、自动推荐与手动锁定、
 * 保留图片移除校验、改挂进度重置提示以及保存成功弹窗重置。
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { findQuestionById } from '../data/questions';
import { clearAllCustomImages, saveCustomImage } from '../lib/imageStore';
import { createWrongQuestion, updateDiagnosis } from '../lib/reviewFlow';
import type { WrongQuestion } from '../types/wrongQuestion';
import '../test/setupDom';

const NOW = new Date('2026-12-24T10:00:00+08:00');

async function loadDialogModule() {
  vi.resetModules();
  const [{ CustomWrongDialog }, { wrongQuestionStore }] = await Promise.all([
    import('./CustomWrongDialog'),
    import('../lib/wrongQuestionStore'),
  ]);
  return { CustomWrongDialog, wrongQuestionStore };
}

function makeCustomRecord(overrides?: {
  readonly id?: string;
  readonly templateId?: string;
  readonly sourceLabel?: string;
  readonly stemText?: string;
  readonly imageId?: string;
  readonly myWrongAnswer?: string;
  readonly note?: string;
  readonly diagnosed?: boolean;
}): WrongQuestion {
  const templateId = overrides?.templateId ?? 'T07';
  const question = findQuestionById(templateId)!;
  const created = createWrongQuestion(
    {
      templateId,
      originalWrongOptionId: null,
      note: overrides?.note ?? '初始复盘备注',
      customQuestion: {
        sourceLabel: overrides?.sourceLabel ?? '海淀一模 T7',
        stemText: overrides?.stemText ?? '两物块碰撞粘在一起共速求动能损失',
        ...(overrides?.imageId ? { imageId: overrides.imageId } : {}),
        ...(overrides?.myWrongAnswer !== undefined
          ? { myWrongAnswer: overrides.myWrongAnswer }
          : { myWrongAnswer: '误选动能守恒' }),
        matchMethod: 'keyword_suggested',
        matchConfidence: 0.88,
        matchedTerms: ['碰撞', '粘在一起'],
      },
    },
    question,
    NOW,
    () => overrides?.id ?? 'wq-custom-edit',
  );
  return overrides?.diagnosed ? updateDiagnosis(created, 'concept_confusion', NOW) : created;
}

describe('CustomWrongDialog 组件状态与交互测试', () => {
  afterEach(async () => {
    await clearAllCustomImages();
  });

  it('关闭后重新打开会彻底清空全部表单字段、模块筛选、搜索词与错误提示', async () => {
    const user = userEvent.setup();
    const { CustomWrongDialog } = await loadDialogModule();
    const onClose = vi.fn();

    const { rerender } = render(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, { open: true, onClose }),
      ),
    );

    const dialog = screen.getByRole('dialog', { name: '录入我的错题' });

    // 先直接提交触发错误提示
    await user.click(within(dialog).getByRole('button', { name: '存入错题本' }));
    expect(within(dialog).getByRole('alert').textContent).toContain('请至少填写原题题干/关键词');

    // 填写所有输入项并改动模块筛选、手动搜索与模型选择
    await user.type(within(dialog).getByLabelText('题目来源（可选）'), '西城二模 T5');
    await user.type(within(dialog).getByLabelText('原题题干或物理关键词'), '随手一题');
    await user.type(within(dialog).getByLabelText('当时错解（可选）'), '误选 C');
    await user.type(within(dialog).getByLabelText('防坑备注（可选）'), '先画受力图');
    await user.click(within(dialog).getByRole('button', { name: '电磁学' }));
    await user.type(within(dialog).getByLabelText('筛选题模型'), 'T09');
    await user.click(within(dialog).getByRole('button', { name: /T09/ }));
    expect(within(dialog).getByText(/已选：T09/)).toBeTruthy();

    // 关闭再重新打开
    rerender(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, { open: false, onClose }),
      ),
    );
    rerender(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, { open: true, onClose }),
      ),
    );

    const reopened = screen.getByRole('dialog', { name: '录入我的错题' });
    expect((within(reopened).getByLabelText('题目来源（可选）') as HTMLInputElement).value).toBe('');
    expect(
      (within(reopened).getByLabelText('原题题干或物理关键词') as HTMLTextAreaElement).value,
    ).toBe('');
    expect((within(reopened).getByLabelText('当时错解（可选）') as HTMLInputElement).value).toBe('');
    expect((within(reopened).getByLabelText('防坑备注（可选）') as HTMLInputElement).value).toBe('');
    expect((within(reopened).getByLabelText('筛选题模型') as HTMLInputElement).value).toBe('');
    expect(within(reopened).getByRole('button', { name: '全部' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(within(reopened).getByText('尚未选择')).toBeTruthy();
    expect(within(reopened).queryByRole('alert')).toBeNull();
  });

  it('未选模型直接提交有明确提示；手动改选模型后继续打字不再被自动预选覆盖', async () => {
    const user = userEvent.setup();
    const { CustomWrongDialog } = await loadDialogModule();

    render(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, { open: true, onClose: vi.fn() }),
      ),
    );

    const dialog = screen.getByRole('dialog', { name: '录入我的错题' });
    const stemInput = within(dialog).getByLabelText('原题题干或物理关键词');

    await user.type(stemInput, '一道普通物理练习题');
    await user.click(within(dialog).getByRole('button', { name: '存入错题本' }));
    expect(within(dialog).getByRole('alert').textContent).toContain('请选择一个归类题模型');

    // 手动选 T07 后，即使输入高匹配刹车词也不应篡改手动选择
    await user.type(within(dialog).getByLabelText('筛选题模型'), 'T07');
    await user.click(within(dialog).getByRole('button', { name: /T07/ }));
    expect(within(dialog).getByText(/已选：T07/)).toBeTruthy();

    await user.clear(stemInput);
    await user.type(stemInput, '汽车刹车 匀减速 停止');
    expect(within(dialog).getByText(/已选：T07/)).toBeTruthy();
  });

  it('编辑态正确回填字段与保留图片，不误报自身重复，改挂展示重置提醒，切回新建无残留', async () => {
    const user = userEvent.setup();
    const { CustomWrongDialog, wrongQuestionStore } = await loadDialogModule();
    const imageId = await saveCustomImage(new Blob(['img'], { type: 'image/webp' }), 'img-test-edit');
    const editingRecord = makeCustomRecord({
      id: 'wq-edit-own',
      templateId: 'T07',
      imageId,
      diagnosed: true,
    });
    wrongQuestionStore.replaceAll([editingRecord]);

    const onClose = vi.fn();
    const { rerender } = render(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, { open: true, editingRecord, onClose }),
      ),
    );

    const editDialog = screen.getByRole('dialog', { name: '编辑自有错题 / 改挂题模型' });
    expect((within(editDialog).getByLabelText('题目来源（可选）') as HTMLInputElement).value).toBe(
      '海淀一模 T7',
    );
    expect(
      (within(editDialog).getByLabelText('原题题干或物理关键词') as HTMLTextAreaElement).value,
    ).toBe('两物块碰撞粘在一起共速求动能损失');
    expect((within(editDialog).getByLabelText('当时错解（可选）') as HTMLInputElement).value).toBe(
      '误选动能守恒',
    );
    expect((within(editDialog).getByLabelText('防坑备注（可选）') as HTMLInputElement).value).toBe(
      '初始复盘备注',
    );
    expect(within(editDialog).getByText(/已选：T07/)).toBeTruthy();
    expect(within(editDialog).getByText('当前已保存的原题图片')).toBeTruthy();
    // 排除自身，不应误报“已有其他记录”
    expect(within(editDialog).queryByText(/在错题本中已有其他记录/)).toBeNull();

    // 改挂到 T25 应展示重置进度警告
    await user.type(within(editDialog).getByLabelText('筛选题模型'), 'T25');
    await user.click(within(editDialog).getByRole('button', { name: /T25/ }));
    expect(within(editDialog).getByText(/改挂为 T25 会重置/)).toBeTruthy();

    // 切换关闭并切回新建模式，确认没有任何编辑态残留
    rerender(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, { open: false, editingRecord: null, onClose }),
      ),
    );
    rerender(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, { open: true, editingRecord: null, onClose }),
      ),
    );

    const createDialog = screen.getByRole('dialog', { name: '录入我的错题' });
    expect((within(createDialog).getByLabelText('题目来源（可选）') as HTMLInputElement).value).toBe(
      '',
    );
    expect(within(createDialog).queryByText('当前已保存的原题图片')).toBeNull();
    expect(within(createDialog).getByText('尚未选择')).toBeTruthy();
  });

  it('编辑仅含原图的自有错题时移除图片，直接保存会被校验拦截', async () => {
    const user = userEvent.setup();
    const { CustomWrongDialog, wrongQuestionStore } = await loadDialogModule();
    const imageId = await saveCustomImage(new Blob(['img'], { type: 'image/webp' }), 'img-only-1');
    const imageOnlyRecord = makeCustomRecord({
      id: 'wq-img-only',
      stemText: '',
      imageId,
    });
    wrongQuestionStore.replaceAll([imageOnlyRecord]);

    render(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, {
          open: true,
          editingRecord: imageOnlyRecord,
          onClose: vi.fn(),
        }),
      ),
    );

    const dialog = screen.getByRole('dialog', { name: '编辑自有错题 / 改挂题模型' });
    await user.click(within(dialog).getByRole('button', { name: '移除图片' }));
    await user.click(within(dialog).getByRole('button', { name: '保存修改' }));
    expect(within(dialog).getByRole('alert').textContent).toContain('请至少填写原题题干/关键词');
  });

  it('新建保存成功后展示成功弹窗，关闭重开会回到干净的新建表单', async () => {
    const user = userEvent.setup();
    const { CustomWrongDialog, wrongQuestionStore } = await loadDialogModule();
    wrongQuestionStore.replaceAll([makeCustomRecord({ id: 'wq-existing-t07', templateId: 'T07' })]);

    const onClose = vi.fn();
    const onSaved = vi.fn();
    const { rerender } = render(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, { open: true, onClose, onSaved }),
      ),
    );

    const dialog = screen.getByRole('dialog', { name: '录入我的错题' });
    await user.type(
      within(dialog).getByLabelText('原题题干或物理关键词'),
      '两物体发生完全非弹性碰撞粘在一起共速求动能损失',
    );
    expect(await within(dialog).findByText(/已选：T07/)).toBeTruthy();
    expect(within(dialog).getByText(/题模型 T07 在错题本中已有其他记录/)).toBeTruthy();

    await user.click(within(dialog).getByRole('button', { name: '存入错题本' }));
    expect(await screen.findByRole('dialog', { name: '自有错题已加入错题本' })).toBeTruthy();
    expect(onSaved).toHaveBeenCalledTimes(1);

    // 关闭重开后回到干净的录入表单，而非停留在旧成功弹窗
    rerender(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, { open: false, onClose, onSaved }),
      ),
    );
    rerender(
      createElement(
        MemoryRouter,
        null,
        createElement(CustomWrongDialog, { open: true, onClose, onSaved }),
      ),
    );

    const freshDialog = screen.getByRole('dialog', { name: '录入我的错题' });
    expect(within(freshDialog).getByText('尚未选择')).toBeTruthy();
  });
});
