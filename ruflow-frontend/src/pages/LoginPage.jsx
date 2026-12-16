import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  gatewayRequest,
  setGatewayLiveMode,
  setGatewayOperator,
} from '../utils/apiClient';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, login } = useAuth();
  const { environment, toggleEnvironment, setActiveAccountId } = useWorkspace();

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const redirectTo = location.state?.from?.pathname || '/dashboard';

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Enter a valid mail ID.');
      return;
    }

    if (!cleanName) {
      setError('Enter an operator name.');
      return;
    }

    setSubmitting(true);
    try {
      if (environment !== 'LIVE' && typeof toggleEnvironment === 'function') {
        toggleEnvironment();
      }
      setGatewayLiveMode(true);

      const tempOperator = {
        id: `usr_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
        name: cleanName,
        email: cleanEmail,
      };
      setGatewayOperator(tempOperator);

      const { data: verifiedAccount } = await gatewayRequest(
        '/accounts/auth/verify',
        {
          method: 'POST',
          body: {
            email: cleanEmail,
            name: cleanName,
          },
          operator: tempOperator,
        }
      );

      const canonicalName =
        verifiedAccount?.ownerName || verifiedAccount?.fullName || cleanName;
      const canonicalEmail = (
        verifiedAccount?.email || cleanEmail
      ).toLowerCase();
      const resolvedAccountId =
        verifiedAccount?.id || verifiedAccount?.accountId || null;

      login({
        id: resolvedAccountId || tempOperator.id,
        name: canonicalName,
        email: canonicalEmail,
        role: verifiedAccount?.role || 'OPERATOR',
        accountId: resolvedAccountId,
        accountNumber: verifiedAccount?.accountNumber || null,
      });

      if (resolvedAccountId && typeof setActiveAccountId === 'function') {
        setActiveAccountId(resolvedAccountId);
      }

      navigate('/dashboard', { replace: true });
    } catch (err) {
      setGatewayOperator(null);
      setError(
        err?.message ||
          'Invalid credentials: user not found in database or name mismatch.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-[#F4F8EC] via-slate-50 to-[#ECF3DC]/60 flex flex-col justify-center items-center p-4 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#556B2F]/10 blur-3xl animate-ruflow-pulse"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-[#7C984A]/10 blur-3xl animate-ruflow-pulse"
      />

      <div className="animate-ruflow-enter relative w-full max-w-md rounded-2xl border border-[#C6D6A5]/80 bg-white shadow-xl hover:shadow-2xl transition-shadow duration-300 overflow-hidden">
        <div
          style={{ backgroundColor: '#556B2F' }}
          className="relative px-6 py-6 text-[#F7F9F2] overflow-hidden"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full bg-white/10 blur-xl"
          />

          <div className="relative flex items-center justify-between gap-2">
            <div className="group flex items-center gap-2.5 cursor-default">
              <img
                src="/ruflow-logo.png"
                alt="RuFlow Logo"
                className="w-9 h-9 rounded-lg bg-white p-0.5 object-contain border border-[#6E8840]/50 shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3"
              />
              <span className="text-xl font-semibold tracking-tight transition-transform duration-200 group-hover:translate-x-0.5">
                Ru<span className="text-[#D9F99D]">Flow</span>
              </span>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded bg-[#3D4E21] text-[#ECF3DC] border border-[#6E8840]/50 hover:bg-[#32401B] transition-colors">
              INR Enterprise Ledger
            </span>
          </div>

          <h1
            style={{ animationDelay: '70ms' }}
            className="animate-ruflow-enter mt-3 text-lg font-semibold"
          >
            Sign in to RuFlow Workspace
          </h1>
          <p
            style={{ animationDelay: '120ms' }}
            className="animate-ruflow-enter mt-1 text-xs text-[#DCE5C8]"
          >
            Sign in with a registered mail ID and operator name.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div
            style={{ animationDelay: '150ms' }}
            className="animate-ruflow-enter"
          >
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mail ID
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav.sharma@ruflow.test"
              className="w-full rounded-lg border border-slate-200 hover:border-[#C6D6A5] px-3 py-2 text-sm text-slate-900 transition-all duration-150 focus:border-[#556B2F] focus:outline-none focus:ring-2 focus:ring-[#556B2F]/30"
            />
          </div>

          <div
            style={{ animationDelay: '200ms' }}
            className="animate-ruflow-enter"
          >
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Operator Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full rounded-lg border border-slate-200 hover:border-[#C6D6A5] px-3 py-2 text-sm text-slate-900 transition-all duration-150 focus:border-[#556B2F] focus:outline-none focus:ring-2 focus:ring-[#556B2F]/30"
            />
          </div>

          {error && (
            <div className="animate-ruflow-enter rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            style={{ animationDelay: '250ms' }}
            className="animate-ruflow-enter w-full py-2.5 px-4 rounded-lg bg-[#556B2F] hover:bg-[#445725] hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.99] disabled:opacity-60 text-[#F7F9F2] text-sm font-medium shadow-2xs transition-all duration-200 flex items-center justify-center gap-2"
          >
            {submitting && (
              <span className="h-2 w-2 rounded-full bg-[#D9F99D] animate-ruflow-pulse" />
            )}
            <span>
              {submitting ? 'Verifying...' : 'Verify & Connect to Gateway'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}