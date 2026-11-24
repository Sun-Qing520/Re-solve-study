import { Navigate, Route, Routes } from 'react-router-dom';
import { AppNav } from './components/AppNav';
import { BankPage } from './pages/BankPage';
import { PracticePage } from './pages/PracticePage';
import { RecordsPage } from './pages/RecordsPage';
import { TodayPage } from './pages/TodayPage';
import { WrongBookPage } from './pages/WrongBookPage';

export function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-3xl px-4 py-4">
          <h1 className="text-lg font-semibold text-slate-900">再会一题</h1>
          <p className="mt-1 text-xs text-slate-600">
            高考物理错题复训：错题记录 → 错因定位 → 变式复训 → 延迟回测 → 掌握确认
          </p>
        </div>
        <AppNav />
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/bank" element={<BankPage />} />
          <Route path="/wrong" element={<WrongBookPage />} />
          <Route path="/practice/:recordId" element={<PracticePage />} />
          <Route path="/records" element={<RecordsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="mx-auto w-full max-w-3xl px-4 pb-8 pt-2 text-xs leading-5 text-slate-500">
        数据仅保存在当前浏览器：清理浏览器数据会丢失记录，不会跨设备同步。首版不依赖后端与外部接口。
      </footer>
    </div>
  );
}
