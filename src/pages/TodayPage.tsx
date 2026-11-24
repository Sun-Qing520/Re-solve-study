import { Link } from 'react-router-dom';
import { DemoBadge } from '../components/DemoBadge';
import { useQuestionBank } from '../hooks/useQuestionBank';

export function TodayPage() {
  const { total, moduleCounts } = useQuestionBank();
  const moduleSummary = moduleCounts.map((entry) => `${entry.module} ${entry.count} 道`).join('、');

  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-base font-semibold text-slate-900">今日</h2>
        <p className="mt-1 text-sm text-slate-600">今日没有到期回测的题目。</p>
      </header>

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <h3 className="text-sm font-medium text-slate-900">为什么是空的</h3>
        <p className="mt-1 text-sm leading-6 text-slate-700">
          回测任务来自错题本。当前浏览器里还没有任何错题记录，所以今日列表为空。错题录入将在下一阶段实现。
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          当前产品规则：同一条错题的相邻回测间隔依次为 1、3、7 天；回测答对进入下一阶段，答错返回
          needs_practice 并重置回测阶段。错题状态流转为 needs_diagnosis → needs_practice →
          waiting_review → mastered。
        </p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium text-slate-900">题库就绪情况</h3>
          <DemoBadge />
        </div>
        <p className="mt-1 text-sm text-slate-700">
          已导入 {total} 道种子题（{moduleSummary}）。
        </p>
        <Link
          to="/bank"
          className="mt-3 inline-flex min-h-[44px] items-center rounded-md bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-700"
        >
          浏览题模型库
        </Link>
      </section>
    </div>
  );
}
