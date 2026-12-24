import { Link } from 'react-router-dom';
import { DemoBadge } from '../DemoBadge';
import { AsideBlock, Marker } from '../Workbench';
import { WRONG_QUESTION_STATUS_LABELS } from '../../data/labels';
import type { ModuleCount } from '../../hooks/useQuestionBank';
import type { DueBuckets } from '../../lib/reviewSchedule';
import type { WrongQuestionStatus } from '../../types/wrongQuestion';

interface TodayAsideProps {
  readonly isEmpty: boolean;
  readonly total: number;
  readonly passedCount: number;
  readonly due: DueBuckets;
  readonly counts: Readonly<Record<WrongQuestionStatus, number>>;
  readonly moduleCounts: readonly ModuleCount[];
}

/** 今日页右侧栏：新手 3 步引导或今日概览计数、回测规则与题库分布。 */
export function TodayAside({
  isEmpty,
  total,
  passedCount,
  due,
  counts,
  moduleCounts,
}: TodayAsideProps) {
  return (
    <>
      {isEmpty ? (
        <AsideBlock title="3 步上手">
          <ol className="space-y-2">
            <li>
              <span className="font-medium text-ink">1. 点击「开始做题」</span>
              <span className="block text-[12px] leading-5 text-ink/50">
                进入无干扰做题画面，全库 {total} 道题可按模块切换或换题。
              </span>
            </li>
            <li>
              <span className="font-medium text-ink">2. 答对记已会，答错一键录错</span>
              <span className="block text-[12px] leading-5 text-ink/50">
                答错自动带入错选项，一步定位错因后立即变式复训。
              </span>
            </li>
            <li>
              <span className="font-medium text-ink">3. 按 1·3·7·14·30 天回测巩固</span>
              <span className="block text-[12px] leading-5 text-ink/50">
                长周期五轮抽查通过进入「阶段掌握」，考前仍可随时回炉自测。
              </span>
            </li>
          </ol>
          {passedCount > 0 ? (
            <p className="mt-3 border-t border-ink/10 pt-2 text-[13px] text-ink/75">
              当前已会：<Marker>{passedCount}</Marker> / {total} 题
            </p>
          ) : null}
        </AsideBlock>
      ) : (
        <AsideBlock title="今日概览">
          <dl className="space-y-0">
            {[
              { label: '今日到期回测', value: due.dueToday.length, mark: due.dueToday.length > 0 },
              { label: '逾期未回测', value: due.overdue.length, signal: due.overdue.length > 0 },
              { label: WRONG_QUESTION_STATUS_LABELS.needs_diagnosis, value: counts.needs_diagnosis },
              { label: WRONG_QUESTION_STATUS_LABELS.needs_practice, value: counts.needs_practice },
              { label: WRONG_QUESTION_STATUS_LABELS.waiting_review, value: counts.waiting_review },
              { label: WRONG_QUESTION_STATUS_LABELS.mastered, value: counts.mastered },
              ...(passedCount > 0 ? [{ label: '初筛已会', value: passedCount }] : []),
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-baseline justify-between gap-3 border-b border-ink/10 py-1.5 last:border-b-0"
              >
                <dt className={item.signal ? 'text-signal' : undefined}>{item.label}</dt>
                <dd
                  className={`text-[17px] font-semibold tabular-nums ${
                    item.signal ? 'text-signal' : 'text-ink'
                  }`}
                >
                  {item.mark ? <Marker>{item.value}</Marker> : item.value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[12px] leading-5 text-ink/40">
            数量与错题本、学习记录取自同一份本地记录。
          </p>
        </AsideBlock>
      )}

      <AsideBlock title="回测规则">
        <p>相邻回测间隔依次为 1、3、7、14、30 天（前 3 轮短期巩固，后 2 轮长周期抽查）。</p>
        <p className="mt-1.5">回测期间自动隐藏上一次解析；答对进入下一阶段，答错退回「待复训」并累计复发。</p>
        <p className="mt-1.5">全部 5 轮通过后进入「阶段掌握」，考前可随时抽新变式回炉检验。</p>
      </AsideBlock>

      <AsideBlock title="题库（演示数据）">
        <div className="mb-2">
          <DemoBadge />
        </div>
        <p>
          已导入 {total} 道种子题：
          {moduleCounts.map((entry) => `${entry.module} ${entry.count} 道`).join('、')}。
        </p>
        <p className="mt-2">
          <Link to="/bank" className="text-ink">
            <span className="note-underline">打开题模型库</span>
          </Link>
        </p>
      </AsideBlock>
    </>
  );
}
