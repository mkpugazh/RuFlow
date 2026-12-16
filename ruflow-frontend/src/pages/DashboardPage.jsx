import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/useWorkspace';
import { fetchAccounts } from '../features/accounts/accountSlice';
import { fetchLedgerEntries } from '../features/ledger/ledgerSlice';
import { formatMinorUnits } from '../utils/currency';

const STATUS_BADGE = {
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  PENDING: 'bg-amber-100 text-amber-800',
  FAILED: 'bg-rose-100 text-rose-800',
  REVERSED: 'bg-purple-100 text-purple-800',
};

export function DashboardPage() {
  const dispatch = useDispatch();
  const { user } = useAuth();
  const { activeAccountId, activeWorkspace, environment } = useWorkspace();

  const accountsState = useSelector((state) => state.accounts);
  const ledgerState = useSelector((state) => state.ledger);

  const account = useMemo(() => {
    const all = Object.values(accountsState?.byId || {});
    if (!all.length) return null;
    if (activeAccountId) {
      return (
        all.find(
          (item) =>
            item.id === activeAccountId ||
            item.accountId === activeAccountId ||
            item.accountNumber === activeAccountId
        ) || all[0]
      );
    }
    return all[0];
  }, [accountsState?.byId, activeAccountId]);

  const recentEntries = useMemo(() => {
    const list = Array.isArray(ledgerState?.entries)
      ? ledgerState.entries
      : Object.values(ledgerState?.byId || {});
    return list.slice(0, 5);
  }, [ledgerState]);

  const availableMinor = Number(account?.availableMinor ?? 0);
  const pendingHoldsMinor = Number(account?.pendingHoldsMinor ?? 0);
  const monthlyInflowMinor = Number(account?.monthlyInflowMinor ?? 0);
  const monthlyOutflowMinor = Number(account?.monthlyOutflowMinor ?? 0);
  const netCycleMinor = monthlyInflowMinor - monthlyOutflowMinor;
  const currency = account?.currency || activeWorkspace?.currency || 'INR';

  const accountNumber =
    account?.accountNumber || activeWorkspace?.accountNumber || '••••';
  const ifscCode = account?.ifscCode || activeWorkspace?.ifscCode || '—';

  const handleRetry = () => {
    dispatch(fetchAccounts(user?.email));
    dispatch(fetchLedgerEntries(activeAccountId || null));
  };

  const kpiCards = [
    {
      key: 'balance',
      label: 'Available Balance',
      value: formatMinorUnits(availableMinor, currency, 'en-IN'),
      meta: `A/C ${accountNumber}`,
      metaClass: 'font-mono text-slate-500',
      valueClass: 'text-slate-900',
      topBarClass: 'bg-[#556B2F]',
      cardClass: 'bg-white',
      delay: 60,
    },
    {
      key: 'holds',
      label: 'Pending Holds',
      value: formatMinorUnits(pendingHoldsMinor, currency, 'en-IN'),
      meta: `IFSC: ${ifscCode}`,
      metaClass: 'text-slate-500',
      valueClass: 'text-amber-700',
      topBarClass: 'bg-amber-500',
      cardClass: 'bg-amber-50/20',
      delay: 120,
    },
    {
      key: 'inflow',
      label: 'Monthly Inflow',
      value: `+${formatMinorUnits(monthlyInflowMinor, currency, 'en-IN')}`,
      meta: 'Current cycle credits',
      metaClass: 'text-slate-500',
      valueClass: 'text-teal-700',
      topBarClass: 'bg-[#7C984A]',
      cardClass: 'bg-[#F4F8EC]/45',
      delay: 180,
    },
    {
      key: 'outflow',
      label: 'Monthly Outflow',
      value: `-${formatMinorUnits(monthlyOutflowMinor, currency, 'en-IN')}`,
      meta: 'Current cycle debits',
      metaClass: 'text-slate-500',
      valueClass: 'text-slate-900',
      topBarClass: 'bg-[#2C5282]',
      cardClass: 'bg-white',
      delay: 240,
    },
  ];

  return (
    <div className="space-y-6">
      {accountsState?.status === 'loading' && (
        <div className="animate-ruflow-enter rounded-xl border border-[#D4E2B8] bg-[#F4F8EC] px-4 py-2.5 text-xs font-medium text-[#3D4E21] flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#556B2F] animate-ruflow-pulse" />
          <span>Syncing account workspace ({environment})...</span>
        </div>
      )}

      {accountsState?.error && (
        <div className="animate-ruflow-enter rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-800">
          <span>{accountsState.error}</span>
          <button
            type="button"
            onClick={handleRetry}
            className="shrink-0 px-3 py-1 rounded-lg bg-[#556B2F] hover:bg-[#445725] active:scale-[0.98] text-[#F7F9F2] font-medium transition-all"
          >
            Retry
          </button>
        </div>
      )}

      <div
        style={{ animationDelay: '30ms' }}
        className="animate-ruflow-enter rounded-xl border border-[#D4E2B8] bg-gradient-to-r from-[#F4F8EC] via-white to-[#F4F8EC]/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs shadow-2xs"
      >
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#556B2F] animate-ruflow-pulse" />
          <span className="font-semibold text-[#3D4E21]">
            {account?.name || activeWorkspace?.label || 'Active Account'}
          </span>
          <span className="rounded bg-[#ECF3DC] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3D4E21]">
            {currency}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-600 tabular-nums">
          <span>A/C {accountNumber}</span>
          <span className="text-slate-300">&bull;</span>
          <span>IFSC {ifscCode}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <div
            key={card.key}
            style={{ animationDelay: `${card.delay}ms` }}
            className={`animate-ruflow-enter group rounded-xl border border-slate-200 ${card.cardClass} p-5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:border-[#C6D6A5] transition-all duration-200`}
          >
            <div
              className={`h-1 w-full rounded-full ${card.topBarClass} mb-3.5 opacity-85 group-hover:opacity-100 transition-opacity`}
            />
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p
              className={`mt-2 text-2xl font-semibold tabular-nums ${card.valueClass}`}
            >
              {card.value}
            </p>
            <p className={`mt-1 text-[11px] ${card.metaClass}`}>{card.meta}</p>
          </div>
        ))}
      </div>

      <div
        style={{ animationDelay: '300ms' }}
        className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 shadow-2xs hover:shadow-sm transition-shadow duration-200 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Quick Actions
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium tabular-nums ${
                netCycleMinor >= 0
                  ? 'bg-[#ECF3DC] text-[#3D4E21]'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              Cycle Net: {netCycleMinor >= 0 ? '+' : '-'}
              {formatMinorUnits(Math.abs(netCycleMinor), currency, 'en-IN')}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Signed in as {user?.name || 'Operator'} ({user?.email || '—'})
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/transfers"
            className="px-4 py-2 rounded-lg bg-[#556B2F] hover:bg-[#445725] active:scale-[0.98] text-[#F7F9F2] text-xs font-medium shadow-2xs transition-all"
          >
            Send Money
          </Link>
          <Link
            to="/ledger"
            className="px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#F4F8EC] hover:border-[#C6D6A5] hover:text-[#3D4E21] active:scale-[0.98] text-slate-700 text-xs font-medium transition-all"
          >
            View Ledger
          </Link>
        </div>
      </div>

      <div
        style={{ animationDelay: '360ms' }}
        className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Ledger Activity
            </h2>
            {recentEntries.length > 0 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600 tabular-nums">
                Latest {recentEntries.length}
              </span>
            )}
          </div>
          <Link
            to="/ledger"
            className="text-xs font-medium text-[#556B2F] hover:text-[#3D4E21] hover:underline transition-colors"
          >
            Full ledger &rarr;
          </Link>
        </div>

        {recentEntries.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            No recent ledger entries to display yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentEntries.map((entry, idx) => {
              const amount = Number(entry?.amountMinor ?? 0);
              const isCredit =
                entry?.direction === 'CREDIT' || amount > 0;
              const status = entry?.status || 'COMPLETED';
              return (
                <div
                  key={entry?.id || idx}
                  style={{ animationDelay: `${400 + idx * 50}ms` }}
                  className="animate-ruflow-enter px-5 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-[#F4F8EC]/45 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">
                      {entry?.description || entry?.counterparty || 'Ledger Entry'}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                      <span>{entry?.id || 'TXN'}</span>
                      <span
                        className={`rounded-full px-2 py-0.2 text-[10px] font-semibold ${
                          STATUS_BADGE[status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {status}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`font-semibold tabular-nums whitespace-nowrap ${
                      isCredit ? 'text-teal-700' : 'text-slate-900'
                    }`}
                  >
                    {isCredit ? '+' : '-'}
                    {formatMinorUnits(Math.abs(amount), currency, 'en-IN')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}