import { DemoBadge } from '../components/DemoBadge';
import { useQuestionBank } from '../hooks/useQuestionBank';

export function RecordsPage() {
  const { total, moduleCounts } = useQuestionBank();

  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-base font-semibold text-slate-900">学习记录</h2>
        <p className="mt-1 text-sm text-slate-600">当前浏览器中共有 0 条复训与回测记录。</p>
      </header>

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium text-slate-900">题库分布（演示数据）</h3>
          <DemoBadge />
        </div>
        <table className="mt-2 w-full border-collapse text-sm">
          <caption className="pb-2 text-left text-xs text-slate-500">
            已导入 {total} 道题，按模块统计。
          </caption>
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
              <th className="py-1 font-medium">模块</th>
              <th className="py-1 font-medium">题数</th>
            </tr>
          </thead>
          <tbody>
            {moduleCounts.map((entry) => (
              <tr key={entry.module} className="border-b border-slate-100 last:border-0">
                <td className="py-1.5 text-slate-800">{entry.module}</td>
                <td className="py-1.5 text-slate-800">{entry.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <h3 className="text-sm font-medium text-slate-900">掌握状态</h3>
        <p className="mt-1 text-sm leading-6 text-slate-700">
          掌握状态依赖错题记录：needs_diagnosis（待定位错因）、needs_practice（待复训）、waiting_review（待回测）、mastered（已掌握）。当前四类均为
          0 条，因为还没有任何错题。
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          学习记录与错题数据仅保存在当前浏览器，清理浏览器数据会丢失，也不会跨设备同步。
        </p>
      </section>
    </div>
  );
}
