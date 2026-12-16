// src/pages/AuditPage.jsx
import { useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '../context/AuthContext';
import {
  fetchAuditLogs,
  revokeSession,
  setAuditServiceFilter,
} from '../features/audit/auditSlice';

const SERVICES = ['ALL', 'TRANSFER-SVC', 'CARD-SVC', 'ACCOUNT-SVC'];

export function AuditPage() {
  const dispatch = useDispatch();
  const { user } = useAuth();
  const { serviceFilter, sessions, logs, status, error } = useSelector(
    (state) => state.audit
  );

  useEffect(() => {
    dispatch(fetchAuditLogs());
  }, [dispatch, user?.email]);

  const displayedSessions = useMemo(() => {
    if (Array.isArray(sessions) && sessions.length > 0) {
      return sessions;
    }
    return [
      {
        id: 'sess_current',
        device: `${user?.name || 'Operator'} — Browser Workspace`,
        ipAddress: '127.0.0.1',
        lastActive: 'Active now',
        mfaVerified: true,
        current: true,
      },
    ];
  }, [sessions, user?.name]);

  const filteredLogs = useMemo(() => {
    if (serviceFilter === 'ALL') return logs;
    return logs.filter((log) => log.service === serviceFilter);
  }, [logs, serviceFilter]);

  return (
    <div className="space-y-6">
      {status === 'loading' && (
        <div className="animate-ruflow-enter rounded-xl border border-[#D4E2B8] bg-[#F4F8EC] px-4 py-2.5 text-xs font-medium text-[#3D4E21] flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#556B2F] animate-ruflow-pulse" />
          <span>Loading service audit trail from Gateway...</span>
        </div>
      )}

      {error && (
        <div className="animate-ruflow-enter rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => dispatch(fetchAuditLogs())}
            className="shrink-0 px-3 py-1 rounded-lg bg-[#556B2F] hover:bg-[#445725] active:scale-[0.98] text-[#F7F9F2] font-medium transition-all"
          >
            Retry
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          style={{ animationDelay: '50ms' }}
          className="animate-ruflow-enter group rounded-xl border border-slate-200 bg-white p-5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:border-[#C6D6A5] transition-all duration-200"
        >
          <div className="h-1 w-full rounded-full bg-[#556B2F] mb-3.5 opacity-80 group-hover:opacity-100 transition-opacity" />
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Authenticated Actor
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-900">
            {user?.name || 'Operator'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 truncate">
            {user?.email || 'operator@ruflow.test'}
          </p>
        </div>

        <div
          style={{ animationDelay: '110ms' }}
          className="animate-ruflow-enter group rounded-xl border border-slate-200 bg-gradient-to-b from-[#F4F8EC]/55 to-white p-5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:border-[#C6D6A5] transition-all duration-200"
        >
          <div className="h-1 w-full rounded-full bg-[#7C984A] mb-3.5 opacity-80 group-hover:opacity-100 transition-opacity" />
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Session Mode
          </p>
          <p className="mt-2 text-sm font-semibold text-[#3D4E21] flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#556B2F] animate-ruflow-pulse" />
            <span>Operator Identity Active</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Gateway Bearer Token / Operator Header Active
          </p>
        </div>

        <div
          style={{ animationDelay: '170ms' }}
          className="animate-ruflow-enter group rounded-xl border border-slate-200 bg-white p-5 shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:border-[#C6D6A5] transition-all duration-200"
        >
          <div className="h-1 w-full rounded-full bg-[#2C5282] mb-3.5 opacity-80 group-hover:opacity-100 transition-opacity" />
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Active Sessions
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
            {displayedSessions.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Trusted devices tracked in session store
          </p>
        </div>
      </section>

      <section
        style={{ animationDelay: '220ms' }}
        className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs hover:shadow-sm transition-shadow duration-200"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Service Audit Trail
            </h2>
            <p className="text-xs text-slate-500">
              Correlation IDs, idempotency keys, and service outcomes
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SERVICES.map((svc) => (
              <button
                key={svc}
                type="button"
                onClick={() => dispatch(setAuditServiceFilter(svc))}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
                  serviceFilter === svc
                    ? 'bg-[#556B2F] text-[#F7F9F2] shadow-2xs -translate-y-0.5'
                    : 'bg-slate-50 text-slate-700 border border-slate-200 hover:-translate-y-0.5 hover:bg-[#F4F8EC] hover:border-[#C6D6A5] hover:text-[#3D4E21]'
                }`}
              >
                {svc}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-4">Timestamp</th>
                <th className="py-2.5 px-4">Service</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Correlation / Idempotency</th>
                <th className="py-2.5 pl-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody
              key={`audit-filter-${serviceFilter}`}
              className="divide-y divide-slate-100 text-xs"
            >
              {filteredLogs.map((log, idx) => (
                <tr
                  key={log.id}
                  style={{
                    animationDelay: `${250 + Math.min(idx, 12) * 35}ms`,
                  }}
                  className="animate-ruflow-enter hover:bg-[#F4F8EC]/55 transition-colors duration-150"
                >
                  <td className="py-3 pr-4 font-mono text-[11px] text-slate-500">
                    {log.timestamp}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono font-semibold px-2 py-0.5 rounded bg-[#ECF3DC] text-[#3D4E21] transition-transform inline-block hover:scale-105">
                      {log.service}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {log.action}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                    <div>{log.correlationId}</div>
                    <div className="text-slate-400">{log.idempotencyKey}</div>
                  </td>
                  <td className="py-3 pl-4 text-right">
                    <span className="inline-block font-mono font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {log.statusCode} {log.outcome}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        style={{ animationDelay: '300ms' }}
        className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs hover:shadow-sm transition-shadow duration-200"
      >
        <h2 className="text-base font-semibold text-slate-900">
          Active Sessions
        </h2>
        <div className="divide-y divide-slate-100">
          {displayedSessions.map((sess, idx) => (
            <div
              key={sess.id}
              style={{ animationDelay: `${330 + idx * 45}ms` }}
              className="animate-ruflow-enter py-3 px-2 -mx-2 rounded-lg hover:bg-[#F4F8EC]/45 flex flex-wrap items-center justify-between gap-3 transition-colors duration-150"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-slate-900">
                    {sess.device}
                  </span>
                  {sess.current && (
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[#ECF3DC] text-[#3D4E21]">
                      Current Session
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  {sess.ipAddress} &bull; {sess.lastActive}
                </div>
              </div>

              {!sess.current && (
                <button
                  type="button"
                  onClick={() => dispatch(revokeSession(sess.id))}
                  className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 hover:-translate-y-0.5 hover:shadow-2xs active:translate-y-0 active:scale-[0.98] text-rose-700 text-xs font-medium transition-all duration-150"
                >
                  Revoke Session
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}