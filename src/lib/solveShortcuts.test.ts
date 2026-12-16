import { describe, expect, it } from 'vitest';
import { resolveSolveShortcut } from './solveShortcuts';

describe('solveShortcuts 刷题键盘快捷键解析', () => {
  it('支持 A-D 与 1-4 映射选项', () => {
    expect(resolveSolveShortcut({ key: 'a' })).toEqual({ type: 'select', optionId: 'A' });
    expect(resolveSolveShortcut({ key: 'B' })).toEqual({ type: 'select', optionId: 'B' });
    expect(resolveSolveShortcut({ key: '3' })).toEqual({ type: 'select', optionId: 'C' });
    expect(resolveSolveShortcut({ key: '4' })).toEqual({ type: 'select', optionId: 'D' });
  });

  it('支持 Enter、N、H 动作键', () => {
    expect(resolveSolveShortcut({ key: 'Enter' })).toEqual({ type: 'submit_or_next' });
    expect(resolveSolveShortcut({ key: 'n' })).toEqual({ type: 'next_question' });
    expect(resolveSolveShortcut({ key: 'H' })).toEqual({ type: 'unlock_hint' });
  });

  it('忽略组合键、长按重复键与输入控件内按键', () => {
    expect(resolveSolveShortcut({ key: 'a', ctrlKey: true })).toBeNull();
    expect(resolveSolveShortcut({ key: 'c', metaKey: true })).toBeNull();
    expect(resolveSolveShortcut({ key: 'n', altKey: true })).toBeNull();
    expect(resolveSolveShortcut({ key: '1', repeat: true })).toBeNull();
    expect(resolveSolveShortcut({ key: 'a', targetTagName: 'TEXTAREA' })).toBeNull();
    expect(resolveSolveShortcut({ key: 'a', targetTagName: 'SELECT' })).toBeNull();
    expect(
      resolveSolveShortcut({ key: 'a', targetTagName: 'INPUT', targetInputType: 'search' }),
    ).toBeNull();
    expect(resolveSolveShortcut({ key: 'a', targetIsContentEditable: true })).toBeNull();
  });

  it('在单选 radio 上仍允许快捷键生效', () => {
    expect(
      resolveSolveShortcut({ key: 'b', targetTagName: 'INPUT', targetInputType: 'radio' }),
    ).toEqual({ type: 'select', optionId: 'B' });
  });
});
