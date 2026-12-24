import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ScreenCompletedView } from '../components/screen/ScreenCompletedView';
import {
  ScreenHeader,
  type DifficultyFilter,
  type ModuleFilter,
} from '../components/screen/ScreenHeader';
import { ScreenQuestionView } from '../components/screen/ScreenQuestionView';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useScoreProfile } from '../hooks/useScoreProfile';
import { useScreening } from '../hooks/useScreening';
import { useSolveShortcuts } from '../hooks/useSolveShortcuts';
import { useSolveTimer } from '../hooks/useSolveTimer';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { pickNextScreeningQuestion } from '../lib/screeningStore';
import { PHYSICS_MODULES } from '../types/question';
import type { OptionId, PhysicsModule } from '../types/question';

/**
 * 纯净全库摸底做题画面（/screen）：
 * 无侧边栏、无页脚、无多余说明，只保留题目、选项与必要操作。
 */
export function ScreenPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { bank, total, moduleCounts } = useQuestionBank();
  const { targetDifficulty } = useScoreProfile();
  const { records, store: wrongStore } = useWrongQuestions();
  const { passedSet, passedCount, store: screeningStore } = useScreening();

  const initialModuleParam = searchParams.get('module');
  const initialModule: ModuleFilter =
    initialModuleParam && (PHYSICS_MODULES as readonly string[]).includes(initialModuleParam)
      ? (initialModuleParam as PhysicsModule)
      : '全部';

  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>(initialModule);
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>(
    targetDifficulty ?? '全部',
  );
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [selected, setSelected] = useState<OptionId | ''>('');
  const [submitted, setSubmitted] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const recordedSet = useMemo(
    () => new Set(records.map((record) => record.templateId)),
    [records],
  );

  const filters: readonly ModuleFilter[] = ['全部', ...moduleCounts.map((entry) => entry.module)];

  const pick = useMemo(
    () =>
      pickNextScreeningQuestion(bank, passedSet, recordedSet, {
        module: moduleFilter,
        difficulty: difficultyFilter,
      }),
    [bank, passedSet, recordedSet, moduleFilter, difficultyFilter],
  );

  const activeQuestion = useMemo(() => {
    if (submitted && currentId) {
      const locked = bank.find((item) => item.id === currentId);
      if (locked) {
        return locked;
      }
    }
    if (currentId) {
      const existing = bank.find(
        (item) =>
          item.id === currentId &&
          (moduleFilter === '全部' || item.module === moduleFilter) &&
          (difficultyFilter === '全部' || item.difficulty === difficultyFilter) &&
          !passedSet.has(item.id) &&
          !recordedSet.has(item.id),
      );
      if (existing) {
        return existing;
      }
    }
    return pick.question;
  }, [
    submitted,
    currentId,
    bank,
    moduleFilter,
    difficultyFilter,
    passedSet,
    recordedSet,
    pick.question,
  ]);

  function resetRound(nextQuestionId: string | null) {
    setCurrentId(nextQuestionId);
    setSelected('');
    setSubmitted(false);
    setFeedback(null);
  }

  function changeModule(nextModule: ModuleFilter) {
    setModuleFilter(nextModule);
    const nextPick = pickNextScreeningQuestion(bank, passedSet, recordedSet, {
      module: nextModule,
      difficulty: difficultyFilter,
    });
    resetRound(nextPick.question?.id ?? null);
  }

  function changeDifficulty(nextDifficulty: DifficultyFilter) {
    setDifficultyFilter(nextDifficulty);
    const nextPick = pickNextScreeningQuestion(bank, passedSet, recordedSet, {
      module: moduleFilter,
      difficulty: nextDifficulty,
    });
    resetRound(nextPick.question?.id ?? null);
  }

  function nextQuestion() {
    const nextPick = pickNextScreeningQuestion(bank, passedSet, recordedSet, {
      module: moduleFilter,
      difficulty: difficultyFilter,
      currentId: activeQuestion?.id ?? currentId,
    });
    resetRound(nextPick.question?.id ?? null);
  }

  function submit() {
    if (!activeQuestion) {
      return;
    }
    if (!selected) {
      setFeedback('请选择一个选项。');
      return;
    }
    setCurrentId(activeQuestion.id);
    setFeedback(null);
    setSubmitted(true);
    if (selected === activeQuestion.correctOptionId) {
      screeningStore.markPassed(activeQuestion.id);
    } else {
      screeningStore.unmarkPassed(activeQuestion.id);
    }
  }

  function recordWrongAndDiagnose() {
    if (!activeQuestion || !selected || selected === activeQuestion.correctOptionId) {
      return;
    }
    const result = wrongStore.addRecord({
      templateId: activeQuestion.id,
      originalWrongOptionId: selected,
    });
    if (!result.ok || !result.record) {
      setFeedback(result.message ?? '写入错题本失败，请重试。');
      return;
    }
    screeningStore.unmarkPassed(activeQuestion.id);
    navigate(`/wrong?focus=${encodeURIComponent(result.record.id)}`);
  }

  const isCorrect =
    submitted && activeQuestion !== null && selected === activeQuestion.correctOptionId;

  const timerResetKey = activeQuestion ? `${activeQuestion.id}:${moduleFilter}` : 'done';
  const elapsedSec = useSolveTimer(timerResetKey, Boolean(activeQuestion) && !submitted);

  useSolveShortcuts((action) => {
    if (!activeQuestion) {
      return;
    }
    if (action.type === 'select' && !submitted) {
      setSelected(action.optionId);
      setFeedback(null);
      return;
    }
    if (action.type === 'submit_or_next') {
      if (!submitted) {
        submit();
      } else if (isCorrect) {
        nextQuestion();
      }
      return;
    }
    if (action.type === 'next_question') {
      if (submitted || pick.remainingCount > 1) {
        nextQuestion();
      }
    }
  });

  return (
    <div>
      <ScreenHeader
        activeQuestion={activeQuestion}
        elapsedSec={elapsedSec}
        passedCount={passedCount}
        total={total}
        difficultyFilter={difficultyFilter}
        moduleFilter={moduleFilter}
        moduleOptions={filters}
        onChangeDifficulty={changeDifficulty}
        onChangeModule={changeModule}
      />

      {activeQuestion ? (
        <ScreenQuestionView
          question={activeQuestion}
          selected={selected}
          submitted={submitted}
          isCorrect={isCorrect}
          feedback={feedback}
          remainingCount={pick.remainingCount}
          passedCount={passedCount}
          total={total}
          elapsedSec={elapsedSec}
          onSelectOption={(optionId) => {
            setSelected(optionId);
            setFeedback(null);
          }}
          onNextQuestion={nextQuestion}
          onSubmit={submit}
          onUndoPassed={() => {
            screeningStore.unmarkPassed(activeQuestion.id);
            setSubmitted(false);
            setSelected('');
          }}
          onRecordWrongAndDiagnose={recordWrongAndDiagnose}
        />
      ) : (
        <ScreenCompletedView
          moduleFilter={moduleFilter}
          difficultyFilter={difficultyFilter}
          scopeTotal={pick.scopeTotal}
          passedCount={passedCount}
          recordedCount={recordedSet.size}
          total={total}
          onResetDifficulty={() => changeDifficulty('全部')}
          onResetModule={() => changeModule('全部')}
          onClearPassed={() => {
            screeningStore.clearAll();
            resetRound(null);
          }}
        />
      )}
    </div>
  );
}
