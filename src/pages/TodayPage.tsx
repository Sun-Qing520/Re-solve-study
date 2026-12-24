import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { CustomWrongDialog } from '../components/CustomWrongDialog';
import { Modal } from '../components/Modal';
import { TodayAside } from '../components/today/TodayAside';
import { TodayEmptySection } from '../components/today/TodayEmptySection';
import { formatDueTime, TodayTaskSections } from '../components/today/TodayTaskSections';
import { WorkflowRibbon } from '../components/WorkflowRibbon';
import { PageHeading, WorkbenchPage } from '../components/Workbench';
import { createDemoRecords, isDemoRecord } from '../data/demoRecords';
import { findQuestionById } from '../data/questions';
import { useNow } from '../hooks/useNow';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useScoreProfile } from '../hooks/useScoreProfile';
import { useScreening } from '../hooks/useScreening';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { collectReferencedImageIds, pruneUnusedCustomImages } from '../lib/imageStore';
import { listActionableTasks, workflowStages } from '../lib/onboarding';
import { snapshotRecords } from '../lib/reviewStats';

const DEMO_RECORD_COUNT = createDemoRecords(new Date()).length;

export function TodayPage() {
  const navigate = useNavigate();
  const { bank, total, moduleCounts } = useQuestionBank();
  const { bandConfig, targetDifficulty, store: scoreStore } = useScoreProfile();
  const { records, store } = useWrongQuestions();
  const matchedTotal = targetDifficulty
    ? bank.filter((q) => q.difficulty === targetDifficulty).length
    : total;
  const { passedCount } = useScreening();
  const now = useNow();
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const [introOpen, setIntroOpen] = useState(false);
  const [customEntryOpen, setCustomEntryOpen] = useState(false);

  const snapshot = snapshotRecords(records, now);
  const { due, counts } = snapshot;
  const tasks = listActionableTasks(records, now);
  const primaryTask = tasks[0] ?? null;
  const remainingTasks = tasks.slice(1);
  const stages = workflowStages(records, now);
  const demoCount = records.filter(isDemoRecord).length;
  const masteredRecords = records.filter((record) => record.status === 'mastered');

  function startMasteredRecheck() {
    if (masteredRecords.length === 0) {
      return;
    }
    const oldest = [...masteredRecords].sort(
      (a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime(),
    )[0];
    if (oldest) {
      navigate(`/practice/${oldest.id}?recheck=1`);
    }
  }

  const nextUpcoming = due.upcoming[0];
  const nextUpcomingQuestion = nextUpcoming ? findQuestionById(nextUpcoming.templateId) : undefined;
  const dateLabel = now.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });

  const actionableCount = due.actionable.length;
  const pendingCount = counts.needs_diagnosis + counts.needs_practice;
  const isEmpty = records.length === 0;

  const lead = isEmpty
    ? '点击「开始做题」进入纯净做题画面：答对自动记为已会并换下一题，答错一键记入错题本并开始 1·3·7·14·30 天长周期变式回测。'
    : actionableCount > 0
      ? `现在先完成 ${actionableCount} 条到期回测。点下方主按钮直接开始，回测期间自动隐藏上次解析，答对进入下一阶段，答错退回待复训。`
      : pendingCount > 0
        ? `今天没有到期回测，还有 ${pendingCount} 条错题待定位或待复训。点下方主按钮即可继续。`
        : nextUpcoming
          ? `今天的任务已经清空。下一次回测在 ${formatDueTime(nextUpcoming.dueAt)}。`
          : '今天的任务已经清空，所有回测都已按 1、3、7、14、30 天长周期完成。';

  function loadDemoDirectly() {
    const result = store.loadDemoRecords();
    void pruneUnusedCustomImages(collectReferencedImageIds(store.getSnapshot().records));
    if (result.ok) {
      setAnnouncement(
        `已载入 ${DEMO_RECORD_COUNT} 条演示记录，现在可以直接点下方「现在先做这一题」体验回测；熟悉后随时可在错题本一键清空。`,
      );
      return;
    }
    setAnnouncement(`演示数据已在当前页面生效，但未写入本地存储。${result.message ?? ''}`);
  }

  function enterScreenMode() {
    setIntroOpen(false);
    navigate('/screen');
  }

  return (
    <WorkbenchPage
      aside={
        <TodayAside
          isEmpty={isEmpty}
          total={total}
          passedCount={passedCount}
          due={due}
          counts={counts}
          moduleCounts={moduleCounts}
        />
      }
    >
      <PageHeading
        kicker={isEmpty ? `今日 · ${dateLabel}` : dateLabel}
        title={isEmpty ? '开始第一道错题复训' : '今日'}
        lead={lead}
      />

      <WorkflowRibbon mode="overview" stages={stages} empty={isEmpty} />

      {announcement ? (
        <p
          role="status"
          className="mt-5 border-l-2 border-ink bg-mark/40 py-2.5 pl-3 pr-3 text-[14px] leading-6 text-ink"
        >
          {announcement}
        </p>
      ) : null}

      {isEmpty ? (
        <TodayEmptySection
          total={total}
          matchedTotal={matchedTotal}
          passedCount={passedCount}
          bandConfig={bandConfig}
          demoRecordCount={DEMO_RECORD_COUNT}
          onResetScoreBand={() => scoreStore.resetDecision()}
          onOpenCustomEntry={() => setCustomEntryOpen(true)}
          onOpenIntro={() => setIntroOpen(true)}
          onLoadDemo={loadDemoDirectly}
        />
      ) : (
        <TodayTaskSections
          demoCount={demoCount}
          tasks={tasks}
          primaryTask={primaryTask}
          remainingTasks={remainingTasks}
          masteredCount={masteredRecords.length}
          due={due}
          nextUpcoming={nextUpcoming}
          nextUpcomingQuestion={nextUpcomingQuestion}
          onOpenIntro={() => setIntroOpen(true)}
          onOpenCustomEntry={() => setCustomEntryOpen(true)}
          onStartMasteredRecheck={startMasteredRecheck}
        />
      )}

      <CustomWrongDialog open={customEntryOpen} onClose={() => setCustomEntryOpen(false)} />

      <Modal
        open={introOpen}
        title="做题说明"
        subtitle={`共 ${total} 道高考物理高频题，进入后为无干扰做题画面`}
        onClose={() => setIntroOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIntroOpen(false)}>
              取消
            </Button>
            <Button variant="primary" onClick={enterScreenMode}>
              我知道了
            </Button>
          </>
        }
      >
        <ol className="space-y-2.5 text-[15px] leading-7 text-ink/85">
          <li>1. 每次呈现一道完整单选题，可随时按模块筛选或点「换一题」。</li>
          <li>2. 答对后系统自动记为「已会」并跳过，后续不再重复出现。</li>
          <li>3. 答错后可一键加入错题本并定位错因，进入 1·3·7·14·30 天变式回测。</li>
        </ol>
      </Modal>
    </WorkbenchPage>
  );
}
