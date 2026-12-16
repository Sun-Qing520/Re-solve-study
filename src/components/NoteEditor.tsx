import { useState } from 'react';
import { MAX_NOTE_LENGTH } from '../lib/reviewFlow';
import type { MutationResult } from '../lib/wrongQuestionStore';

interface NoteEditorProps {
  readonly recordId: string;
  readonly note: string;
  readonly onSave: (note: string) => MutationResult;
  readonly compact?: boolean;
}

/**
 * 错题复盘笔记/防坑口诀内联编辑器：
 * - 默认折叠展示已有笔记，不干扰浏览或做题；
 * - 展开后支持编辑、清空与字数提示，保存即刻写入本地存储。
 */
export function NoteEditor({ recordId, note, onSave, compact = false }: NoteEditorProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note);
  const [error, setError] = useState<string | null>(null);
  const [savedTip, setSavedTip] = useState(false);

  function startEdit() {
    setDraft(note);
    setError(null);
    setSavedTip(false);
    setEditing(true);
  }

  function cancelEdit() {
    setDraft(note);
    setError(null);
    setEditing(false);
  }

  function commitSave() {
    const outcome = onSave(draft);
    if (!outcome.ok) {
      setError(outcome.message ?? '保存笔记失败，请重试。');
      return;
    }
    setError(null);
    setEditing(false);
    setSavedTip(true);
  }

  if (!editing) {
    return (
      <div className={compact ? 'mt-3' : 'mt-2.5'}>
        {note ? (
          <div className="border-l-2 border-ink/35 bg-mark/25 px-3 py-2 text-[14px] leading-6 text-ink/85">
            <span className="mr-1.5 font-kai text-[13px] text-ink/55">复盘笔记：</span>
            <span className="whitespace-pre-wrap">{note}</span>
          </div>
        ) : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={startEdit}
            className="inline-flex min-h-[36px] items-center text-[13px] text-ink/60 hover:text-ink"
          >
            <span className="note-underline">
              {note ? '编辑复盘笔记' : '+ 添加复盘笔记 / 防坑口诀'}
            </span>
          </button>
          {savedTip ? (
            <span role="status" className="text-[12px] text-ink/50">
              已保存
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  const trimmedLength = draft.trim().length;
  const overLimit = trimmedLength > MAX_NOTE_LENGTH;

  return (
    <div className="mt-3 border border-ink/25 bg-mist/40 p-3">
      <label
        htmlFor={`note-editor-${recordId}`}
        className="block font-kai text-[13px] text-ink/65"
      >
        复盘笔记 / 防坑口诀（如：下次先画受力分析图、注意单位换算）
      </label>
      <textarea
        id={`note-editor-${recordId}`}
        rows={3}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          setError(null);
        }}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            commitSave();
          }
        }}
        placeholder="写下这道题最容易踩的坑或解题提醒，留空保存可清空笔记…"
        className="mt-2 block w-full resize-y border border-ink/25 bg-paper px-3 py-2 text-[14px] leading-6 text-ink placeholder:text-ink/35 focus:border-ink"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className={`text-[12px] tabular-nums ${overLimit ? 'text-signal' : 'text-ink/45'}`}>
          {trimmedLength} / {MAX_NOTE_LENGTH} 字（Ctrl+Enter 快捷保存）
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cancelEdit}
            className="inline-flex min-h-[38px] items-center justify-center border border-ink/25 bg-paper px-3 text-[13px] text-ink/75 hover:border-ink hover:text-ink"
          >
            取消
          </button>
          <button
            type="button"
            disabled={overLimit}
            onClick={commitSave}
            className="inline-flex min-h-[38px] items-center justify-center border border-ink bg-ink px-3.5 text-[13px] font-medium text-paper hover:bg-ink/80 disabled:cursor-not-allowed disabled:border-ink/15 disabled:bg-ink/10 disabled:text-ink/35"
          >
            保存笔记
          </button>
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-[13px] text-signal">
          {error}
        </p>
      ) : null}
    </div>
  );
}
