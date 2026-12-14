import { NavLink } from 'react-router-dom';
import { SUBTYPES } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import VerifiedBadge from './VerifiedBadge.jsx';

const NAV = {
  PROVIDER: [['/provider', 'My listings'], ['/provider/new', 'Post food'], ['/provider/pickups', 'Pickups']],
  COMMUNITY: [['/community', 'Browse food'], ['/community/pickups', 'My pickups']],
};

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="text-lg font-extrabold text-emerald-800">FoodBridge</span>
          <nav className="flex gap-1">
            {NAV[user.role].map(([to, label]) => (
              <NavLink key={to} to={to} end className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-emerald-50 text-emerald-800' : 'text-stone-600 hover:bg-stone-100'}`}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <div className="text-right">
              <div className="font-semibold">{user.orgName} <VerifiedBadge verified={user.verified} /></div>
              <div className="text-xs text-stone-500">{SUBTYPES[user.role][user.subtype]} · {user.area}</div>
            </div>
            <button className="btn-ghost" onClick={logout}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">{children}</main>
    </div>
  );
}
