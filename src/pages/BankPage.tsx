import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DemoBadge } from '../components/DemoBadge';
import { MathText } from '../components/MathText';
import { QuestionCard } from '../components/QuestionCard';
import { RecordWrongDialog } from '../components/RecordWrongDialog';
import { TrialVariantDialog } from '../components/TrialVariantDialog';
import { AsideBlock, PageHeading, WorkbenchPage } from '../components/Workbench';
import { ERROR_TYPE_LABELS } from '../data/labels';
import {
  DIFFICULTY_LABELS,
  QUESTION_DIFFICULTIES,
  type QuestionDifficulty,
} from '../types/difficulty';
import { ERROR_TYPES, QUESTION_BANK_NOTICE, type ErrorType, type PhysicsModule, type QuestionTemplate } from '../types/question';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useScoreProfile } from '../hooks/useScoreProfile';
import { useScreening } from '../hooks/useScreening';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { filterQuestionBank, variantCoverage } from '../lib/questionFilter';
import { isVariantTemplateId } from '../lib/variants/index';

type ModuleFilter = PhysicsModule | '全部';
type ErrorFilter = ErrorType | '全部';
type DifficultyFilter = QuestionDifficulty | '全部';

export function BankPage() {
  const { bank, total, moduleCounts } = useQuestionBank();
  const { targetDifficulty } = useScoreProfile();
  const { records } = useWrongQuestions();
  const { passedSet, passedCount } = useScreening();
  const [searchParams] = useSearchParams();
  const requestedOpen = searchParams.get('open');
  const initialOpen =
    requestedOpen && bank.some((item) => item.id === requestedOpen)
      ? requestedOpen
      : (bank[0]?.id ?? null);
  const [filter, setFilter] = useState<ModuleFilter>('全部');
  const [keyword, setKeyword] = useState('');
  const [errorFilter, setErrorFilter] = useState<ErrorFilter>('全部');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>(
    requestedOpen ? '全部' : (targetDifficulty ?? '全部'),
  );
  const [diagramOnly, setDiagramOnly] = useState(false);

  useEffect(() => {
    if (!requestedOpen) {
      setDifficultyFilter(targetDifficulty ?? '全部');
    }
  }, [targetDifficulty, requestedOpen]);
  const [openId, setOpenId] = useState<string | null>(initialOpen);
  const [recordQuestion, setRecordQuestion] = useState<QuestionTemplate | null>(null);
  const [recordOpen, setRecordOpen] = useState(false);
  const [trialQuestion, setTrialQuestion] = useState<QuestionTemplate | null>(null);
  const [trialOpen, setTrialOpen] = useState(false);

  const filters: readonly ModuleFilter[] = ['全部', ...moduleCounts.map((entry) => entry.module)];
  const visible = useMemo(
    () =>
      filterQuestionBank(bank, {
        module: filter,
        keyword,
        errorType: errorFilter,
        difficulty: difficultyFilter,
        diagramOnly,
      }),
    [bank, filter, keyword, errorFilter, difficultyFilter, diagramOnly],
  );
  const diagramCount = useMemo(() => bank.filter((q) => Boolean(q.diagram)).length, [bank]);
  const coverage = useMemo(() => variantCoverage(bank, isVariantTemplateId), [bank]);

  const recordedCounts = new Map<string, number>();
  for (const record of records) {
    recordedCounts.set(record.templateId, (recordedCounts.get(record.templateId) ?? 0) + 1);
  }

  const filterSummary = [
    filter,
    difficultyFilter !== '全部' ? `${DIFFICULTY_LABELS[difficultyFilter]}难度` : null,
    errorFilter !== '全部' ? ERROR_TYPE_LABELS[errorFilter] : null,
    diagramOnly ? '仅图片题' : null,
    keyword.trim() !== '' ? `关键词「${keyword.trim()}」` : null,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');

  return (
    <WorkbenchPage
      aside={
        <>
          <AsideBlock title="题库约定">
            <MathText text={QUESTION_BANK_NOTICE} />
          </AsideBlock>

          <AsideBlock title="变式范围">
            <p>
              {coverage.supportedCount === total
                ? `全部 ${total} 道题模型均已接入变式引擎，会在任务真正开始时生成参数化或条件组合变式。`
                : `已接入 ${coverage.supportedCount}/${total} 道变式引擎，其余暂按原题作答。`}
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
        kicker={`题模型库 · ${total} 道种子题`}
        title="题模型库"
        lead={`共 ${total} 道高考物理单选模型题，已全部接入变式引擎。展开任意题目查看题干、选项与解析，可记录「我曾做错这道题」或「试练一道变式」。`}
        meta={
          <>
            <DemoBadge />
            <span>{moduleCounts.length} 个模块</span>
            <span>全部为单选题</span>
            {passedCount > 0 ? <span>初筛已会 {passedCount}/{total} 题</span> : null}
          </>
        }
      />

      {records.length === 0 ? (
        <p className="mt-5 border-l-2 border-ink bg-mark/40 py-2 pl-3 pr-3 text-[14px] leading-6 text-ink">
          已为你展开第一道题：想先热身请点<strong>「试练一道变式」</strong>（不记错题）；确实做错过就点
          <strong>「我曾做错这道题」</strong>开始复训闭环。
        </p>
      ) : null}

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

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex min-h-[44px] flex-1 items-center gap-2 border border-ink/25 bg-paper px-3">
          <span className="font-kai text-[13px] text-ink/50">搜索</span>
          <input
            type="search"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="按题号、标题或知识点过滤"
            aria-label="按题号、标题或知识点搜索题模型"
            className="min-w-0 flex-1 bg-transparent text-[15px] leading-6 text-ink placeholder:text-ink/35 focus:outline-none"
          />
        </label>
        <label className="flex min-h-[44px] items-center gap-2 border border-ink/25 bg-paper px-3">
          <span className="font-kai text-[13px] text-ink/50">难度</span>
          <select
            value={difficultyFilter}
            onChange={(event) => setDifficultyFilter(event.target.value as DifficultyFilter)}
            aria-label="按难度筛选题模型"
            className="min-h-[44px] bg-transparent text-[15px] leading-6 text-ink focus:outline-none"
          >
            <option value="全部">全部难度</option>
            {QUESTION_DIFFICULTIES.map((diff) => (
              <option key={diff} value={diff}>
                {DIFFICULTY_LABELS[diff]}题
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-[44px] items-center gap-2 border border-ink/25 bg-paper px-3">
          <span className="font-kai text-[13px] text-ink/50">错因</span>
          <select
            value={errorFilter}
            onChange={(event) => setErrorFilter(event.target.value as ErrorFilter)}
            aria-label="按错因类型筛选题模型"
            className="min-h-[44px] bg-transparent text-[15px] leading-6 text-ink focus:outline-none"
          >
            <option value="全部">全部错因</option>
            {ERROR_TYPES.map((errorType) => (
              <option key={errorType} value={errorType}>
                {ERROR_TYPE_LABELS[errorType]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-pressed={diagramOnly}
          onClick={() => setDiagramOnly((prev) => !prev)}
          className={`inline-flex min-h-[44px] shrink-0 items-center justify-center border px-3 text-[14px] ${
            diagramOnly
              ? 'border-ink bg-ink font-medium text-paper'
              : 'border-ink/25 bg-paper text-ink/75 hover:border-ink hover:text-ink'
          }`}
        >
          只看图片题（{diagramCount}）
        </button>
      </div>

      <p className="mt-2 text-[13px] leading-5 text-ink/45" role="status">
        当前筛选：{filterSummary}，共 {visible.length} 道。
      </p>

      {visible.length === 0 ? (
        <p className="mt-4 border-l-2 border-ink/30 py-2 pl-3 text-[15px] leading-7 text-ink/70">
          没有符合条件的题模型，请调整模块、错因或关键词。
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-ink/10 border-b border-ink/15">
          {visible.map((question) => (
            <li key={question.id}>
              <QuestionCard
                question={question}
                isOpen={openId === question.id}
                onToggle={() => setOpenId(openId === question.id ? null : question.id)}
                recordedCount={recordedCounts.get(question.id) ?? 0}
                screenedPassed={passedSet.has(question.id)}
                variantSupported={isVariantTemplateId(question.id)}
                onRecordWrong={(target) => {
                  setRecordQuestion(target);
                  setRecordOpen(true);
                }}
                onTrialVariant={(target) => {
                  setTrialQuestion(target);
                  setTrialOpen(true);
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {recordQuestion ? (
        <RecordWrongDialog
          question={recordQuestion}
          open={recordOpen}
          onClose={() => setRecordOpen(false)}
        />
      ) : null}

      {trialQuestion ? (
        <TrialVariantDialog
          question={trialQuestion}
          open={trialOpen}
          onClose={() => setTrialOpen(false)}
          onRecordWrong={(target) => {
            setTrialOpen(false);
            setRecordQuestion(target);
            setRecordOpen(true);
          }}
        />
      ) : null}

      <p className="mt-4 text-[13px] leading-5 text-ink/45">
        题库内容为演示数据，题目、答案与解析来自项目内文档；全部题模型按种子生成变式，延迟回测按 1、3、7 天调度。
      </p>
    </WorkbenchPage>
  );
}