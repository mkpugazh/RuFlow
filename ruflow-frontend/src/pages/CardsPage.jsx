import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '../context/useAuth';
import { useWorkspace } from '../context/useWorkspace';
import { useNotification } from '../context/useNotification';
import {
  clearCardError,
  createVirtualCard,
  fetchCards,
  selectCard,
  syncCardChannel,
  syncCardFreeze,
  syncCardLimits,
} from '../features/cards/cardSlice';
import { formatMinorUnits, majorStringToMinorUnits } from '../utils/currency';

function formatCardPan(card, revealSecret) {
  if (!revealSecret) {
    return `•••• •••• •••• ${card.last4}`;
  }
  const rawPan = card.cardNumber || `453289103402${card.last4}`;
  const digitsOnly = String(rawPan)
    .replace(/\D/g, '')
    .padEnd(16, '0')
    .slice(0, 16);
  return digitsOnly.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function CardsPage() {
  const dispatch = useDispatch();
  const { user } = useAuth();
  const { activeAccountId, environment, workspacesReady } = useWorkspace();
  const { notify } = useNotification();
  const accountsById = useSelector((state) => state.accounts.byId);
  const { cards, activeCardId, status, error } = useSelector(
    (state) => state.cards
  );

  const [revealedCardKey, setRevealedCardKey] = useState(null);
  const [newLimitRupees, setNewLimitRupees] = useState('');
  const [updatingCard, setUpdatingCard] = useState(false);

  const activeAccount = accountsById[activeAccountId] || null;

  useEffect(() => {
    if (environment === 'LIVE' && workspacesReady && activeAccountId) {
      dispatch(fetchCards(activeAccountId));
    }
  }, [dispatch, environment, workspacesReady, activeAccountId]);

  const visibleCards = useMemo(() => {
    const profileEmail = user?.email?.trim().toLowerCase();
    const activeAccNum = activeAccount?.accountNumber;

    return cards.filter((card) => {
      const matchesAccountId =
        !activeAccountId ||
        !card.accountId ||
        card.accountId === activeAccountId;
      const matchesAccountNum =
        Boolean(activeAccNum) && card.accountNumber === activeAccNum;

      const matchesAccount = matchesAccountId || matchesAccountNum;

      const cardOwnerEmail = card.holderEmail?.trim().toLowerCase();
      const matchesProfile =
        !profileEmail || !cardOwnerEmail || cardOwnerEmail === profileEmail;

      return matchesAccount && matchesProfile;
    });
  }, [cards, activeAccountId, activeAccount?.accountNumber, user?.email]);

  const activeCard =
    visibleCards.find((c) => c.id === activeCardId) || visibleCards[0] || null;
  const activeCardKey = activeCard
    ? `${activeAccountId}:${activeCard.id}`
    : null;
  const revealSecret = Boolean(
    activeCardKey && revealedCardKey === activeCardKey
  );

  const handleIssueVirtual = () => {
    if (!activeAccountId) {
      notify({
        title: 'No Active Account',
        message: 'Create or select an account before issuing a virtual card.',
        tone: 'error',
      });
      return;
    }

    const randomLast4 = String(Math.floor(1000 + Math.random() * 9000));
    const holderName = (user?.name || 'ALEX MORGAN').toUpperCase();

    dispatch(
      createVirtualCard({
        id: `crd_${Date.now()}`,
        accountId: activeAccountId,
        accountNumber: activeAccount?.accountNumber || '1001200230034001',
        holderEmail: user?.email || null,
        label: 'RuFlow Virtual Card',
        holderName,
        last4: randomLast4,
        cardNumber: `453289103402${randomLast4}`,
        expiry: '12/29',
        cvv: '731',
        network: 'VISA',
        type: 'VIRTUAL',
        frozen: false,
        onlineEnabled: true,
        internationalEnabled: false,
        contactlessEnabled: false,
        perTxLimitMinor: 150000, // ₹1,500.00
        monthlyLimitMinor: 500000, // ₹5,000.00
        monthlySpentMinor: 0,
        currency: activeAccount?.currency || 'INR',
      })
    ).then((res) => {
      if (!res.error) {
        notify({
          title: 'Virtual Card Issued',
          message: `Issued card ending in ${res.payload?.last4 || randomLast4} for active workspace account.`,
          tone: 'success',
        });
      } else {
        notify({
          title: 'Card Issuance Failed',
          message: res.payload || 'Unable to issue virtual card.',
          tone: 'error',
        });
      }
    });
  };

  const handleToggleFreeze = () => {
    if (!activeCard || updatingCard) return;
    const willFreeze = !activeCard.frozen;
    setUpdatingCard(true);

    dispatch(
      syncCardFreeze({
        cardId: activeCard.id,
        frozen: willFreeze,
      })
    ).then((res) => {
      setUpdatingCard(false);
      if (!res.error) {
        notify({
          title: willFreeze ? 'Card Frozen' : 'Card Unfrozen',
          message: `${activeCard.label} (•••• ${activeCard.last4}) is now ${
            willFreeze ? 'frozen' : 'active'
          }.`,
          tone: willFreeze ? 'warning' : 'success',
        });
      } else {
        notify({
          title: 'Freeze Update Failed',
          message: res.payload || 'Unable to sync card freeze state.',
          tone: 'error',
        });
      }
    });
  };

  const handleApplyMonthlyLimit = (e) => {
    e.preventDefault();
    if (!activeCard || updatingCard) return;
    const parsedMinor = majorStringToMinorUnits(newLimitRupees);
    if (!parsedMinor || parsedMinor <= 0) {
      notify({
        title: 'Invalid Monthly Limit',
        message: 'Enter a valid positive INR amount (e.g. 25000.00).',
        tone: 'error',
      });
      return;
    }

    setUpdatingCard(true);
    dispatch(
      syncCardLimits({
        cardId: activeCard.id,
        perTxLimitMinor: activeCard.perTxLimitMinor,
        monthlyLimitMinor: parsedMinor,
      })
    ).then((res) => {
      setUpdatingCard(false);
      if (!res.error) {
        notify({
          title: 'Monthly Limit Updated',
          message: `${activeCard.label} (•••• ${activeCard.last4}) monthly limit set to ${formatMinorUnits(
            parsedMinor,
            activeCard.currency || 'INR'
          )}.`,
          tone: 'success',
        });
        setNewLimitRupees('');
      } else {
        notify({
          title: 'Limit Update Failed',
          message: res.payload || 'Unable to update card spending limit.',
          tone: 'error',
        });
      }
    });
  };

  const spentPct =
    activeCard && activeCard.monthlyLimitMinor > 0
      ? Math.min(
          100,
          Math.round(
            (activeCard.monthlySpentMinor / activeCard.monthlyLimitMinor) * 100
          )
        )
      : 0;

  return (
    <div className="space-y-6">
      {status === 'loading' && (
        <div className="animate-ruflow-enter rounded-xl border border-[#D4E2B8] bg-[#F4F8EC] px-4 py-2.5 text-xs font-medium text-[#3D4E21] flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#556B2F] animate-ruflow-pulse" />
          <span>Syncing card controls and limits with Gateway...</span>
        </div>
      )}

      {error && (
        <div className="animate-ruflow-enter rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-rose-800">
          <span>{error}</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => dispatch(fetchCards(activeAccountId))}
              className="px-3 py-1 rounded-lg bg-[#556B2F] hover:bg-[#445725] active:scale-[0.98] text-[#F7F9F2] font-medium transition-all"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => dispatch(clearCardError())}
              className="font-medium underline hover:text-rose-900 transition-colors"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="animate-ruflow-enter flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Issued Cards ({visibleCards.length})
          </h2>
          <p className="text-xs text-slate-500">
            Active Account:{' '}
            <span className="font-mono text-slate-700 tabular-nums">
              {activeAccount?.accountNumber || activeAccountId}
            </span>
            {activeAccount?.ifscCode ? ` • ${activeAccount.ifscCode}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={handleIssueVirtual}
          className="px-4 py-2 rounded-lg bg-[#556B2F] hover:bg-[#445725] hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] text-[#F7F9F2] text-sm font-medium shadow-2xs transition-all duration-200 shrink-0"
        >
          + Issue Virtual Card
        </button>
      </div>

      {visibleCards.length === 0 ? (
        <div className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-8 text-center space-y-2 shadow-2xs">
          <p className="text-sm font-medium text-slate-800">
            No cards match this active account or profile yet.
          </p>
          <p className="text-xs text-slate-500">
            Switch accounts in the header or click &ldquo;+ Issue Virtual
            Card&rdquo; to issue one for this workspace.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleCards.map((card, idx) => {
            const isSelected = activeCard?.id === card.id;
            return (
              <button
                key={card.id}
                type="button"
                style={{ animationDelay: `${70 + idx * 55}ms` }}
                onClick={() => dispatch(selectCard(card.id))}
                className={`animate-ruflow-enter group relative overflow-hidden text-left rounded-2xl p-5 text-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl active:scale-[0.99] ${
                  card.frozen
                    ? 'bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 opacity-90'
                    : 'bg-gradient-to-br from-[#2F3E18] via-[#445725] to-[#556B2F]'
                } ${
                  isSelected
                    ? 'ring-2 ring-[#556B2F] ring-offset-2 scale-[1.01] opacity-100'
                    : 'opacity-90 hover:opacity-100'
                }`}
              >
                <span className="pointer-events-none absolute -top-16 -right-16 h-36 w-36 rounded-full bg-white/10 blur-xl transition-transform duration-500 group-hover:scale-125" />

                <div className="relative flex items-center justify-between text-xs">
                  <span className="font-semibold tracking-wide text-[#D9F99D] group-hover:translate-x-0.5 transition-transform">
                    {card.label}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-2xs font-medium text-[11px]">
                    {card.frozen ? 'FROZEN' : card.type}
                  </span>
                </div>

                <div className="relative mt-6 font-mono text-lg tracking-wider tabular-nums group-hover:tracking-widest transition-all duration-300">
                  {formatCardPan(card, revealSecret)}
                </div>

                <div className="relative mt-6 flex items-end justify-between text-xs">
                  <div>
                    <div className="text-[10px] uppercase text-[#DCE5C8]">
                      Cardholder
                    </div>
                    <div className="font-medium">{card.holderName}</div>
                  </div>
                  <div className="text-right font-mono">
                    <div>EXP {card.expiry}</div>
                    <div>CVV {revealSecret ? card.cvv : '***'}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {activeCard && (
        <div
          key={activeCard.id}
          style={{ animationDelay: '160ms' }}
          className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-6 space-y-6 shadow-2xs hover:shadow-sm hover:border-[#C6D6A5] transition-all duration-200"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Controls &amp; Limits &mdash; {activeCard.label} (&bull;&bull;&bull;&bull;{' '}
                {activeCard.last4})
              </h3>
              <p className="text-xs text-slate-500">
                Per-Tx Limit:{' '}
                <span className="font-semibold tabular-nums text-slate-800">
                  {formatMinorUnits(
                    activeCard.perTxLimitMinor,
                    activeCard.currency || 'INR'
                  )}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setRevealedCardKey((prev) =>
                    prev === activeCardKey ? null : activeCardKey
                  )
                }
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:-translate-y-0.5 hover:bg-[#F4F8EC] hover:border-[#C6D6A5] hover:text-[#3D4E21] active:translate-y-0 active:scale-[0.98] transition-all duration-150"
              >
                {revealSecret ? 'Hide Card & CVV' : 'Reveal Card & CVV'}
              </button>
              <button
                type="button"
                disabled={updatingCard}
                onClick={handleToggleFreeze}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium text-white hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0 active:scale-[0.98] disabled:opacity-60 transition-all duration-150 ${
                  activeCard.frozen
                    ? 'bg-[#556B2F] hover:bg-[#445725]'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {updatingCard
                  ? 'Syncing...'
                  : activeCard.frozen
                    ? 'Unfreeze Card'
                    : 'Freeze Card'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { key: 'onlineEnabled', label: 'Online Payments' },
              { key: 'internationalEnabled', label: 'International Spend' },
              { key: 'contactlessEnabled', label: 'Contactless Tap' },
            ].map((ch, idx) => (
              <button
                key={ch.key}
                type="button"
                style={{ animationDelay: `${200 + idx * 45}ms` }}
                onClick={() => {
                  const nextState = !activeCard[ch.key];
                  dispatch(
                    syncCardChannel({
                      cardId: activeCard.id,
                      channel: ch.key,
                      enabled: nextState,
                    })
                  ).then((res) => {
                    if (!res.error) {
                      notify({
                        title: 'Channel Updated',
                        message: `${ch.label} turned ${nextState ? 'ON' : 'OFF'} for •••• ${activeCard.last4}.`,
                        tone: 'info',
                        durationMs: 2800,
                      });
                    } else {
                      notify({
                        title: 'Channel Update Failed',
                        message:
                          res.payload || 'Unable to sync card channel setting.',
                        tone: 'error',
                      });
                    }
                  });
                }}
                className="animate-ruflow-enter group flex items-center justify-between rounded-lg border border-slate-200 bg-white hover:-translate-y-0.5 hover:shadow-2xs hover:border-[#C6D6A5] hover:bg-[#F4F8EC]/45 active:translate-y-0 active:scale-[0.99] px-4 py-3 text-sm transition-all duration-200"
              >
                <span className="font-medium text-slate-800">{ch.label}</span>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full transition-colors ${
                    activeCard[ch.key]
                      ? 'bg-[#ECF3DC] text-[#3D4E21]'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {activeCard[ch.key] ? 'ON' : 'OFF'}
                </span>
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">
                Monthly Spend Utilization ({spentPct}%)
              </span>
              <span className="tabular-nums font-medium text-slate-900">
                {formatMinorUnits(
                  activeCard.monthlySpentMinor,
                  activeCard.currency || 'INR'
                )}{' '}
                /{' '}
                {formatMinorUnits(
                  activeCard.monthlyLimitMinor,
                  activeCard.currency || 'INR'
                )}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#556B2F] transition-all duration-300"
                style={{ width: `${spentPct}%` }}
              />
            </div>

            <form
              onSubmit={handleApplyMonthlyLimit}
              className="pt-3 flex flex-wrap sm:flex-nowrap items-center gap-2 max-w-sm"
            >
              <input
                type="text"
                inputMode="decimal"
                value={newLimitRupees}
                onChange={(e) => setNewLimitRupees(e.target.value)}
                placeholder="New monthly limit (e.g. 25000.00)"
                className="flex-1 rounded-lg border border-slate-200 hover:border-[#C6D6A5] px-3 py-1.5 text-xs tabular-nums transition-colors focus:outline-none focus:ring-2 focus:ring-[#556B2F]"
              />
              <button
                type="submit"
                disabled={updatingCard}
                className="px-3.5 py-1.5 rounded-lg bg-[#556B2F] hover:bg-[#445725] hover:-translate-y-0.5 hover:shadow-2xs active:translate-y-0 active:scale-[0.98] disabled:opacity-60 text-[#F7F9F2] text-xs font-medium transition-all duration-150 shrink-0"
              >
                {updatingCard ? 'Saving...' : 'Update Limit'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}