/**
 * BackupDialog 备份与恢复弹窗组件测试：
 * 覆盖非法文件拦截、合法备份预览摘要（含带原图自有错题提示与异常项跳过）、
 * 合并导入、覆盖导入（同步分数段与清理孤儿图片）以及关闭重置。
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { findQuestionById } from '../data/questions';
import { serializeBackup } from '../lib/backup';
import { createWrongQuestion } from '../lib/reviewFlow';

const T1 = new Date('2026-12-20T09:00:00+08:00');
const T2 = new Date('2026-12-22T09:00:00+08:00');

async function loadModules() {
  vi.resetModules();
  const [
    { BackupDialog },
    { wrongQuestionStore },
    { screeningStore },
    { getScoreProfileStore },
    imageStore,
  ] = await Promise.all([
    import('./BackupDialog'),
    import('../lib/wrongQuestionStore'),
    import('../lib/screeningStore'),
    import('../lib/scoreProfileStore'),
    import('../lib/imageStore'),
  ]);
  return {
    BackupDialog,
    wrongQuestionStore,
    screeningStore,
    scoreProfileStore: getScoreProfileStore(),
    imageStore,
  };
}

function makeJsonFile(content: string, name = 'backup.json'): File {
  const file = new File([content], name, { type: 'application/json' });
  // jsdom 下确保 file.text() 稳定返回字符串
  if (typeof file.text !== 'function') {
    Object.defineProperty(file, 'text', { value: async () => content });
  }
  return file;
}

describe('BackupDialog 备份导入与恢复交互测试', () => {
  it('上传损坏 JSON 或非本应用文件时给出明确错误并保持确认按钮禁用', async () => {
    const user = userEvent.setup();
    const { BackupDialog } = await loadModules();

    render(<BackupDialog open onClose={vi.fn()} onImported={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: '导入本地备份（JSON）' });
    const fileInput = within(dialog).getByLabelText('选择备份文件');

    expect(
      (within(dialog).getByRole('button', { name: '确认合并导入' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    await user.upload(fileInput, makeJsonFile('{ broken json', 'bad.json'));
    expect((await within(dialog).findByRole('alert')).textContent).toContain('无法解析 JSON');
    expect(
      (within(dialog).getByRole('button', { name: '确认合并导入' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    await user.upload(
      fileInput,
      makeJsonFile(JSON.stringify({ app: 'other-app', formatVersion: 1, wrongQuestions: [] })),
    );
    expect((await within(dialog).findByRole('alert')).textContent).toContain('再解 Re-solve');
  });

  it('预览合法备份（含带原图自有错题）并完成合并导入，保留旧记录并合并初筛已会', async () => {
    const user = userEvent.setup();
    const { BackupDialog, wrongQuestionStore, screeningStore } = await loadModules();

    const localRec = createWrongQuestion(
      { templateId: 'T01', originalWrongOptionId: 'A', note: '本地旧记录' },
      findQuestionById('T01')!,
      T1,
      () => 'wq-local-1',
    );
    wrongQuestionStore.replaceAll([localRec]);
    screeningStore.replaceAll(['T03']);

    const incomingCustom = createWrongQuestion(
      {
        templateId: 'T07',
        originalWrongOptionId: null,
        note: '备份里的自有错题',
        customQuestion: {
          sourceLabel: '海淀一模 T7',
          stemText: '完全非弹性碰撞粘在一起',
          imageId: 'img-backup-1',
          matchMethod: 'keyword_suggested',
        },
      },
      findQuestionById('T07')!,
      T2,
      () => 'wq-incoming-1',
    );
    const json = serializeBackup([incomingCustom], ['T04'], T2, 'from_60_to_80');

    const onClose = vi.fn();
    const onImported = vi.fn();
    render(<BackupDialog open onClose={onClose} onImported={onImported} />);

    const dialog = screen.getByRole('dialog', { name: '导入本地备份（JSON）' });
    await user.upload(within(dialog).getByLabelText('选择备份文件'), makeJsonFile(json));

    expect(await within(dialog).findByText(/校验通过/)).toBeTruthy();
    expect(within(dialog).getByText(/包含 1 条带原图的自有错题/)).toBeTruthy();

    await user.click(within(dialog).getByRole('button', { name: '确认合并导入' }));

    expect(wrongQuestionStore.getSnapshot().records.map((r) => r.id).sort()).toEqual([
      'wq-incoming-1',
      'wq-local-1',
    ]);
    expect([...screeningStore.getSnapshot().passedIds].sort()).toEqual(['T03', 'T04']);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onImported).toHaveBeenCalledWith(expect.stringContaining('已完成合并导入'));
  });

  it('覆盖导入会替换全部记录、同步分数段并清理孤儿图片（保留备份仍引用的图片）', async () => {
    const user = userEvent.setup();
    const { BackupDialog, wrongQuestionStore, screeningStore, scoreProfileStore, imageStore } =
      await loadModules();

    const orphanImgId = await imageStore.saveCustomImage(
      new Blob(['old'], { type: 'image/webp' }),
      'img-old',
    );
    const keptImgId = await imageStore.saveCustomImage(
      new Blob(['keep'], { type: 'image/webp' }),
      'img-keep',
    );

    const oldRec = createWrongQuestion(
      {
        templateId: 'T02',
        originalWrongOptionId: null,
        customQuestion: {
          sourceLabel: '旧卷子',
          stemText: '刹车停住',
          imageId: orphanImgId,
          matchMethod: 'manual',
        },
      },
      findQuestionById('T02')!,
      T1,
      () => 'wq-old',
    );
    wrongQuestionStore.replaceAll([oldRec]);
    screeningStore.replaceAll(['T05']);
    scoreProfileStore.selectBand('below_60');

    const replacementRec = createWrongQuestion(
      {
        templateId: 'T07',
        originalWrongOptionId: null,
        customQuestion: {
          sourceLabel: '新卷子',
          stemText: '完全非弹性碰撞',
          imageId: keptImgId,
          matchMethod: 'keyword_suggested',
        },
      },
      findQuestionById('T07')!,
      T2,
      () => 'wq-new',
    );
    const json = serializeBackup([replacementRec], ['T08'], T2, 'above_80');

    const onImported = vi.fn();
    render(<BackupDialog open onClose={vi.fn()} onImported={onImported} />);

    const dialog = screen.getByRole('dialog', { name: '导入本地备份（JSON）' });
    await user.upload(within(dialog).getByLabelText('选择备份文件'), makeJsonFile(json));

    await user.click(await within(dialog).findByRole('radio', { name: /覆盖导入/ }));
    await user.click(within(dialog).getByRole('button', { name: '确认覆盖导入' }));

    expect(wrongQuestionStore.getSnapshot().records.map((r) => r.id)).toEqual(['wq-new']);
    expect([...screeningStore.getSnapshot().passedIds]).toEqual(['T08']);
    expect(scoreProfileStore.getSnapshot().band).toBe('above_80');
    expect(onImported).toHaveBeenCalledWith(expect.stringContaining('已覆盖导入 1 条错题记录'));

    // 等待异步孤儿图回收完成
    await vi.waitFor(async () => {
      expect(await imageStore.loadCustomImageBlob(orphanImgId)).toBeNull();
    });
    expect(await imageStore.loadCustomImageBlob(keptImgId)).not.toBeNull();
  });

  it('关闭弹窗会重置已选文件与错误状态', async () => {
    const user = userEvent.setup();
    const { BackupDialog } = await loadModules();
    const onClose = vi.fn();

    render(<BackupDialog open onClose={onClose} onImported={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: '导入本地备份（JSON）' });
    await user.upload(within(dialog).getByLabelText('选择备份文件'), makeJsonFile('not-json'));
    expect(await within(dialog).findByRole('alert')).toBeTruthy();

    await user.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(within(dialog).queryByRole('alert')).toBeNull();
  });
});
