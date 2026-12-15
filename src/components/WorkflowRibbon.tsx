import { Link } from 'react-router-dom';
import type { WorkflowStageItem } from '../lib/onboarding';
import type { WrongQuestionStatus } from '../types/wrongQuestion';

interface OverviewRibbonProps {
  readonly mode: 'overview';
  readonly stages: readonly WorkflowStageItem[];
  readonly empty?: boolean;
}

interface RecordRibbonProps {
  readonly mode: 'record';
  readonly currentStatus: WrongQuestionStatus;
  readonly reviewStage?: number;
}

type WorkflowRibbonProps = OverviewRibbonProps | RecordRibbonProps;

const RECORD_STEPS: readonly {
  readonly step: 1 | 2 | 3 | 4;
  readonly status: WrongQuestionStatus;
  readonly label: string;
  readonly caption: string;
}[] = [
  { step: 1, status: 'needs_diagnosis', label: '定位错因', caption: '确认失分原因' },
  { step: 2, status: 'needs_practice', label: '变式复训', caption: '新题独立做对' },
  { step: 3, status: 'waiting_review', label: '延迟回测', caption: '1 · 3 · 7 天检验' },
  { step: 4, status: 'mastered', label: '确认掌握', caption: '三次回测通过' },
];

const STATUS_INDEX: Record<WrongQuestionStatus, number> = {
  needs_diagnosis: 0,
  needs_practice: 1,
  waiting_review: 2,
  mastered: 3,
};

/**
 * 四步错题闭环指示条：
 * - overview 模式：首页展示每步含义与实时数量，点击直达错题本对应筛选；
 * - record 模式：练习页标出当前错题处于闭环第几步，让用户清楚「为何做这一步、做完去哪」。
 */
export function WorkflowRibbon(props: WorkflowRibbonProps) {
  if (props.mode === 'record') {
    const activeIdx = STATUS_INDEX[props.currentStatus];
    return (
      <nav aria-label="错题复训流程进度" className="mt-5">
        <ol className="grid grid-cols-2 gap-px border border-ink/15 bg-ink/10 sm:grid-cols-4">
          {RECORD_STEPS.map((item, idx) => {
            const isCurrent = idx === activeIdx;
            const isDone = idx < activeIdx;
            const caption =
              item.status === 'waiting_review' && isCurrent && props.reviewStage !== undefined
                ? `进行至第 ${props.reviewStage + 1}/3 次`
                : item.caption;
            return (
              <li
                key={item.status}
                aria-current={isCurrent ? 'step' : undefined}
                className={`px-3 py-2.5 ${
                  isCurrent ? 'bg-mark/70' : isDone ? 'bg-mist/50' : 'bg-paper'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-[12px] leading-4">
                  <span
                    className={`font-mono ${
                      isCurrent ? 'font-semibold text-ink' : 'text-ink/40'
                    }`}
                  >
                    {isDone ? '✓' : `0${item.step}`}
                  </span>
                  {isCurrent ? (
                    <span className="font-semibold text-signal">当前步骤</span>
                  ) : isDone ? (
                    <span className="text-ink/45">已完成</span>
                  ) : null}
                </div>
                <p
                  className={`mt-1 text-[14px] leading-5 ${
                    isCurrent ? 'font-semibold text-ink' : isDone ? 'text-ink/65' : 'text-ink/50'
                  }`}
                >
                  {item.label}
                </p>
                <p className="mt-0.5 text-[12px] leading-4 text-ink/45">{caption}</p>
              </li>
            );
          })}
        </ol>
      </nav>
    );
  }

  return (
    <nav aria-label="错题复训四步闭环" className="mt-6">
      <ol className="grid grid-cols-2 gap-px border border-ink/15 bg-ink/10 sm:grid-cols-4">
        {props.stages.map((stage) => {
          const isStarterStep = props.empty && stage.step === 1;
          const content = (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-[12px] text-ink/40">0{stage.step}</span>
                {props.empty ? (
                  isStarterStep ? (
                    <span className="bg-mark px-1 text-[11px] font-semibold text-ink">从这里开始</span>
                  ) : null
                ) : (
                  <span
                    className={`text-[18px] font-semibold leading-none tabular-nums ${
                      stage.urgent ? 'text-signal' : 'text-ink'
                    }`}
                  >
                    {stage.count}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[14px] font-medium leading-5 text-ink">{stage.label}</p>
              <p className="mt-0.5 text-[12px] leading-4 text-ink/50">{stage.shortHint}</p>
            </>
          );

          return (
            <li key={stage.status} className="bg-paper">
              {props.empty ? (
                <div className={`h-full px-3 py-3 ${isStarterStep ? 'bg-mist/50' : ''}`}>
                  {content}
                </div>
              ) : (
                <Link
                  to={stage.to}
                  className="block h-full px-3 py-3 hover:bg-mist/70 focus-visible:bg-mist/70"
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
