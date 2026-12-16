import { useSyncExternalStore } from 'react';
import { getScoreProfileStore } from '../lib/scoreProfileStore';
import {
  difficultyForScoreBand,
  getScoreBandConfig,
  type QuestionDifficulty,
  type ScoreBand,
  type ScoreBandConfig,
} from '../types/difficulty';

export function useScoreProfile(): {
  readonly band: ScoreBand | null;
  readonly decided: boolean;
  readonly bandConfig: ScoreBandConfig | null;
  readonly targetDifficulty: QuestionDifficulty | null;
  readonly store: ReturnType<typeof getScoreProfileStore>;
} {
  const store = getScoreProfileStore();
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return {
    band: state.band,
    decided: state.decided,
    bandConfig: state.band ? getScoreBandConfig(state.band) : null,
    targetDifficulty: difficultyForScoreBand(state.band),
    store,
  };
}
