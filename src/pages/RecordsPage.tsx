import { useState } from 'react';
import { Link } from 'react-router-dom';
import { downloadBackupFile } from '../components/BackupDialog';
import { DemoBadge } from '../components/DemoBadge';
import { ErrorTypeProfile } from '../components/records/ErrorTypeProfile';
import { ModuleMasteryList } from '../components/records/ModuleMasteryList';
import { RecentAttempts } from '../components/records/RecentAttempts';
import { RecurrentHotspots } from '../components/records/RecurrentHotspots';
import { AsideBlock, Marker, PageHeading, WorkbenchPage } from '../components/Workbench';
import { isDemoRecord } from '../data/demoRecords';
import { WRONG_QUESTION_STATUS_DESCRIPTIONS, WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { useNow } from '../hooks/useNow';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useScoreProfile } from '../hooks/useScoreProfile';
import { useScreening } from '../hooks/useScreening';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import {
  recentAttemptEntries,
  reviewPassRate,
  snapshotRecords,
  summarizeErrorTypes,
  summarizeModuleMastery,
  topRecurrentRecords,
} from '../lib/reviewStats';
import type { WrongQuestionStatus } from '../types/wrongQuestion';

const STATUS_ORDER: readonly WrongQuestionStatus[] = [
  'needs_diagnosis',
  'needs_practice',
  'waiting_review',
  'mastered',
];

export function RecordsPage() {
  const { bank, total, moduleCounts } = useQuestionBank();
  const { records, problem } = useWrongQuestions();
  const { passedIds } = useScreening();
  const { band: scoreBand } = useScoreProfile();
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const now = useNow();

  const snapshot = snapshotRecords(records, now);
  const { counts, attempts } = snapshot;

  const passRate = reviewPassRate(records);
  const demoCount = records.filter(isDemoRecord).length;

  const errorProfile = summarizeErrorTypes(records);
  const moduleMastery = summarizeModuleMastery(bank, records, passedIds);
  const recurrentList = topRecurrentRecords(records, 5);
  const recentAttempts = recentAttemptEntries(records, 10);

  const metrics = [
    {
      label: '总复训次数',
      value: String(attempts.practiceTotal),
      note: `答对 ${attempts.practiceCorrect} 次`,
      mark: false,
    },
    {
      label: '总回测次数',
      value: String(attempts.reviewTotal),
      note: `答对 ${attempts.reviewCorrect} 次`,
      mark: false,
    },
    {
      label: '回测通过率',
      value: passRate === null ? '暂无回测' : `${Math.round(passRate * 100)}%`,
      note: passRate === null ? '还没有任何延迟回测记录' : '只统计延迟回测，不含复训',
      mark: passRate !== null,
    },
    {
      label: '错误复发次数',
      value: String(snapshot.recurrenceTotal),
      note: snapshot.recurrenceTotal > 0 ? '回测答错后退回待复训' : '尚未发生回测答错',
      mark: false,
    },
  ] as const;

  function handleQuickExport() {
    const filename = downloadBackupFile(records, passedIds, scoreBand);
    const imageCount = records.filter((item) => Boolean(item.customQuestion?.imageId)).length;
    setBackupNotice(
      `已导出备份文件 ${filename}（含 ${records.length} 条错题与 ${passedIds.length} 道初筛已会${
        imageCount > 0 ? `；其中 ${imageCount} 张原题图片保存在当前浏览器，不含在 JSON 内` : ''
      }）。`,
    );
  }

  return (
    <WorkbenchPage
      aside={
        <>
          <AsideBlock title="统计口径">
            <p>复训与回测分开计数；回测通过率只统计延迟回测，不被复训次数影响。</p>
            <p className="mt-1.5">没有回测时显示「暂无回测」，而不是误导性的 0%。</p>
            <p className="mt-1.5">
              模块掌握率 = （初筛已会 + 错题已掌握）÷ 模块总题数；同模型既初筛已会又录错时按错题状态统计。
            </p>
          </AsideBlock>

          <AsideBlock title="题库分布（演示数据）">
            <div className="mb-2">
              <DemoBadge />
            </div>
            <p>已导入 {total} 道种子题：</p>
            <ul className="mt-1 space-y-1">
              {moduleCounts.map((entry) => (
                <li key={entry.module} className="flex justify-between gap-3">
                  <span>{entry.module}</span>
                  <span className="tabular-nums text-ink/75">{entry.count} 道</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] leading-5 text-ink/40">
              题库为内置演示内容，与你的个人记录分开统计。
            </p>
          </AsideBlock>

          <AsideBlock title="本地数据与备份">
            <p>
              错题记录、初筛已会与尝试历史只保存在当前浏览器。建议考前或换设备前导出 JSON 备份。
            </p>
            <div className="mt-3 flex flex-col items-stretch gap-2">
              <button
                type="button"
                onClick={handleQuickExport}
                disabled={records.length === 0 && passedIds.length === 0}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[14px] font-medium text-ink hover:border-ink hover:bg-mist disabled:cursor-not-allowed disabled:border-ink/15 disabled:bg-ink/5 disabled:text-ink/35"
              >
                导出 JSON 备份
              </button>
              <Link
                to="/wrong"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/20 px-4 text-[14px] text-ink/70 hover:border-ink hover:text-ink"
              >
                去错题本管理与导入 →
              </Link>
            </div>
          </AsideBlock>
        </>
      }
    >
      <PageHeading
        kicker="学习记录 · 薄弱项复盘面板"
        title="学习记录"
        lead={`当前浏览器中共有 ${records.length} 条错题记录、${passedIds.length} 道初筛已会，累计复训 ${attempts.practiceTotal} 次、回测 ${attempts.reviewTotal} 次。`}
        meta={
          <>
            {demoCount > 0 ? (
              <>
                <DemoBadge />
                <span>其中 {demoCount} 条为演示记录</span>
              </>
            ) : (
              <span>数据只保存在这台设备的这个浏览器里</span>
            )}
          </>
        }
      />

      {problem ? (
        <p
          role="alert"
          className="mt-5 border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink"
        >
          {problem}
        </p>
      ) : null}

      {backupNotice ? (
        <p
          role="status"
          className="mt-4 border-l-2 border-ink bg-mark/40 py-2.5 pl-3 pr-3 text-[14px] leading-6 text-ink"
        >
          {backupNotice}
        </p>
      ) : null}

      <dl className="mt-8 grid grid-cols-2 gap-px border border-ink/15 bg-ink/10 sm:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="bg-paper px-4 py-4">
            <dt className="text-[13px] leading-5 text-ink/50">{metric.label}</dt>
            <dd className="mt-1.5 text-[26px] font-semibold leading-none tabular-nums text-ink">
              {metric.mark ? <Marker>{metric.value}</Marker> : metric.value}
            </dd>
            <p className="mt-2 text-[12px] leading-5 text-ink/45">{metric.note}</p>
          </div>
        ))}
      </dl>

      <RecurrentHotspots recurrentList={recurrentList} />

      <ErrorTypeProfile errorProfile={errorProfile} />

      <ModuleMasteryList moduleMastery={moduleMastery} total={total} />

      <section className="mt-9" aria-labelledby="status-distribution">
        <div className="flex items-baseline justify-between border-b border-ink pb-2">
          <h3 id="status-distribution" className="text-base font-semibold">
            错题状态分布
          </h3>
          <p className="text-[13px] text-ink/45">共 {records.length} 条</p>
        </div>
        <ul>
          {STATUS_ORDER.map((status) => (
            <li
              key={status}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-ink/10 py-3"
            >
              <div>
                <p className="text-[15px] leading-6 text-ink/80">
                  {WRONG_QUESTION_STATUS_LABELS[status]}
                </p>
                <p className="text-[12px] leading-5 text-ink/45">
                  {WRONG_QUESTION_STATUS_DESCRIPTIONS[status]}
                </p>
              </div>
              <span className="text-[20px] font-semibold leading-none tabular-nums text-ink">
                {counts[status]}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[12px] leading-5 text-ink/45">
          数量与今日页、错题本一致；「阶段掌握」= 完成 1、3、7、14、30 天五轮延迟回测且全部答对。
        </p>
      </section>

      <RecentAttempts recentAttempts={recentAttempts} recordCount={records.length} />
    </WorkbenchPage>
  );
}
