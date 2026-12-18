import { useState } from 'react';
import { Link } from 'react-router-dom';
import { downloadBackupFile } from '../components/BackupDialog';
import { DemoBadge } from '../components/DemoBadge';
import { AsideBlock, Marker, PageHeading, WorkbenchPage } from '../components/Workbench';
import { isDemoRecord } from '../data/demoRecords';
import {
  ERROR_TYPE_LABELS,
  WRONG_QUESTION_STATUS_DESCRIPTIONS,
  WRONG_QUESTION_STATUS_LABELS,
} from '../data/labels';
import { findQuestionById } from '../data/questions';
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
import { variantModeLabel } from '../lib/variantFlow';
import type { AttemptKind, WrongQuestionStatus } from '../types/wrongQuestion';

const STATUS_ORDER: readonly WrongQuestionStatus[] = [
  'needs_diagnosis',
  'needs_practice',
  'waiting_review',
  'mastered',
];

const ATTEMPT_KIND_LABELS: Record<AttemptKind, string> = {
  practice: '复训',
  review: '延迟回测',
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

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

      {/* 薄弱项复盘 1：高频复发清单（有复发才显示，考前最优先盯防） */}
      {recurrentList.length > 0 ? (
        <section className="mt-9" aria-labelledby="recurrent-hotspots">
          <div className="flex items-baseline justify-between border-b border-ink pb-2">
            <h3 id="recurrent-hotspots" className="text-base font-semibold">
              高频复发 · 考前重点盯防
            </h3>
            <p className="text-[13px] text-signal">共 {recurrentList.length} 道曾回测答错</p>
          </div>
          <ul>
            {recurrentList.map((record) => {
              const question = findQuestionById(record.templateId);
              if (!question) {
                return null;
              }
              return (
                <li
                  key={record.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] leading-6 text-ink">
                      <span className="mr-2 font-mono text-[13px] text-ink/45">{question.id}</span>
                      <span className="font-medium">{question.title}</span>
                      {record.customQuestion ? (
                        <span className="ml-2 border border-ink/35 bg-mark/60 px-1.5 py-0.5 text-[11px] font-medium text-ink">
                          自有错题
                          {record.customQuestion.sourceLabel
                            ? ` · ${record.customQuestion.sourceLabel}`
                            : ''}
                        </span>
                      ) : null}
                      <span className="ml-2 text-[13px] font-semibold text-signal">
                        复发 {record.recurrenceCount} 次
                      </span>
                    </p>
                    <p className="mt-0.5 text-[13px] leading-5 text-ink/50">
                      {question.module}
                      {record.selfReportedErrorType
                        ? ` · 错因：${ERROR_TYPE_LABELS[record.selfReportedErrorType]}`
                        : ' · 尚未定位错因'}
                      {` · 当前 ${WRONG_QUESTION_STATUS_LABELS[record.status]}`}
                    </p>
                  </div>
                  <Link
                    to={`/practice/${record.id}`}
                    className="inline-flex min-h-[44px] shrink-0 items-center text-[14px] font-medium text-ink"
                  >
                    <span className="note-underline">立即复盘 →</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {/* 薄弱项复盘 2：6 大错因画像 */}
      <section className="mt-9" aria-labelledby="error-type-profile">
        <div className="flex items-baseline justify-between border-b border-ink pb-2">
          <h3 id="error-type-profile" className="text-base font-semibold">
            错因画像
          </h3>
          <p className="text-[13px] text-ink/45">
            已定位 {errorProfile.diagnosedCount} 条
            {errorProfile.undiagnosedCount > 0 ? ` · 待定位 ${errorProfile.undiagnosedCount} 条` : ''}
          </p>
        </div>

        {errorProfile.diagnosedCount === 0 ? (
          <div className="border-b border-ink/10 py-4 text-[14px] leading-6 text-ink/55">
            <p>还没有完成错因定位的记录。定位错因后，这里会自动统计你最常踩的物理坑点。</p>
            {errorProfile.undiagnosedCount > 0 ? (
              <Link
                to="/wrong?filter=needs_diagnosis"
                className="mt-2 inline-flex min-h-[44px] items-center text-[14px] font-medium text-ink"
              >
                <span className="note-underline">
                  去定位 {errorProfile.undiagnosedCount} 条待定位错题 →
                </span>
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            {errorProfile.topErrorType ? (
              <p className="mt-3 text-[14px] leading-6 text-ink/75">
                当前最高频错因：
                <Marker>{ERROR_TYPE_LABELS[errorProfile.topErrorType]}</Marker>
                ，建议复训与考前审题时优先核对这一项。
              </p>
            ) : null}
            <ul className="mt-2">
              {errorProfile.items.map((item) => {
                const percent = Math.round(item.share * 100);
                const isTop = item.errorType === errorProfile.topErrorType && item.count > 0;
                return (
                  <li key={item.errorType} className="border-b border-ink/10 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span
                        className={`text-[15px] ${
                          item.count > 0 ? 'font-medium text-ink' : 'text-ink/40'
                        }`}
                      >
                        {ERROR_TYPE_LABELS[item.errorType]}
                        {isTop ? (
                          <span className="ml-2 bg-mark px-1.5 py-0.5 text-[11px] font-normal text-ink">
                            高频
                          </span>
                        ) : null}
                      </span>
                      <span className="text-[13px] tabular-nums text-ink/65">
                        {item.count} 条（{percent}%）
                        {item.activeCount > 0 ? ` · 未掌握 ${item.activeCount}` : ''}
                        {item.recurrenceTotal > 0 ? (
                          <span className="ml-1.5 text-signal">复发 {item.recurrenceTotal} 次</span>
                        ) : null}
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-full bg-mist"
                    >
                      <div
                        className={`h-full ${isTop ? 'bg-ink' : 'bg-ink/45'}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {/* 薄弱项复盘 3：5 大物理模块掌握度 */}
      <section className="mt-9" aria-labelledby="module-mastery">
        <div className="flex items-baseline justify-between border-b border-ink pb-2">
          <h3 id="module-mastery" className="text-base font-semibold">
            物理模块掌握度
          </h3>
          <p className="text-[13px] text-ink/45">覆盖全库 {total} 道题模型</p>
        </div>
        <ul>
          {moduleMastery.map((entry) => {
            const masteryPct = Math.round(entry.masteryRate * 100);
            const passedTotal = entry.screenedPassed + entry.masteredWrong;
            return (
              <li key={entry.module} className="border-b border-ink/10 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-[15px] font-semibold text-ink">{entry.module}</span>
                    <span className="text-[13px] tabular-nums text-ink/55">
                      已会/已掌握 {passedTotal}/{entry.bankTotal}（{masteryPct}%）
                    </span>
                    {entry.recurrenceTotal > 0 ? (
                      <span className="text-[12px] font-medium text-signal">
                        复发 {entry.recurrenceTotal} 次
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[13px]">
                    {entry.wrongRecordCount > 0 ? (
                      <Link
                        to={`/wrong?module=${encodeURIComponent(entry.module)}`}
                        className="text-ink/75 hover:text-ink"
                      >
                        <span className="note-underline">看错题（{entry.wrongRecordCount}）</span>
                      </Link>
                    ) : null}
                    {entry.unscreened > 0 ? (
                      <Link
                        to={`/screen?module=${encodeURIComponent(entry.module)}`}
                        className="text-ink/60 hover:text-ink"
                      >
                        <span className="note-underline">去摸底（余 {entry.unscreened}）</span>
                      </Link>
                    ) : null}
                  </div>
                </div>
                <div aria-hidden="true" className="mt-2 h-1.5 w-full bg-mist">
                  <div className="h-full bg-ink" style={{ width: `${masteryPct}%` }} />
                </div>
                <p className="mt-2 text-[12px] leading-5 text-ink/50">
                  初筛已会 {entry.screenedPassed} · 错题已掌握 {entry.masteredWrong} · 攻克中{' '}
                  {entry.inProgressWrong} · 未筛查 {entry.unscreened}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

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

      <section className="mt-9" aria-labelledby="recent-attempts">
        <div className="flex items-baseline justify-between border-b border-ink pb-2">
          <h3 id="recent-attempts" className="text-base font-semibold">
            每道题最近的尝试记录
          </h3>
          <p className="text-[13px] text-ink/45">最近 {recentAttempts.length} 条</p>
        </div>
        {recentAttempts.length === 0 ? (
          <p className="border-b border-ink/10 py-4 text-[15px] leading-7 text-ink/55">
            还没有作答记录。完成一次复训后，这里会出现每道题最近一次作答。
          </p>
        ) : (
          <ul>
            {recentAttempts.map(({ record, attempt }) => {
              const question = findQuestionById(record.templateId);
              if (!question) {
                return null;
              }
              return (
                <li key={record.id} className="border-b border-ink/10 py-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5">
                    <span className="font-medium text-ink/75">
                      {ATTEMPT_KIND_LABELS[attempt.kind]}·
                      {variantModeLabel(attempt.variant, attempt.kind)}
                    </span>
                    <span className={attempt.isCorrect ? 'text-ink/55' : 'text-signal'}>
                      {attempt.isCorrect ? '✓ 答对' : '× 答错'}
                    </span>
                    <span className="text-ink/40">{formatTime(attempt.answeredAt)}</span>
                    {isDemoRecord(record) ? (
                      <span className="text-[12px] text-ink/35">演示记录</span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[15px] leading-6 text-ink">
                    <span className="mr-2 font-mono text-[13px] text-ink/40">{question.id}</span>
                    {question.title}
                    {record.customQuestion ? (
                      <span className="ml-2 border border-ink/35 bg-mark/60 px-1.5 py-0.5 text-[11px] font-medium text-ink">
                        自有错题
                        {record.customQuestion.sourceLabel
                          ? ` · ${record.customQuestion.sourceLabel}`
                          : ''}
                      </span>
                    ) : null}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-6 text-ink/50">
                    <span>选 {attempt.selectedOptionId}</span>
                    <span>当前 {WRONG_QUESTION_STATUS_LABELS[record.status]}</span>
                    <span>累计尝试 {record.attempts.length} 次</span>
                    <Link to={`/practice/${record.id}`} className="text-ink/65 hover:text-ink">
                      <span className="note-underline">查看这道题</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {records.length === 0 ? (
            <>
              <Link
                to="/bank"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
              >
                去题模型库选第一道题 →
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                回今日页一键体验
              </Link>
            </>
          ) : (
            <Link
              to="/wrong"
              className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
            >
              去错题本处理
            </Link>
          )}
        </div>
      </section>
    </WorkbenchPage>
  );
}
