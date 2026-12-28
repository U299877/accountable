import { BriefcaseBusiness, Building2, LayoutDashboard, SquareKanban, UserRound } from 'lucide-react';
import { Link, NavLink } from 'react-router';

const SECTIONS = [
  { name: 'Dashboard', to: '/', icon: LayoutDashboard },
  { name: 'Organizations', to: '/organizations', icon: Building2 },
  { name: 'Contacts', to: '/contacts', icon: UserRound },
  { name: 'Deals', to: '/deals', icon: BriefcaseBusiness },
  { name: 'Pipeline', to: '/pipeline', icon: SquareKanban },
];

export function Sidebar() {
  return (
    <aside className="bg-midnight px-3.5 text-mist">
      <div className="sticky top-0 pt-7">
        <Link to="/" className="mx-3 mb-7 block text-xl leading-tight font-bold tracking-tight text-white">
          Accountable
        </Link>
        <nav aria-label="Sections" className="grid gap-1">
          {SECTIONS.map(({ name, to, icon: Icon }) => (
            <NavLink
              key={name}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[10px] px-3 py-2.5 ${
                  isActive ? 'bg-green font-semibold text-midnight' : 'font-medium hover:bg-white/10'
                }`
              }
            >
              <Icon size={20} strokeWidth={1.7} aria-hidden />
              {name}
            </NavLink>
          ))}
        </nav>
      </div>
    </aside>
  );
}
