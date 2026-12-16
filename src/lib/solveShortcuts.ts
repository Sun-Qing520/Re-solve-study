import type { OptionId } from '../types/question';

export type SolveShortcutAction =
  | { readonly type: 'select'; readonly optionId: OptionId }
  | { readonly type: 'submit_or_next' }
  | { readonly type: 'next_question' }
  | { readonly type: 'unlock_hint' };

export interface ShortcutKeyEventLike {
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  readonly repeat?: boolean;
  readonly targetTagName?: string;
  readonly targetInputType?: string;
  readonly targetIsContentEditable?: boolean;
}

const OPTION_KEYS: Readonly<Record<string, OptionId>> = {
  a: 'A',
  b: 'B',
  c: 'C',
  d: 'D',
  '1': 'A',
  '2': 'B',
  '3': 'C',
  '4': 'D',
};

const EDITABLE_INPUT_TYPES = new Set([
  'text',
  'search',
  'email',
  'password',
  'number',
  'tel',
  'url',
]);

/**
 * 判断事件目标是否为文本输入/下拉控件，避免在打字或选下拉时误触发刷题快捷键。
 */
export function isEditableTarget(event: ShortcutKeyEventLike): boolean {
  if (event.targetIsContentEditable) {
    return true;
  }
  const tag = event.targetTagName?.toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (tag === 'INPUT') {
    const type = (event.targetInputType ?? 'text').toLowerCase();
    return EDITABLE_INPUT_TYPES.has(type);
  }
  return false;
}

/**
 * 将刷题页面的键盘事件解析为明确动作：
 * - A/B/C/D 或 1/2/3/4：选中对应选项
 * - Enter：提交答案（已提交时推进到下一题）
 * - N：换一题 / 换新变式
 * - H：解锁下一级提示（复训模式）
 */
export function resolveSolveShortcut(event: ShortcutKeyEventLike): SolveShortcutAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) {
    return null;
  }
  if (isEditableTarget(event)) {
    return null;
  }

  if (event.key === 'Enter') {
    return { type: 'submit_or_next' };
  }

  const lower = event.key.toLowerCase();
  const optionId = OPTION_KEYS[lower];
  if (optionId) {
    return { type: 'select', optionId };
  }
  if (lower === 'n') {
    return { type: 'next_question' };
  }
  if (lower === 'h') {
    return { type: 'unlock_hint' };
  }
  return null;
}
