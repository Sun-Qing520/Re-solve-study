import { Navigate, Route, Routes } from 'react-router-dom';
import { AppNav } from './components/AppNav';
import { BankPage } from './pages/BankPage';
import { PracticePage } from './pages/PracticePage';
import { RecordsPage } from './pages/RecordsPage';
import { TodayPage } from './pages/TodayPage';
import { WrongBookPage } from './pages/WrongBookPage';

export function App() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <a href="#main-content" className="skip-link">
        跳到主要内容
      </a>

      <div className="mx-auto flex min-h-screen w-full max-w-[1380px] flex-col">
        <div className="flex flex-1 flex-col lg:flex-row">
          <aside className="border-b border-ink/15 lg:w-[15rem] lg:shrink-0 lg:border-b-0 lg:border-r">
            <div className="lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
              <div className="px-4 pb-4 pt-6 sm:px-6 lg:px-6 lg:pb-6 lg:pt-8">
                <p className="font-kai text-[26px] leading-none tracking-[0.1em]">再会一题</p>
                <p className="mt-2.5 text-[13px] leading-5 text-ink/55">高考物理错题复训工作台</p>
                <p className="mt-3 border-t border-ink/10 pt-3 font-kai text-[13px] leading-5 text-ink/45">
                  错题 → 错因 → 变式 → 回测 → 掌握
                </p>
              </div>
              <AppNav />
              <div className="mt-auto hidden border-t border-ink/10 px-6 py-5 text-[12px] leading-5 text-ink/40 lg:block">
                数据只保存在当前浏览器，清理浏览器数据会丢失记录，也不会跨设备同步。
              </div>
            </div>
          </aside>

          <main
            id="main-content"
            className="min-w-0 flex-1 px-4 py-7 sm:px-6 lg:px-10 lg:py-10 xl:px-12"
          >
            <Routes>
              <Route path="/" element={<TodayPage />} />
              <Route path="/bank" element={<BankPage />} />
              <Route path="/wrong" element={<WrongBookPage />} />
              <Route path="/practice/:recordId" element={<PracticePage />} />
              <Route path="/records" element={<RecordsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>

        <footer className="border-t border-ink/10 px-4 py-5 text-[12px] leading-5 text-ink/45 sm:px-6 lg:px-10">
          数据仅保存在当前浏览器：清理浏览器数据会丢失记录，不会跨设备同步。首版不依赖后端与外部接口。
        </footer>
      </div>
    </div>
  );
}