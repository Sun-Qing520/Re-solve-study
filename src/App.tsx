import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppNav } from './components/AppNav';
import { PwaControls } from './components/PwaControls';
import { QuickGuideDialog } from './components/QuickGuideDialog';
import { ScoreBandDialog } from './components/ScoreBandDialog';
import { ScoreGate } from './components/ScoreGate';
import { useScoreProfile } from './hooks/useScoreProfile';
import { DIFFICULTY_LABELS } from './types/difficulty';

const pageLoaders = {
  BankPage: () => import('./pages/BankPage').then((m) => ({ default: m.BankPage })),
  PracticePage: () => import('./pages/PracticePage').then((m) => ({ default: m.PracticePage })),
  PrintHandoutPage: () => import('./pages/PrintHandoutPage').then((m) => ({ default: m.PrintHandoutPage })),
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

const pageFallback = <p className="py-10 text-[13px] text-ink/45">加载中…</p>;

export function App() {
  const [guideOpen, setGuideOpen] = useState(false);
  const [scoreDialogOpen, setScoreDialogOpen] = useState(false);
  const { band, decided, bandConfig, store: scoreStore } = useScoreProfile();
  const location = useLocation();

  // 首屏渲染后空闲时预热其余页面，切页无需等待
  useEffect(() => {
    const timer = window.setTimeout(() => void preloadPages(), 1500);
    return () => window.clearTimeout(timer);
  }, []);
  const isFocusRoute =
    location.pathname.startsWith('/practice/') ||
    location.pathname === '/screen' ||
    location.pathname === '/print';

  if (!decided) {
    return (
      <ScoreGate
        initialBand={band}
        onSelectBand={(nextBand) => scoreStore.selectBand(nextBand)}
        onSkip={() => scoreStore.selectAllDifficulties()}
      />
    );
  }

  if (isFocusRoute) {
    return (
      <div className="min-h-screen bg-paper text-ink">
        <a href="#main-content" className="skip-link">
          跳到主要内容
        </a>
        <main id="main-content" className="mx-auto min-h-screen w-full max-w-[46rem] px-4 py-6 sm:px-6 lg:py-10">
          <Suspense fallback={pageFallback}>
            <Routes>
            <Route path="/screen" element={<ScreenPage />} />
            <Route path="/print" element={<PrintHandoutPage />} />
            <Route path="/practice/:recordId" element={<PracticePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <a href="#main-content" className="skip-link">
        跳到主要内容
      </a>

      <div className="mx-auto flex min-h-screen w-full max-w-[1380px] flex-col">
        <div className="flex flex-1 flex-col lg:flex-row">
          <aside className="border-b border-ink/15 lg:w-[15rem] lg:shrink-0 lg:border-b-0 lg:border-r">
            <div className="lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
              <div className="flex items-start justify-between gap-3 px-4 pb-4 pt-5 sm:px-6 lg:block lg:px-6 lg:pb-6 lg:pt-8">
                <div>
                  <p className="flex items-baseline gap-2">
                    <span className="font-kai text-[26px] leading-none tracking-[0.1em]">再解</span>
                    <span className="font-mono text-[12px] tracking-wide text-ink/45">Re-solve</span>
                  </p>
                  <p className="mt-2 text-[13px] leading-5 text-ink/55">高考错题复训工作台 · 物理</p>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="inline-flex min-h-[44px] shrink-0 items-center text-[13px] text-ink/65 hover:text-ink lg:mt-3 lg:min-h-0 lg:border-t lg:border-ink/10 lg:pt-3"
                >
                  <span className="note-underline">15 秒看懂怎么用</span>
                </button>
              </div>
              <AppNav />
              <div className="border-t border-ink/10 px-4 py-3 sm:px-6 lg:px-6 lg:py-4">
                <div className="flex items-center justify-between gap-2 text-[12px] leading-5">
                  <span className="font-kai text-ink/50">当前分数段</span>
                  <button
                    type="button"
                    onClick={() => setScoreDialogOpen(true)}
                    className="text-ink/70 hover:text-ink"
                  >
                    <span className="note-underline">切换</span>
                  </button>
                </div>
                <p className="mt-1 text-[13px] font-medium leading-5 text-ink">
                  {bandConfig
                    ? `${bandConfig.rangeLabel} · ${DIFFICULTY_LABELS[bandConfig.targetDifficulty]}题`
                    : '全部难度（未限定）'}
                </p>
              </div>
              <div className="lg:mt-auto">
                <PwaControls />
                <div className="hidden border-t border-ink/10 px-6 py-5 text-[12px] leading-5 text-ink/40 lg:block">
                  数据只保存在当前浏览器，清理浏览器数据会丢失记录，也不会跨设备同步。
                </div>
              </div>
            </div>
          </aside>

          <main
            id="main-content"
            className="min-w-0 flex-1 px-4 py-7 sm:px-6 lg:px-10 lg:py-10 xl:px-12"
          >
            <Suspense fallback={pageFallback}>
              <Routes>
              <Route path="/" element={<TodayPage />} />
              <Route path="/bank" element={<BankPage />} />
              <Route path="/wrong" element={<WrongBookPage />} />
              <Route path="/practice/:recordId" element={<PracticePage />} />
              <Route path="/records" element={<RecordsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </main>
        </div>

        <footer className="border-t border-ink/10 px-4 py-5 text-[12px] leading-5 text-ink/45 sm:px-6 lg:px-10">
          数据仅保存在当前浏览器：清理浏览器数据会丢失记录，不会跨设备同步。
        </footer>
      </div>

      <QuickGuideDialog open={guideOpen} onClose={() => setGuideOpen(false)} />
      <ScoreBandDialog
        open={scoreDialogOpen}
        currentBand={band}
        onSelectBand={(nextBand) => scoreStore.selectBand(nextBand)}
        onSelectAll={() => scoreStore.selectAllDifficulties()}
        onClose={() => setScoreDialogOpen(false)}
      />
    </div>
  );
}