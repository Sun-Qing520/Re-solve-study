import { lazy, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { FocusLayout, MainLayout } from './components/AppLayouts';
import { ScoreGate } from './components/ScoreGate';
import { useScoreProfile } from './hooks/useScoreProfile';

const pageLoaders = {
  BankPage: () => import('./pages/BankPage').then((m) => ({ default: m.BankPage })),
  PracticePage: () => import('./pages/PracticePage').then((m) => ({ default: m.PracticePage })),
  PrintHandoutPage: () =>
    import('./pages/PrintHandoutPage').then((m) => ({ default: m.PrintHandoutPage })),
  RecordsPage: () => import('./pages/RecordsPage').then((m) => ({ default: m.RecordsPage })),
  ScreenPage: () => import('./pages/ScreenPage').then((m) => ({ default: m.ScreenPage })),
  TodayPage: () => import('./pages/TodayPage').then((m) => ({ default: m.TodayPage })),
  WrongBookPage: () => import('./pages/WrongBookPage').then((m) => ({ default: m.WrongBookPage })),
};

const BankPage = lazy(pageLoaders.BankPage);
const PracticePage = lazy(pageLoaders.PracticePage);
const PrintHandoutPage = lazy(pageLoaders.PrintHandoutPage);
const RecordsPage = lazy(pageLoaders.RecordsPage);
const ScreenPage = lazy(pageLoaders.ScreenPage);
const TodayPage = lazy(pageLoaders.TodayPage);
const WrongBookPage = lazy(pageLoaders.WrongBookPage);

/** 预加载全部路由页面（测试或空闲时预热，避免切页时出现加载态）。 */
export function preloadPages(): Promise<unknown> {
  return Promise.all(Object.values(pageLoaders).map((load) => load()));
}

export function App() {
  const { band, decided, store: scoreStore } = useScoreProfile();

  // 首屏渲染后空闲时预热其余页面，切页无需等待
  useEffect(() => {
    const timer = window.setTimeout(() => void preloadPages(), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  if (!decided) {
    return (
      <ScoreGate
        initialBand={band}
        onSelectBand={(nextBand) => scoreStore.selectBand(nextBand)}
        onSkip={() => scoreStore.selectAllDifficulties()}
      />
    );
  }

  return (
    <Routes>
      <Route element={<FocusLayout />}>
        <Route path="/screen" element={<ScreenPage />} />
        <Route path="/print" element={<PrintHandoutPage />} />
        <Route path="/practice/:recordId" element={<PracticePage />} />
      </Route>
      <Route element={<MainLayout />}>
        <Route path="/" element={<TodayPage />} />
        <Route path="/bank" element={<BankPage />} />
        <Route path="/wrong" element={<WrongBookPage />} />
        <Route path="/records" element={<RecordsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
