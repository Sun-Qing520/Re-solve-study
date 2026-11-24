import { useState } from 'react';
import { DemoBadge } from '../components/DemoBadge';
import { MathText } from '../components/MathText';
import { QuestionCard } from '../components/QuestionCard';
import { QUESTION_BANK_NOTICE, type PhysicsModule } from '../types/question';
import { useQuestionBank } from '../hooks/useQuestionBank';

type ModuleFilter = PhysicsModule | '全部';

export function BankPage() {
  const { bank, total, moduleCounts } = useQuestionBank();
  const [filter, setFilter] = useState<ModuleFilter>('全部');
  const [openId, setOpenId] = useState<string | null>(null);

  const filters: readonly ModuleFilter[] = ['全部', ...moduleCounts.map((entry) => entry.module)];
  const visible = bank.filter((question) => filter === '全部' || question.module === filter);

  return (
    <div className="space-y-4">
      <header>
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900">题模型库</h2>
          <DemoBadge />
        </div>
        <p className="mt-1 text-sm text-slate-600">
          共 {total} 道高考物理单选模型题，点击任意题目查看题干与选项。
        </p>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          约定：<MathText text={QUESTION_BANK_NOTICE} />
        </p>
      </header>

      <div
        role="group"
        aria-label="按模块筛选"
        className="flex flex-wrap gap-1"
      >
        {filters.map((item) => {
          const isActive = item === filter;
          const count =
            item === '全部'
              ? total
              : (moduleCounts.find((entry) => entry.module === item)?.count ?? 0);
          return (
            <button
              key={item}
              type="button"
              aria-pressed={isActive}
              onClick={() => setFilter(item)}
              className={`min-h-[44px] rounded-md border px-3 text-sm font-medium ${
                isActive
                  ? 'border-slate-800 bg-slate-800 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {item}（{count}）
            </button>
          );
        })}
      </div>

      <p className="text-xs text-slate-500" role="status">
        当前筛选：{filter}，共 {visible.length} 道。
      </p>

      <ul className="space-y-2">
        {visible.map((question) => (
          <li key={question.id}>
            <QuestionCard
              question={question}
              isOpen={openId === question.id}
              onToggle={() => setOpenId(openId === question.id ? null : question.id)}
            />
          </li>
        ))}
      </ul>

      <p className="text-xs leading-5 text-slate-500">
        说明：题库内容为演示数据，题目、答案与解析来自项目内文档；变式生成与复训流程在后续阶段实现。
      </p>
    </div>
  );
}
