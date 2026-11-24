import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/', label: '今日' },
  { to: '/bank', label: '题模型库' },
  { to: '/wrong', label: '错题本' },
  { to: '/records', label: '学习记录' },
] as const;

export function AppNav() {
  return (
    <nav aria-label="主导航" className="border-t border-slate-200 bg-slate-100">
      <ul className="mx-auto grid max-w-3xl grid-cols-4 gap-1 px-2 py-2">
        {NAV_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end
              className={({ isActive }) =>
                `flex min-h-[44px] items-center justify-center rounded-md px-1 text-center text-[13px] font-medium sm:text-sm ${
                  isActive
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-700 hover:bg-slate-200 hover:text-slate-900'
                }`
              }
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
