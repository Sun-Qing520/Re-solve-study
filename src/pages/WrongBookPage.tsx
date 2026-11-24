export function WrongBookPage() {
  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-base font-semibold text-slate-900">错题本</h2>
        <p className="mt-1 text-sm text-slate-600">当前浏览器中共有 0 条错题记录。</p>
      </header>

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <h3 className="text-sm font-medium text-slate-900">这里会显示什么</h3>
        <p className="mt-1 text-sm leading-6 text-slate-700">
          你记录的错题、每题的错因定位结果，以及它当前所处的状态（needs_diagnosis、needs_practice、waiting_review、mastered）。
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          本阶段还没有录入入口：错题记录与错因定位在下一阶段实现，因此本页不显示任何条目，也不提供临时按钮。
        </p>
      </section>
    </div>
  );
}
