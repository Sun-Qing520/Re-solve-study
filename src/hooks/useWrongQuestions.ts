import { useSyncExternalStore } from 'react';
import { wrongQuestionStore } from '../lib/wrongQuestionStore';
import type { StoreState, WrongQuestionStore } from '../lib/wrongQuestionStore';

export interface WrongQuestionsView extends StoreState {
  readonly store: WrongQuestionStore;
}

/** 页面唯一的错题数据来源：本地存储读写全部封装在 store 内。 */
export function useWrongQuestions(): WrongQuestionsView {
  const state = useSyncExternalStore(
    wrongQuestionStore.subscribe,
    wrongQuestionStore.getSnapshot,
    wrongQuestionStore.getSnapshot,
  );
  return { ...state, store: wrongQuestionStore };
}
