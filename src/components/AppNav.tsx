import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/', label: '今日' },
  { to: '/bank', label: '题模型库' },
  { to: '/wrong', label: '错题本' },
  { to: '/records', label: '学习记录' },
] as const;

export function AppNav() {
  return (
    <nav aria-label="主导航" className="border-t border-ink/10">
      <ul className="grid grid-cols-4 lg:block lg:space-y-0.5 lg:px-2 lg:py-2">
        {NAV_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end
              className={({ isActive }) =>
                `flex min-h-[44px] items-center justify-center px-1 text-[15px] text-ink/55 outline-offset-2 hover:text-ink lg:justify-start lg:px-4 lg:text-base ${
                  isActive ? 'text-ink' : ''
                }`
              }
            >
              {({ isActive }) => (
                <span className={`note-underline ${isActive ? 'is-current font-semibold' : ''}`}>
                  {item.label}
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}