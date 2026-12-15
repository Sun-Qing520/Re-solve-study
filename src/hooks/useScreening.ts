import { useMemo, useSyncExternalStore } from 'react';
import { screeningStore } from '../lib/screeningStore';
import type { ScreeningStore } from '../lib/screeningStore';

export function useScreening(store: ScreeningStore = screeningStore) {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const passedSet = useMemo(() => new Set(snapshot.passedIds), [snapshot.passedIds]);

  return {
    passedIds: snapshot.passedIds,
    passedSet,
    passedCount: snapshot.passedIds.length,
    store,
  };
}
