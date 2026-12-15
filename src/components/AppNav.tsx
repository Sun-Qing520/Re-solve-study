import { NavLink } from 'react-router-dom';
import { useNow } from '../hooks/useNow';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { navBadgeCounts } from '../lib/onboarding';

interface NavEntry {
  readonly to: string;
  readonly label: string;
  readonly hint: string;
  readonly badge?: number;
  readonly urgent?: boolean;
}

export function AppNav() {
  const { total } = useQuestionBank();
  const { records } = useWrongQuestions();
  const now = useNow();
  const counts = navBadgeCounts(records, now);

  const items: readonly NavEntry[] = [
    {
      to: '/',
      label: '今日',
      hint: counts.todayActionable > 0 ? `${counts.todayActionable} 项待处理` : '今天先做什么',
      badge: counts.todayActionable > 0 ? counts.todayActionable : undefined,
      urgent: counts.todayDueReviews > 0,
    },
    {
      to: '/bank',
      label: '题模型库',
      hint: `${total} 题 · 录错或试练`,
    },
    {
      to: '/wrong',
      label: '错题本',
      hint: counts.wrongTotal > 0 ? `我的 ${counts.wrongTotal} 条记录` : '个人错题进度',
      badge: counts.wrongTotal > 0 ? counts.wrongTotal : undefined,
    },
    {
      to: '/records',
      label: '学习记录',
      hint: '通过率与复发',
    },
  ];

  return (
    <nav aria-label="主导航" className="border-t border-ink/10">
      <ul className="grid grid-cols-4 lg:block lg:space-y-0.5 lg:px-2 lg:py-2">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end
              className={({ isActive }) =>
                `flex min-h-[44px] items-center justify-center gap-1 px-1 py-1.5 text-[14px] text-ink/55 outline-offset-2 hover:text-ink sm:text-[15px] lg:justify-between lg:px-4 lg:py-2 lg:text-base ${
                  isActive ? 'text-ink' : ''
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="min-w-0 text-center lg:text-left">
                    <span className={`note-underline ${isActive ? 'is-current font-semibold' : ''}`}>
                      {item.label}
                    </span>
                    <span className="mt-0.5 hidden text-[12px] leading-4 text-ink/40 lg:block">
                      {item.hint}
                    </span>
                  </span>
                  {item.badge !== undefined ? (
                    <span
                      aria-label={`${item.badge} 项`}
                      className={`inline-flex min-w-[1.25rem] shrink-0 items-center justify-center px-1 text-[11px] font-semibold leading-4 tabular-nums ${
                        item.urgent
                          ? 'bg-signal text-paper'
                          : isActive
                            ? 'bg-mark text-ink'
                            : 'border border-ink/20 text-ink/60'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
