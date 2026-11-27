import { useState } from 'react';
import { DemoBadge } from '../components/DemoBadge';
import { MathText } from '../components/MathText';
import { QuestionCard } from '../components/QuestionCard';
import { RecordWrongDialog } from '../components/RecordWrongDialog';
import { AsideBlock, PageHeading, WorkbenchPage } from '../components/Workbench';
import { QUESTION_BANK_NOTICE, type PhysicsModule, type QuestionTemplate } from '../types/question';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useWrongQuestions } from '../hooks/useWrongQuestions';

type ModuleFilter = PhysicsModule | '全部';

export function BankPage() {
  const { bank, total, moduleCounts } = useQuestionBank();
  const { records } = useWrongQuestions();
  const [filter, setFilter] = useState<ModuleFilter>('全部');
  const [openId, setOpenId] = useState<string | null>(null);
  const [recordQuestion, setRecordQuestion] = useState<QuestionTemplate | null>(null);
  const [recordOpen, setRecordOpen] = useState(false);

  const filters: readonly ModuleFilter[] = ['全部', ...moduleCounts.map((entry) => entry.module)];
  const visible = bank.filter((question) => filter === '全部' || question.module === filter);
  const recordedCounts = new Map<string, number>();
  for (const record of records) {
    recordedCounts.set(record.templateId, (recordedCounts.get(record.templateId) ?? 0) + 1);
  }

  return (
    <WorkbenchPage
      aside={
        <>
          <AsideBlock title="题库约定">
            <MathText text={QUESTION_BANK_NOTICE} />
          </AsideBlock>

          <AsideBlock title="变式范围">
            <p>
              T01、T02、T08 会在任务真正开始时生成参数化或条件组合变式；其余九道题按原题复训与回测。
            </p>
            <p className="mt-1.5">变式会重新计算题干、选项、答案与解析，不是随机改数字。</p>
          </AsideBlock>

          <AsideBlock title="演示数据">
            <div className="mb-2">
              <DemoBadge />
            </div>
            <p>
              题目、答案与解析来自项目内的种子题文档，不是你的真实错题；录入后会生成保存在当前浏览器的个人记录。
            </p>
          </AsideBlock>
        </>
      }
    >
      <PageHeading
        kicker="题模型库 · 12 道种子题"
        title="题模型库"
        lead="共 12 道高考物理单选模型题。展开任意题目查看题干、选项与解析，并从详情记录「我曾做错这道题」。"
        meta={
          <>
            <DemoBadge />
            <span>{moduleCounts.length} 个模块</span>
            <span>全部为单选题</span>
          </>
        }
      />

      <div
        role="group"
        aria-label="按模块筛选"
        className="mt-7 flex flex-wrap items-center gap-x-6 border-y border-ink/15 py-1"
      >
        {filters.map((item) => {
          const isActive = item === filter;
          const count =
            item === '全部'
              ? total
              : (moduleCounts.find((entry) => entry.module === item)?.count ?? 0);
          return (
            <button
              key={item}
              type="button"
              aria-pressed={isActive}
              onClick={() => setFilter(item)}
              className={`min-h-[44px] text-[15px] hover:text-ink ${
                isActive ? 'text-ink' : 'text-ink/55'
              }`}
            >
              <span className={`note-underline ${isActive ? 'is-current font-semibold' : ''}`}>
                {item}
                <span className="ml-1 align-super text-[11px] text-ink/40">{count}</span>
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-[13px] leading-5 text-ink/45" role="status">
        当前筛选：{filter}，共 {visible.length} 道。
      </p>

      <ul className="mt-4 divide-y divide-ink/10 border-b border-ink/15">
        {visible.map((question) => (
          <li key={question.id}>
            <QuestionCard
              question={question}
              isOpen={openId === question.id}
              onToggle={() => setOpenId(openId === question.id ? null : question.id)}
              recordedCount={recordedCounts.get(question.id) ?? 0}
              onRecordWrong={(target) => {
                setRecordQuestion(target);
                setRecordOpen(true);
              }}
            />
          </li>
        ))}
      </ul>

      {recordQuestion ? (
        <RecordWrongDialog
          question={recordQuestion}
          open={recordOpen}
          onClose={() => setRecordOpen(false)}
        />
      ) : null}

      <p className="mt-4 text-[13px] leading-5 text-ink/45">
        题库内容为演示数据，题目、答案与解析来自项目内文档；T01、T02、T08
        会按种子生成变式，其余题模型按原题复训，延迟回测按 1、3、7 天调度。
      </p>
    </WorkbenchPage>
  );
}