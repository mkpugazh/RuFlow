import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatMinorUnits } from '../utils/currency';

const NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
        <path d="M3 3h6v6H3V3zm8 0h6v4h-6V3zM3 11h6v6H3v-6zm8-2h6v8h-6V9z" />
      </svg>
    ),
  },
  {
    to: '/transfers',
    label: 'Transfers',
    icon: (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
        <path d="M13.5 3.5l3 3-3 3V7.5H5v-2h8.5V3.5zm-7 13l-3-3 3-3v2H15v2H6.5v2z" />
      </svg>
    ),
  },
  {
    to: '/ledger',
    label: 'Ledger',
    icon: (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
        <path d="M4 2h10a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V4a2 2 0 012-2zm2 4v2h6V6H6zm0 4v2h6v-2H6zm0 4v2h4v-2H6z" />
      </svg>
    ),
  },
  {
    to: '/cards',
    label: 'Cards & Limits',
    icon: (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
        <path d="M2 5a2 2 0 012-2h12a2 2 0 012 2v1H2V5zm0 3h16v7a2 2 0 01-2 2H4a2 2 0 01-2-2V8zm3 5v2h4v-2H5z" />
      </svg>
    ),
  },
  {
    to: '/analytics',
    label: 'Analytics',
    icon: (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
        <path d="M4 11h2.5v6H4v-6zm4.75-5h2.5v11h-2.5V6zm4.75-3H16v14h-2.5V3z" />
      </svg>
    ),
  },
  {
    to: '/audit',
    label: 'Audit & Security',
    icon: (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
        <path d="M10 2l7 3v5c0 4.4-3 8.2-7 9-4-.8-7-4.6-7-9V5l7-3zm0 4a2 2 0 00-1 3.73V13h2V9.73A2 2 0 0010 6z" />
      </svg>
    ),
  },
];

const ROUTE_TITLES = {
  '/dashboard': 'Executive Overview',
  '/transfers': 'Transfers & Payments',
  '/ledger': 'Transactions & Ledger',
  '/cards': 'Cards & Limits',
  '/analytics': 'Cash Flow & Analytics',
  '/audit': 'Audit & Security',
};

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const {
    accounts,
    activeAccountId,
    switchAccount,
    sidebarCollapsed,
    toggleSidebar,
  } = useWorkspace();

  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'RuFlow';

  const handleSignOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <aside
        style={{ backgroundColor: '#556B2F' }}
        className={`${
          sidebarCollapsed ? 'w-20' : 'w-64'
        } shrink-0 text-[#F7F9F2] flex flex-col justify-between transition-all duration-200 select-none`}
      >
        <div>
          <div className="h-16 px-4 flex items-center justify-between border-b border-[#6E8840]/50">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <img
                src="/ruflow-logo.png"
                alt="RuFlow Logo"
                className="w-8 h-8 rounded-lg bg-white p-0.5 object-contain border border-[#7C984A]/50 shrink-0 shadow-2xs"
              />
              {!sidebarCollapsed && (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg font-semibold tracking-tight truncate">
                    Ru<span className="text-[#D9F99D]">Flow</span>
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#3D4E21] text-[#D9F99D] border border-[#7C9840]/50">
                    LIVE
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="px-3 pt-3">
            <button
              type="button"
              onClick={toggleSidebar}
              className="w-full flex items-center justify-center gap-2 py-1.5 px-2.5 rounded-lg text-xs font-medium text-[#E6EED4] hover:bg-[#465926] transition-colors"
            >
              <span>{sidebarCollapsed ? '→ Expand Nav' : '← Collapse Nav'}</span>
            </button>
          </div>

          <nav className="mt-3 px-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#3D4E21] text-[#F7F9F2] shadow-2xs border border-[#7C9840]/40'
                      : 'text-[#E8F0D8] hover:bg-[#465926] hover:text-white'
                  }`
                }
              >
                {item.icon}
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-3 border-t border-[#6E8840]/50 space-y-2.5">
          <button
            type="button"
            onClick={() => navigate('/transfers')}
            className="w-full py-2 px-3 rounded-xl bg-[#3D4E21] hover:bg-[#32401A] text-[#F7F9F2] text-xs font-semibold border border-[#7C9840]/50 transition-colors"
          >
            {sidebarCollapsed ? '+' : '+ New Transfer'}
          </button>

          <div className="rounded-xl bg-[#465926] border border-[#6E8840]/40 p-2.5">
            {!sidebarCollapsed ? (
              <>
                <div className="text-xs font-semibold text-[#F7F9F2] truncate">
                  {user?.name || 'Operator'}
                </div>
                <div className="text-[11px] text-[#DCE5C8] truncate">
                  {user?.email || ''}
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="mt-2 w-full py-1.5 px-2.5 rounded-lg bg-[#3D4E21] hover:bg-[#32401A] text-xs font-medium text-[#F7F9F2] transition-colors"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign Out"
                className="w-full py-1.5 rounded-lg bg-[#3D4E21] hover:bg-[#32401A] text-[11px] font-semibold text-[#F7F9F2]"
              >
                Out
              </button>
            )}
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-2.5 text-sm min-w-0">
            <img
              src="/ruflow-logo.png"
              alt="RuFlow"
              className="w-6 h-6 rounded-md object-contain border border-slate-200 bg-white p-0.5 shrink-0"
            />
            <span className="text-slate-400 font-medium">RuFlow</span>
            <span className="text-slate-300">/</span>
            <h1 className="font-semibold text-slate-900 truncate">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EEF4E3] text-[#3D4E21] border border-[#C8D9A8]">
              <span className="w-2 h-2 rounded-full bg-[#556B2F]" />
              Gateway Live
            </span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600"
                aria-label="Notifications"
              >
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a2.5 2.5 0 01-2.45-2h4.9A2.5 2.5 0 0110 18z" />
                </svg>
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white shadow-lg p-3 text-xs text-slate-600 z-30">
                  <div className="font-semibold text-slate-900 mb-1">
                    Live Gateway Status
                  </div>
                  <p>Connected to Spring Cloud Gateway (`/api/v1`).</p>
                </div>
              )}
            </div>

            {accounts.length > 0 && (
              <select
                value={activeAccountId}
                onChange={(e) => switchAccount(e.target.value)}
                aria-label="Active Account"
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#556B2F]"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} •••• {String(acc.accountNumber || '').slice(-4)} •{' '}
                    {formatMinorUnits(acc.availableMinor, acc.currency || 'INR')}
                  </option>
                ))}
              </select>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}