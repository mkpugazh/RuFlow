import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  fetchLedgerEntries,
  resetLedgerFilters,
  selectLedgerEntry,
  updateLedgerFilters,
} from '../features/ledger/ledgerSlice';
import { formatMinorUnits } from '../utils/currency';

const STATUS_BADGE = {
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  PENDING: 'bg-amber-100 text-amber-800',
  FAILED: 'bg-rose-100 text-rose-800',
  REVERSED: 'bg-purple-100 text-purple-800',
};

function formatTimestamp(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso || '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function normalizeDigits16(val) {
  if (!val) return '';
  const digits = String(val).replace(/\D/g, '');
  return digits.length === 16 ? digits : '';
}

export function LedgerPage() {
  const dispatch = useDispatch();
  const { activeAccountId, activeAccount } = useWorkspace();
  const { entries, selectedEntryId, filters, status, error } = useSelector(
    (state) => state.ledger
  );

  const [copiedId, setCopiedId] = useState('');

  const activeAccountNumber = normalizeDigits16(activeAccount?.accountNumber);

  useEffect(() => {
    if (!activeAccountId && !activeAccountNumber) return;
    dispatch(
      fetchLedgerEntries({
        accountId: activeAccountId,
        accountNumber: activeAccountNumber,
      })
    );
  }, [dispatch, activeAccountId, activeAccountNumber]);

  const filteredEntries = useMemo(() => {
    const q = (filters.query || '').trim().toLowerCase();

    return entries.filter((entry) => {
      const entryAccNum = normalizeDigits16(entry.accountNumber);
      const matchesNumber =
        Boolean(activeAccountNumber) &&
        Boolean(entryAccNum) &&
        entryAccNum === activeAccountNumber;
      const matchesId =
        Boolean(activeAccountId) &&
        Boolean(entry.accountId) &&
        String(entry.accountId) === String(activeAccountId);

      if (
        (activeAccountNumber || activeAccountId) &&
        (entryAccNum || entry.accountId)
      ) {
        if (!matchesNumber && !matchesId) {
          return false;
        }
      }

      if (filters.direction !== 'ALL' && entry.direction !== filters.direction) {
        return false;
      }
      if (filters.status !== 'ALL' && entry.status !== filters.status) {
        return false;
      }
      if (!q) return true;

      return (
        String(entry.id || '').toLowerCase().includes(q) ||
        String(entry.counterparty || '').toLowerCase().includes(q) ||
        String(entry.description || '').toLowerCase().includes(q) ||
        String(entry.counterpartyAccount || '').toLowerCase().includes(q)
      );
    });
  }, [entries, activeAccountId, activeAccountNumber, filters]);

  const summary = useMemo(() => {
    let creditsMinor = 0;
    let debitsMinor = 0;
    for (const e of filteredEntries) {
      const absAmt = Math.abs(Number(e.amountMinor || 0));
      if (e.direction === 'CREDIT') {
        creditsMinor += absAmt;
      } else {
        debitsMinor += absAmt;
      }
    }
    return {
      count: filteredEntries.length,
      creditsMinor,
      debitsMinor,
    };
  }, [filteredEntries]);

  const selectedEntry = useMemo(
    () => filteredEntries.find((e) => e.id === selectedEntryId) || null,
    [filteredEntries, selectedEntryId]
  );

  const handleCopyEntryId = (id) => {
    if (!id) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(id).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? '' : prev));
    }, 1600);
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Timestamp',
      'Counterparty',
      'CounterpartyAccount',
      'CounterpartyIFSC',
      'Description',
      'Direction',
      'DebitAccount',
      'CreditAccount',
      'AmountMinor',
      'RunningBalanceMinor',
      'Currency',
      'Status',
    ];
    const rows = filteredEntries.map((e) => [
      e.id,
      e.timestamp,
      `"${String(e.counterparty || '').replace(/"/g, '""')}"`,
      e.counterpartyAccount || '',
      e.counterpartyIfsc || '',
      `"${String(e.description || '').replace(/"/g, '""')}"`,
      e.direction,
      `"${String(e.debitAccount || '').replace(/"/g, '""')}"`,
      `"${String(e.creditAccount || '').replace(/"/g, '""')}"`,
      e.amountMinor,
      e.runningBalanceMinor,
      e.currency || 'INR',
      e.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ruflow-ledger-${activeAccountNumber || 'all'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const currency = activeAccount?.currency || 'INR';

  return (
    <div className="space-y-6">
      {status === 'loading' && (
        <div className="animate-ruflow-enter rounded-xl border border-[#D4E2B8] bg-[#F4F8EC] px-4 py-2.5 text-xs font-medium text-[#3D4E21] flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#556B2F] animate-ruflow-pulse" />
          <span>Loading ledger transactions from Gateway...</span>
        </div>
      )}

      {error && (
        <div className="animate-ruflow-enter rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() =>
              dispatch(
                fetchLedgerEntries({
                  accountId: activeAccountId,
                  accountNumber: activeAccountNumber,
                })
              )
            }
            className="shrink-0 px-3 py-1 rounded-lg bg-[#556B2F] hover:bg-[#445725] active:scale-[0.98] text-[#F7F9F2] font-medium transition-all"
          >
            Retry
          </button>
        </div>
      )}

      <section className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
            <input
              type="text"
              value={filters.query}
              onChange={(e) =>
                dispatch(updateLedgerFilters({ query: e.target.value }))
              }
              placeholder="Search ID, counterparty, account..."
              className="w-full sm:w-64 rounded-lg border border-slate-300 hover:border-[#C6D6A5] px-3 py-2 text-xs text-slate-900 transition-colors focus:border-[#556B2F] focus:outline-none focus:ring-2 focus:ring-[#556B2F]/20"
            />

            <select
              value={filters.direction}
              onChange={(e) =>
                dispatch(updateLedgerFilters({ direction: e.target.value }))
              }
              className="rounded-lg border border-slate-300 hover:border-[#C6D6A5] px-3 py-2 text-xs text-slate-800 bg-white transition-colors focus:border-[#556B2F] focus:outline-none focus:ring-2 focus:ring-[#556B2F]/20"
            >
              <option value="ALL">All Directions</option>
              <option value="DEBIT">DEBIT</option>
              <option value="CREDIT">CREDIT</option>
            </select>

            <select
              value={filters.status}
              onChange={(e) =>
                dispatch(updateLedgerFilters({ status: e.target.value }))
              }
              className="rounded-lg border border-slate-300 hover:border-[#C6D6A5] px-3 py-2 text-xs text-slate-800 bg-white transition-colors focus:border-[#556B2F] focus:outline-none focus:ring-2 focus:ring-[#556B2F]/20"
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="PENDING">PENDING</option>
              <option value="FAILED">FAILED</option>
              <option value="REVERSED">REVERSED</option>
            </select>

            {(filters.query ||
              filters.direction !== 'ALL' ||
              filters.status !== 'ALL') && (
              <button
                type="button"
                onClick={() => dispatch(resetLedgerFilters())}
                className="animate-ruflow-enter px-2.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-[#F4F8EC] hover:text-[#3D4E21] active:scale-[0.98] transition-all"
              >
                Reset
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 rounded-lg bg-[#556B2F] hover:bg-[#445725] hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0 active:scale-[0.98] text-[#F7F9F2] text-xs font-medium shadow-2xs transition-all duration-200"
          >
            Export CSV
          </button>
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#F4F8EC] border border-[#D4E2B8] px-2.5 py-0.5 font-mono font-semibold text-[#3D4E21] tabular-nums">
              {summary.count} {summary.count === 1 ? 'entry' : 'entries'}
            </span>
            <span className="rounded-full bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 font-mono font-medium text-emerald-800 tabular-nums">
              Credits: +{formatMinorUnits(summary.creditsMinor, currency, 'en-IN')}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono font-medium text-slate-700 tabular-nums">
              Debits: -{formatMinorUnits(summary.debitsMinor, currency, 'en-IN')}
            </span>
          </div>
          <span className="text-slate-400">
            Click a row to inspect debit &amp; credit legs
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          style={{ animationDelay: '90ms' }}
          className="animate-ruflow-enter lg:col-span-8 min-h-[480px] rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden flex flex-col"
        >
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">ID</th>
                  <th className="py-3.5 px-5">Counterparty</th>
                  <th className="py-3.5 px-4">Direction</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Amount</th>
                  <th className="py-3.5 px-5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-16 px-5 text-center text-slate-500"
                    >
                      No ledger entries match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry, idx) => {
                    const isSelected = selectedEntry?.id === entry.id;
                    const isCredit = entry.direction === 'CREDIT';
                    return (
                      <tr
                        key={entry.id}
                        style={{
                          animationDelay: `${120 + Math.min(idx, 12) * 35}ms`,
                        }}
                        onClick={() => dispatch(selectLedgerEntry(entry.id))}
                        className={`animate-ruflow-enter cursor-pointer transition-all duration-150 ${
                          isSelected
                            ? 'bg-[#F4F8EC] shadow-2xs'
                            : 'hover:bg-[#F4F8EC]/50'
                        }`}
                      >
                        <td className="py-3.5 px-5 font-mono text-[11px] font-medium text-slate-700">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`h-1.5 w-1.5 rounded-full shrink-0 transition-transform ${
                                isSelected
                                  ? 'scale-125 bg-[#556B2F]'
                                  : isCredit
                                    ? 'bg-emerald-500'
                                    : 'bg-amber-500'
                              }`}
                            />
                            <span>{entry.id}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 pl-3">
                            {formatTimestamp(entry.timestamp)}
                          </div>
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="font-medium text-slate-900">
                            {entry.counterparty}
                          </div>
                          <div className="text-[11px] text-slate-500 line-clamp-1">
                            {entry.description}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block font-mono text-[11px] font-semibold px-2 py-0.5 rounded transition-transform hover:scale-105 ${
                              isCredit
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {entry.direction}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block font-mono text-[11px] font-medium px-2 py-0.5 rounded-full ${
                              STATUS_BADGE[entry.status] ||
                              'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {entry.status}
                          </span>
                        </td>
                        <td
                          className={`py-3.5 px-5 text-right font-mono font-semibold tabular-nums ${
                            isCredit ? 'text-emerald-700' : 'text-slate-900'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {formatMinorUnits(
                            Math.abs(entry.amountMinor),
                            entry.currency || 'INR',
                            'en-IN'
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-700">
                          {formatMinorUnits(
                            entry.runningBalanceMinor,
                            entry.currency || 'INR',
                            'en-IN'
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside
          style={{ animationDelay: '150ms' }}
          className="animate-ruflow-enter lg:col-span-4 min-h-[480px] rounded-xl border border-slate-200 bg-white p-6 shadow-2xs hover:shadow-sm hover:border-[#C6D6A5] transition-all duration-200 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Double-Entry Inspector
              </h2>
              {selectedEntry && (
                <span className="rounded-full bg-[#ECF3DC] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#3D4E21]">
                  {selectedEntry.direction}
                </span>
              )}
            </div>

            {selectedEntry ? (
              <div
                key={selectedEntry.id}
                className="animate-ruflow-enter mt-4 space-y-4 text-xs"
              >
                <div className="rounded-xl bg-[#F4F8EC]/70 border border-[#D4E2B8]/80 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Entry ID</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-semibold text-slate-900">
                        {selectedEntry.id}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyEntryId(selectedEntry.id)}
                        className="rounded px-2 py-0.5 text-[10px] font-medium bg-white border border-[#C6D6A5] text-[#3D4E21] hover:bg-[#ECF3DC] active:scale-[0.96] transition-all"
                      >
                        {copiedId === selectedEntry.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Timestamp</span>
                    <span className="text-slate-800 text-right">
                      {formatTimestamp(selectedEntry.timestamp)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Counterparty</span>
                    <span className="font-medium text-slate-900 text-right">
                      {selectedEntry.counterparty}
                    </span>
                  </div>
                  {selectedEntry.counterpartyAccount && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Account</span>
                      <span className="font-mono text-slate-800 tabular-nums">
                        {selectedEntry.counterpartyAccount}
                      </span>
                    </div>
                  )}
                  {selectedEntry.counterpartyIfsc && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">IFSC</span>
                      <span className="font-mono text-slate-800">
                        {selectedEntry.counterpartyIfsc}
                      </span>
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-200 pt-3.5 space-y-2.5">
                  <div className="flex justify-between gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-50 transition-colors">
                    <span className="text-slate-500">Debit Leg</span>
                    <span className="font-mono font-medium text-slate-900 text-right">
                      {selectedEntry.debitAccount}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-50 transition-colors">
                    <span className="text-slate-500">Credit Leg</span>
                    <span className="font-mono font-medium text-slate-900 text-right">
                      {selectedEntry.creditAccount}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-50 transition-colors">
                    <span className="text-slate-500">Amount</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                      {formatMinorUnits(
                        Math.abs(selectedEntry.amountMinor),
                        selectedEntry.currency || 'INR',
                        'en-IN'
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[#F4F8EC]/60 transition-colors">
                    <span className="text-slate-500">Running Balance</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#3D4E21]">
                      {formatMinorUnits(
                        selectedEntry.runningBalanceMinor,
                        selectedEntry.currency || 'INR',
                        'en-IN'
                      )}
                    </span>
                  </div>
                </div>

                <p className="pt-3 text-slate-600 border-t border-slate-100 leading-relaxed">
                  {selectedEntry.description}
                </p>
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
                <p className="text-xs text-slate-500">
                  Select a ledger row to inspect debit and credit accounts.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}