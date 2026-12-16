import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useWorkspace } from '../context/useWorkspace';
import { useNotification } from '../context/useNotification';
import { fetchAccounts } from '../features/accounts/accountSlice';
import { fetchLedgerEntries } from '../features/ledger/ledgerSlice';
import {
  clearTransferError,
  createGatewayPaymentRequest,
  fetchGatewayPaymentRequests,
  fetchTransferRecipients,
  fetchTransfers,
  resolveGatewayPaymentRequest,
  setTransferMode,
  submitIdempotentTransfer,
} from '../features/transfers/transferSlice';
import {
  createIdempotencyKey,
  formatMinorUnits,
  majorStringToMinorUnits,
} from '../utils/currency';
import {
  ACCOUNT_NUMBER_REGEX,
  RFLOW_IFSC_REGEX,
  normalizeAccountNumber,
  normalizeIfscCode,
} from '../utils/accountFormat';

const SCHEDULED_TRANSFERS = [
  {
    id: 'sch_01',
    counterparty: 'AWS Cloud Infrastructure',
    accountNumber: '1001200230034901',
    ifscCode: 'RFLO000901A01',
    cadence: 'Monthly • 1st of month',
    nextRunDate: '2026-12-01',
    amountMinor: 412000, // ₹4,120.00
    currency: 'INR',
    status: 'ACTIVE',
  },
  {
    id: 'sch_02',
    counterparty: 'Workspace Operations',
    accountNumber: '1001200230034902',
    ifscCode: 'RFLO000902B02',
    cadence: 'Monthly • 5th of month',
    nextRunDate: '2026-12-05',
    amountMinor: 350000, // ₹3,500.00
    currency: 'INR',
    status: 'ACTIVE',
  },
];

function extractAccountAndIfsc(record) {
  const explicitAcc = String(record?.accountNumber || '')
    .replace(/\D/g, '')
    .slice(0, 16);
  const explicitIfsc = String(record?.ifscCode || record?.ifsc || '')
    .trim()
    .toUpperCase()
    .slice(0, 13);

  if (explicitAcc || explicitIfsc) {
    return { accountNumber: explicitAcc, ifscCode: explicitIfsc };
  }

  const rawRef = String(record?.accountRef || '');
  const ifscMatch = rawRef.match(/RFLO000[A-Z0-9]{6}/i);
  const digitsMatch = rawRef.replace(/\D/g, '').slice(0, 16);
  return {
    accountNumber: digitsMatch,
    ifscCode: ifscMatch ? ifscMatch[0].toUpperCase() : '',
  };
}

export function TransfersPage() {
  const dispatch = useDispatch();
  const { activeAccountId, environment } = useWorkspace();
  const { notify } = useNotification();

  const accountsById = useSelector((state) => state.accounts.byId);
  const allAccountIds = useSelector((state) => state.accounts.allIds);
  const {
    mode,
    beneficiaries = [],
    paymentRequests = [],
    records = [],
    submitting,
    lastError,
  } = useSelector((state) => state.transfers);

  const [customSourceAccountId, setCustomSourceAccountId] = useState('');
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [counterpartyName, setCounterpartyName] = useState('');
  const [counterpartyAccount, setCounterpartyAccount] = useState('');
  const [counterpartyIfsc, setCounterpartyIfsc] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [memo, setMemo] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    createIdempotencyKey()
  );
  const [validationError, setValidationError] = useState('');
  const [pendingDraft, setPendingDraft] = useState(null);
  const [receiptRecord, setReceiptRecord] = useState(null);
  const [recipientDropdownOpen, setRecipientDropdownOpen] = useState(false);

  const sourceAccountId =
    customSourceAccountId && accountsById[customSourceAccountId]
      ? customSourceAccountId
      : activeAccountId && accountsById[activeAccountId]
        ? activeAccountId
        : allAccountIds[0] || '';

  useEffect(() => {
    if (environment === 'LIVE') {
      dispatch(fetchTransferRecipients());
      dispatch(fetchTransfers());
      dispatch(fetchGatewayPaymentRequests());
    }
  }, [dispatch, environment]);

  const selectedAccount =
    accountsById[sourceAccountId] || accountsById[allAccountIds[0]];
  const currency = selectedAccount?.currency || 'INR';

  const selectedRecipient = useMemo(
    () =>
      beneficiaries.find(
        (b) =>
          String(b.id ?? b.userId ?? b.accountNumber) === selectedRecipientId
      ) || null,
    [beneficiaries, selectedRecipientId]
  );

  const previousTransactions = useMemo(() => {
    if (Array.isArray(selectedRecipient?.previousTransactions)) {
      return selectedRecipient.previousTransactions;
    }
    return [];
  }, [selectedRecipient]);

  useEffect(() => {
    if (!pendingDraft && !receiptRecord) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (!submitting) {
          setPendingDraft(null);
        }
        setReceiptRecord(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [pendingDraft, receiptRecord, submitting]);

  const handleSelectRecipient = (recipient) => {
    const rid = String(
      recipient.id ?? recipient.userId ?? recipient.accountNumber
    );
    const { accountNumber, ifscCode } = extractAccountAndIfsc(recipient);
    setSelectedRecipientId(rid);
    setCounterpartyName(recipient.fullName || recipient.name || '');
    setCounterpartyAccount(accountNumber);
    setCounterpartyIfsc(ifscCode);
    setValidationError('');
    setRecipientDropdownOpen(false);
  };

  const executeTransfer = (draft) => {
    const latestAccount = accountsById[draft.sourceAccountId];
    if (latestAccount && draft.amountMinor > latestAccount.availableMinor) {
      const msg = `Insufficient available balance (${formatMinorUnits(
        latestAccount.availableMinor,
        latestAccount.currency || currency
      )}).`;
      setPendingDraft(null);
      setValidationError(msg);
      notify({ title: 'Insufficient Balance', message: msg, tone: 'error' });
      return;
    }

    dispatch(
      submitIdempotentTransfer({
        idempotencyKey: draft.idempotencyKey,
        sourceAccountId: draft.sourceAccountId,
        sourceAccountNumber: draft.sourceAccountNumber,
        counterpartyName: draft.counterpartyName,
        counterpartyAccount: draft.counterpartyAccount,
        counterpartyIfsc: draft.counterpartyIfsc,
        amountMinor: draft.amountMinor,
        currency: draft.currency,
        memo: draft.memo,
      })
    ).then((res) => {
      setPendingDraft(null);
      if (!res.error) {
        const settled = res.payload || {
          id: `trf_${Date.now()}`,
          idempotencyKey: draft.idempotencyKey,
          sourceAccountId: draft.sourceAccountId,
          sourceAccountName: draft.sourceAccountName,
          counterpartyName: draft.counterpartyName,
          counterpartyAccount: draft.counterpartyAccount,
          counterpartyIfsc: draft.counterpartyIfsc,
          amountMinor: draft.amountMinor,
          currency: draft.currency,
          memo: draft.memo,
          status: 'COMPLETED',
          createdAt: new Date().toISOString(),
        };

        setReceiptRecord({
          ...settled,
          sourceAccountName:
            settled.sourceAccountName || draft.sourceAccountName,
          counterpartyIfsc:
            settled.counterpartyIfsc || draft.counterpartyIfsc,
        });

        if (environment === 'LIVE') {
          dispatch(fetchAccounts());
          dispatch(fetchLedgerEntries(draft.sourceAccountId));
        }

        notify({
          title: 'Transfer Settled',
          message: `Sent ${formatMinorUnits(
            draft.amountMinor,
            draft.currency
          )} to ${draft.counterpartyName}.`,
          tone: 'success',
        });

        setCounterpartyName('');
        setCounterpartyAccount('');
        setCounterpartyIfsc('');
        setSelectedRecipientId('');
        setAmountInput('');
        setMemo('');
        setIdempotencyKey(createIdempotencyKey());
      } else {
        notify({
          title: 'Transfer Failed',
          message:
            res.payload ||
            'Submission failed. Retry with the same Idempotency-Key.',
          tone: 'error',
        });
      }
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError('');
    dispatch(clearTransferError());

    const cleanAccount = normalizeAccountNumber(counterpartyAccount);
    const cleanIfsc = normalizeIfscCode(counterpartyIfsc);
    const amountMinor = majorStringToMinorUnits(amountInput);

    if (!selectedAccount) {
      const msg = 'No source account is available for this workspace.';
      setValidationError(msg);
      notify({ title: 'No Source Account', message: msg, tone: 'error' });
      return;
    }
    if (!counterpartyName.trim()) {
      const msg = 'Enter or select a counterparty name.';
      setValidationError(msg);
      notify({ title: 'Validation Error', message: msg, tone: 'error' });
      return;
    }
    if (!ACCOUNT_NUMBER_REGEX.test(cleanAccount)) {
      const msg = 'Account number must be strictly 16 digits.';
      setValidationError(msg);
      notify({ title: 'Invalid Account Number', message: msg, tone: 'error' });
      return;
    }
    if (!RFLOW_IFSC_REGEX.test(cleanIfsc)) {
      const msg = 'IFSC code must follow the RFLO000xxxxxx format.';
      setValidationError(msg);
      notify({ title: 'Invalid IFSC Code', message: msg, tone: 'error' });
      return;
    }
    if (!amountMinor || amountMinor <= 0) {
      const msg = 'Enter a valid positive INR amount (e.g. 2500.00).';
      setValidationError(msg);
      notify({ title: 'Invalid Amount', message: msg, tone: 'error' });
      return;
    }

    if (mode === 'REQUEST') {
      dispatch(
        createGatewayPaymentRequest({
          idempotencyKey,
          sourceAccountId: selectedAccount.id,
          fromName: counterpartyName.trim(),
          fromAccount: `${cleanIfsc} • ${cleanAccount}`,
          counterpartyAccount: cleanAccount,
          counterpartyIfsc: cleanIfsc,
          amountMinor,
          currency,
          memo: memo.trim() || 'Payment request',
        })
      ).then((res) => {
        if (!res.error) {
          notify({
            title: 'Payment Request Created',
            message: `Requested ${formatMinorUnits(
              amountMinor,
              currency
            )} from ${counterpartyName.trim()}.`,
            tone: 'info',
          });
          setAmountInput('');
          setMemo('');
          setIdempotencyKey(createIdempotencyKey());
        } else {
          notify({
            title: 'Request Failed',
            message: res.payload || 'Unable to create payment request.',
            tone: 'error',
          });
        }
      });
      return;
    }

    const availableMinor = selectedAccount?.availableMinor ?? 0;
    if (amountMinor > availableMinor) {
      const msg = `Amount exceeds available balance of ${formatMinorUnits(
        availableMinor,
        currency
      )}.`;
      setValidationError(msg);
      notify({ title: 'Insufficient Balance', message: msg, tone: 'error' });
      return;
    }

    setPendingDraft({
      idempotencyKey,
      sourceAccountId: selectedAccount.id,
      sourceAccountNumber: selectedAccount.accountNumber || '',
      sourceAccountName: selectedAccount.name,
      counterpartyName: counterpartyName.trim(),
      counterpartyAccount: cleanAccount,
      counterpartyIfsc: cleanIfsc,
      amountMinor,
      currency,
      memo: memo.trim() || 'Direct transfer',
    });
  };

  const recipientDisplayLabel = selectedRecipient
    ? `${selectedRecipient.fullName || selectedRecipient.name} (${
        extractAccountAndIfsc(selectedRecipient).accountNumber
      })`
    : '-- Select an account or recipient --';

  return (
    <div className="space-y-6">
      {submitting && environment === 'LIVE' && (
        <div className="animate-ruflow-enter rounded-xl border border-[#D4E2B8] bg-[#F4F8EC] px-4 py-2.5 text-xs font-medium text-[#3D4E21] flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#556B2F] animate-ruflow-pulse" />
          <span>Dispatching idempotent transfer via Spring Cloud Gateway...</span>
        </div>
      )}

      <div className="animate-ruflow-enter flex flex-wrap gap-2">
        {[
          { id: 'SEND', label: 'Send Money' },
          { id: 'REQUEST', label: 'Request Payment' },
          { id: 'SCHEDULED', label: 'Scheduled & Recurring' },
        ].map((tab, idx) => (
          <button
            key={tab.id}
            type="button"
            style={{ animationDelay: `${idx * 45}ms` }}
            onClick={() => {
              setValidationError('');
              setRecipientDropdownOpen(false);
              dispatch(setTransferMode(tab.id));
            }}
            className={`animate-ruflow-enter px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
              mode === tab.id
                ? 'bg-[#556B2F] text-[#F7F9F2] shadow-sm -translate-y-0.5'
                : 'bg-white text-slate-700 border border-slate-200 hover:-translate-y-0.5 hover:shadow-2xs hover:bg-[#F4F8EC] hover:border-[#C6D6A5] hover:text-[#3D4E21]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {mode === 'SCHEDULED' ? (
        <div className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Scheduled &amp; Recurring Standing Instructions
              </h2>
              <p className="text-xs text-slate-500">
                Automated INR settlements executed with deterministic idempotency
                keys per cycle
              </p>
            </div>
            <button
              type="button"
              onClick={() => dispatch(setTransferMode('SEND'))}
              className="px-3.5 py-2 rounded-lg bg-[#556B2F] hover:bg-[#445725] active:scale-[0.98] text-[#F7F9F2] text-xs font-medium shadow-2xs transition-all"
            >
              + New One-Time Transfer
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-4">Beneficiary</th>
                  <th className="py-2.5 px-4">Cadence</th>
                  <th className="py-2.5 px-4">Next Execution</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 pl-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {SCHEDULED_TRANSFERS.map((item, idx) => (
                  <tr
                    key={item.id}
                    style={{ animationDelay: `${80 + idx * 55}ms` }}
                    className="animate-ruflow-enter hover:bg-[#F4F8EC]/60 transition-colors"
                  >
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-900">
                        {item.counterparty}
                      </div>
                      <div className="font-mono text-xs text-slate-500 tabular-nums">
                        {item.accountNumber} &bull; {item.ifscCode}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {item.cadence}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {item.nextRunDate}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-block text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#ECF3DC] text-[#3D4E21]">
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 pl-4 text-right font-semibold tabular-nums text-slate-900">
                      {formatMinorUnits(item.amountMinor, item.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div key={`mode-${mode}`} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmit}
            style={{ animationDelay: '70ms' }}
            className="animate-ruflow-enter lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4 shadow-2xs hover:shadow-sm transition-shadow duration-200"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                {mode === 'REQUEST'
                  ? 'Create Payment Request'
                  : 'Initiate Transfer'}
              </h2>
              <span className="text-xs font-mono text-slate-500 rounded-full bg-slate-50 border border-slate-200/80 px-2.5 py-0.5">
                Available:{' '}
                <strong className="text-slate-900 tabular-nums">
                  {formatMinorUnits(
                    selectedAccount?.availableMinor ?? 0,
                    currency
                  )}
                </strong>
              </span>
            </div>

            {beneficiaries.length > 0 && (
              <div className="relative">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pick Loaded Account / Recipient
                </label>
                <button
                  type="button"
                  aria-expanded={recipientDropdownOpen}
                  onClick={() => setRecipientDropdownOpen((prev) => !prev)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#F4F8EC]/50 hover:border-[#C6D6A5] px-3 py-2 text-sm text-left text-slate-900 flex items-center justify-between gap-2 transition-all focus:outline-none focus:ring-2 focus:ring-[#556B2F]"
                >
                  <span className="truncate">{recipientDisplayLabel}</span>
                  <svg
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                      recipientDropdownOpen ? 'rotate-180 text-[#3D4E21]' : ''
                    }`}
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>

                {recipientDropdownOpen && (
                  <div className="animate-ruflow-enter absolute left-0 right-0 mt-1.5 z-30 rounded-xl border border-[#C6D6A5] bg-white shadow-xl max-h-60 overflow-y-auto divide-y divide-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRecipientId('');
                        setRecipientDropdownOpen(false);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-xs text-slate-500 hover:bg-slate-50 transition-colors"
                    >
                      -- Clear selection / enter manually --
                    </button>
                    {beneficiaries.map((b) => {
                      const rid = String(
                        b.id ?? b.userId ?? b.accountNumber
                      );
                      const { accountNumber, ifscCode } =
                        extractAccountAndIfsc(b);
                      const active = selectedRecipientId === rid;
                      return (
                        <button
                          key={rid}
                          type="button"
                          onClick={() => handleSelectRecipient(b)}
                          className={`w-full px-3.5 py-2.5 text-left transition-colors flex items-center justify-between gap-3 ${
                            active
                              ? 'bg-[#F4F8EC] text-[#2F3E18]'
                              : 'hover:bg-[#F4F8EC]/60 text-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {b.fullName || b.name}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {accountNumber} &bull; {ifscCode}
                            </div>
                          </div>
                          {b.availableMinor !== undefined && (
                            <span className="text-[11px] font-mono font-medium text-[#3D4E21] tabular-nums shrink-0">
                              {formatMinorUnits(
                                Number(b.availableMinor),
                                b.currency || 'INR'
                              )}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Source Account
                </label>
                <select
                  value={selectedAccount?.id || ''}
                  onChange={(e) => {
                    setValidationError('');
                    setCustomSourceAccountId(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 hover:border-[#C6D6A5] px-3 py-2 text-sm text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-[#556B2F]"
                >
                  {allAccountIds.map((id) => {
                    const acc = accountsById[id];
                    return (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} (
                        {formatMinorUnits(acc.availableMinor, acc.currency)})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Counterparty Name
                </label>
                <input
                  type="text"
                  value={counterpartyName}
                  onChange={(e) => setCounterpartyName(e.target.value)}
                  placeholder="Recipient full name"
                  className="w-full rounded-lg border border-slate-200 hover:border-[#C6D6A5] px-3 py-2 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#556B2F]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  16-Digit Account Number
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={counterpartyAccount}
                  onChange={(e) =>
                    setCounterpartyAccount(
                      e.target.value.replace(/\D/g, '').slice(0, 16)
                    )
                  }
                  placeholder="16-digit account number"
                  className="w-full rounded-lg border border-slate-200 hover:border-[#C6D6A5] px-3 py-2 font-mono text-sm tabular-nums transition-colors focus:outline-none focus:ring-2 focus:ring-[#556B2F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  IFSC Code (RFLO000xxxxxx)
                </label>
                <input
                  type="text"
                  maxLength={13}
                  value={counterpartyIfsc}
                  onChange={(e) =>
                    setCounterpartyIfsc(
                      e.target.value.toUpperCase().slice(0, 13)
                    )
                  }
                  placeholder="RFLO000XXXXXX"
                  className="w-full rounded-lg border border-slate-200 hover:border-[#C6D6A5] px-3 py-2 font-mono text-sm uppercase transition-colors focus:outline-none focus:ring-2 focus:ring-[#556B2F]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Amount ({currency})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-slate-200 hover:border-[#C6D6A5] px-3 py-2 text-sm tabular-nums transition-colors focus:outline-none focus:ring-2 focus:ring-[#556B2F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reference / Memo
                </label>
                <input
                  type="text"
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder="Invoice or settlement reference"
                  className="w-full rounded-lg border border-slate-200 hover:border-[#C6D6A5] px-3 py-2 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#556B2F]"
                />
              </div>
            </div>

            <div className="rounded-lg bg-[#F4F8EC] border border-[#D4E2B8] p-3 flex items-center justify-between gap-3 hover:border-[#B8CC92] transition-colors">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#445725]">
                  Idempotency-Key Header
                </div>
                <div className="font-mono text-xs text-slate-700 truncate">
                  {idempotencyKey}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIdempotencyKey(createIdempotencyKey());
                  notify({
                    title: 'Idempotency Key Rotated',
                    message: 'Generated a fresh client key for the next transfer.',
                    tone: 'info',
                    durationMs: 2500,
                  });
                }}
                className="shrink-0 text-xs font-medium text-[#556B2F] hover:text-[#2F3E18] active:scale-[0.97] transition-all"
              >
                Rotate Key
              </button>
            </div>

            {validationError && (
              <div className="animate-ruflow-enter rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 flex items-center justify-between gap-2">
                <span>{validationError}</span>
                <button
                  type="button"
                  onClick={() => setValidationError('')}
                  className="shrink-0 font-medium underline hover:text-rose-900"
                >
                  Clear
                </button>
              </div>
            )}

            {lastError && (
              <div className="animate-ruflow-enter rounded-lg bg-rose-50 border border-rose-200 px-3 py-2.5 text-xs text-rose-700 flex items-center justify-between gap-3">
                <span>{lastError}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {mode === 'SEND' &&
                    selectedAccount &&
                    majorStringToMinorUnits(amountInput) > 0 && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() =>
                          executeTransfer({
                            idempotencyKey,
                            sourceAccountId: selectedAccount.id,
                            sourceAccountNumber:
                              selectedAccount.accountNumber || '',
                            sourceAccountName: selectedAccount.name,
                            counterpartyName: counterpartyName.trim(),
                            counterpartyAccount: counterpartyAccount
                              .replace(/\D/g, '')
                              .slice(0, 16),
                            counterpartyIfsc: counterpartyIfsc
                              .trim()
                              .toUpperCase(),
                            amountMinor: majorStringToMinorUnits(amountInput),
                            currency,
                            memo: memo.trim() || 'Direct transfer',
                          })
                        }
                        className="px-2.5 py-1 rounded bg-[#556B2F] hover:bg-[#445725] text-[#F7F9F2] font-medium transition-colors"
                      >
                        Retry Key
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => dispatch(clearTransferError())}
                    className="font-medium underline hover:text-rose-900"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-[#556B2F] hover:bg-[#445725] hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.99] disabled:opacity-60 text-[#F7F9F2] text-sm font-medium shadow-2xs transition-all duration-200"
            >
              {submitting
                ? 'Submitting...'
                : mode === 'REQUEST'
                  ? 'Send Payment Request'
                  : 'Review & Confirm Transfer'}
            </button>
          </form>

          <div className="lg:col-span-5 space-y-6">
            <div
              style={{ animationDelay: '130ms' }}
              className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs hover:shadow-sm hover:border-[#C6D6A5] transition-all duration-200"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Previous Transactions
                </h2>
                {selectedRecipient && (
                  <span className="animate-ruflow-enter font-mono text-xs text-[#3D4E21] bg-[#ECF3DC] px-2 py-0.5 rounded tabular-nums">
                    {extractAccountAndIfsc(selectedRecipient).accountNumber}
                  </span>
                )}
              </div>

              {previousTransactions.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Select a loaded account or recipient to preview their
                  previous transactions.
                </p>
              ) : (
                <div
                  key={selectedRecipientId || 'empty-tx'}
                  className="animate-ruflow-enter divide-y divide-slate-100 max-h-60 overflow-y-auto"
                >
                  {previousTransactions.map((tx, idx) => {
                    const isCredit = Number(tx.amountMinor) >= 0;
                    return (
                      <div
                        key={tx.id}
                        style={{ animationDelay: `${idx * 40}ms` }}
                        className="animate-ruflow-enter py-2.5 px-1.5 rounded-lg flex items-center justify-between gap-3 text-xs hover:bg-[#F4F8EC]/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">
                            {tx.counterparty}
                          </div>
                          <div className="text-slate-500 truncate">
                            {tx.description}
                          </div>
                        </div>
                        <span
                          className={`font-semibold tabular-nums shrink-0 ${
                            isCredit ? 'text-[#3D4E21]' : 'text-slate-900'
                          }`}
                        >
                          {isCredit ? '+' : ''}
                          {formatMinorUnits(
                            Number(tx.amountMinor || 0),
                            tx.currency || 'INR'
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {beneficiaries.length > 0 && (
              <div
                style={{ animationDelay: '190ms' }}
                className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs hover:shadow-sm hover:border-[#C6D6A5] transition-all duration-200"
              >
                <h2 className="text-sm font-semibold text-slate-900">
                  Saved Recipients ({beneficiaries.length})
                </h2>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                  {beneficiaries.map((ben, idx) => {
                    const rid = String(
                      ben.id ?? ben.userId ?? ben.accountNumber
                    );
                    const { accountNumber, ifscCode } =
                      extractAccountAndIfsc(ben);
                    const isSelected = selectedRecipientId === rid;
                    return (
                      <button
                        key={rid}
                        type="button"
                        style={{ animationDelay: `${220 + idx * 40}ms` }}
                        onClick={() => handleSelectRecipient(ben)}
                        className={`animate-ruflow-enter w-full text-left rounded-lg border p-3 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] ${
                          isSelected
                            ? 'border-[#556B2F] bg-[#F4F8EC] shadow-2xs'
                            : 'border-slate-100 hover:border-[#556B2F]/45 hover:bg-[#F4F8EC]/70 hover:shadow-2xs'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900">
                            {ben.fullName || ben.name}
                          </span>
                          {ben.availableMinor !== undefined && (
                            <span className="text-[11px] font-medium tabular-nums text-[#3D4E21]">
                              {formatMinorUnits(
                                Number(ben.availableMinor),
                                ben.currency || 'INR'
                              )}
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums mt-0.5">
                          {accountNumber} &bull; {ifscCode}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div
              style={{ animationDelay: '250ms' }}
              className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 space-y-3 shadow-2xs hover:shadow-sm hover:border-[#C6D6A5] transition-all duration-200"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                Payment Requests
              </h2>
              <div className="space-y-2.5">
                {paymentRequests.map((req, idx) => (
                  <div
                    key={req.id}
                    style={{ animationDelay: `${280 + idx * 45}ms` }}
                    className="animate-ruflow-enter rounded-lg border border-slate-100 hover:border-[#D4E2B8] hover:bg-[#F4F8EC]/40 p-3 flex items-center justify-between gap-3 transition-all duration-200"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {req.fromName}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {formatMinorUnits(
                          req.amountMinor,
                          req.currency || currency
                        )}{' '}
                        &bull; {req.status}
                      </div>
                    </div>
                    {req.status === 'PENDING' && (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            dispatch(
                              resolveGatewayPaymentRequest({
                                requestId: req.id,
                                status: 'ACCEPTED',
                              })
                            ).then((res) => {
                              if (!res.error) {
                                notify({
                                  title: 'Request Accepted',
                                  message: `Accepted payment request from ${req.fromName}.`,
                                  tone: 'success',
                                });
                              } else {
                                notify({
                                  title: 'Update Failed',
                                  message:
                                    res.payload ||
                                    'Unable to accept payment request.',
                                  tone: 'error',
                                });
                              }
                            });
                          }}
                          className="px-2.5 py-1 rounded bg-[#556B2F] hover:bg-[#445725] active:scale-[0.97] text-[#F7F9F2] text-xs font-medium transition-all"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            dispatch(
                              resolveGatewayPaymentRequest({
                                requestId: req.id,
                                status: 'DECLINED',
                              })
                            ).then((res) => {
                              if (!res.error) {
                                notify({
                                  title: 'Request Declined',
                                  message: `Declined payment request from ${req.fromName}.`,
                                  tone: 'warning',
                                });
                              } else {
                                notify({
                                  title: 'Update Failed',
                                  message:
                                    res.payload ||
                                    'Unable to decline payment request.',
                                  tone: 'error',
                                });
                              }
                            });
                          }}
                          className="px-2.5 py-1 rounded border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 active:scale-[0.97] transition-all"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {records.length > 0 && (
              <div
                style={{ animationDelay: '310ms' }}
                className="animate-ruflow-enter rounded-xl border border-slate-200 bg-white p-5 space-y-2 shadow-2xs hover:shadow-sm hover:border-[#C6D6A5] transition-all duration-200"
              >
                <h2 className="text-sm font-semibold text-slate-900">
                  Session Transfers ({records.length})
                </h2>
                {records.map((rec, idx) => (
                  <button
                    key={rec.id}
                    type="button"
                    style={{ animationDelay: `${340 + idx * 40}ms` }}
                    onClick={() => setReceiptRecord(rec)}
                    className="animate-ruflow-enter w-full text-left text-xs border-t border-slate-100 pt-2 flex items-center justify-between hover:bg-[#F4F8EC]/70 hover:translate-x-0.5 rounded px-1.5 py-1.5 transition-all duration-150"
                  >
                    <span className="font-medium text-slate-800">
                      {rec.counterpartyName}
                    </span>
                    <span className="font-semibold tabular-nums text-[#3D4E21]">
                      -{formatMinorUnits(rec.amountMinor, rec.currency || currency)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {pendingDraft && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-transfer-title"
          className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4"
        >
          <div className="animate-ruflow-enter w-full max-w-md rounded-2xl border border-[#C6D6A5] bg-white shadow-2xl overflow-hidden">
            <div
              style={{ backgroundColor: '#556B2F' }}
              className="px-6 py-4 text-[#F7F9F2] flex items-center justify-between"
            >
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#D9F99D]">
                  Idempotent Transfer Check
                </p>
                <h3 id="confirm-transfer-title" className="text-base font-semibold">
                  Confirm Transfer Details
                </h3>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setPendingDraft(null)}
                aria-label="Close confirmation modal"
                className="text-lg leading-none text-[#DCE5C8] hover:text-white px-1 transition-colors"
              >
                &times;
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="rounded-xl bg-[#F4F8EC] border border-[#D4E2B8] p-4 flex items-center justify-between">
                <span className="font-medium text-[#3D4E21]">Transfer Amount</span>
                <span className="text-xl font-bold tabular-nums text-[#2F3E18]">
                  {formatMinorUnits(
                    pendingDraft.amountMinor,
                    pendingDraft.currency
                  )}
                </span>
              </div>

              <dl className="space-y-2.5 divide-y divide-slate-100">
                <div className="pt-1 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Source Account</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {pendingDraft.sourceAccountName}
                  </dd>
                </div>
                <div className="pt-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Counterparty</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {pendingDraft.counterpartyName}
                  </dd>
                </div>
                <div className="pt-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">16-Digit Account</dt>
                  <dd className="font-mono text-slate-700 tabular-nums text-right">
                    {pendingDraft.counterpartyAccount}
                  </dd>
                </div>
                <div className="pt-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">IFSC Code</dt>
                  <dd className="font-mono text-slate-700 text-right">
                    {pendingDraft.counterpartyIfsc}
                  </dd>
                </div>
                <div className="pt-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Memo</dt>
                  <dd className="text-slate-800 text-right">
                    {pendingDraft.memo}
                  </dd>
                </div>
                <div className="pt-2.5 flex items-start justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">Idempotency-Key</dt>
                  <dd className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#ECF3DC] text-[#3D4E21] break-all text-right">
                    {pendingDraft.idempotencyKey}
                  </dd>
                </div>
              </dl>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setPendingDraft(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium hover:bg-slate-50 active:scale-[0.98] transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => executeTransfer(pendingDraft)}
                  className="px-4 py-2 rounded-lg bg-[#556B2F] hover:bg-[#445725] active:scale-[0.98] disabled:opacity-60 text-[#F7F9F2] font-medium transition-all"
                >
                  {submitting ? 'Submitting...' : 'Confirm & Send'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {receiptRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-transfer-title"
          className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4"
        >
          <div className="animate-ruflow-enter w-full max-w-md rounded-2xl border border-[#C6D6A5] bg-white shadow-2xl overflow-hidden">
            <div
              style={{ backgroundColor: '#556B2F' }}
              className="px-6 py-4 text-[#F7F9F2] flex items-center justify-between"
            >
              <div>
                <span className="inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-[#3D4E21] text-[#D9F99D]">
                  {receiptRecord.status || 'COMPLETED'}
                </span>
                <h3
                  id="receipt-transfer-title"
                  className="mt-1 text-base font-semibold"
                >
                  Transfer Receipt Summary
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptRecord(null)}
                aria-label="Close receipt modal"
                className="text-lg leading-none text-[#DCE5C8] hover:text-white px-1 transition-colors"
              >
                &times;
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="rounded-xl bg-[#F4F8EC] border border-[#D4E2B8] p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-[#445725]">Settled Amount</div>
                  <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                    Ref: {receiptRecord.id}
                  </div>
                </div>
                <span className="text-xl font-bold tabular-nums text-[#2F3E18]">
                  {formatMinorUnits(
                    receiptRecord.amountMinor,
                    receiptRecord.currency || currency
                  )}
                </span>
              </div>

              <dl className="space-y-2.5 divide-y divide-slate-100">
                <div className="pt-1 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Source Account</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {receiptRecord.sourceAccountName ||
                      accountsById[receiptRecord.sourceAccountId]?.name ||
                      receiptRecord.sourceAccountId}
                  </dd>
                </div>
                <div className="pt-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Counterparty</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {receiptRecord.counterpartyName}
                  </dd>
                </div>
                <div className="pt-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">16-Digit Account</dt>
                  <dd className="font-mono text-slate-700 tabular-nums text-right">
                    {receiptRecord.counterpartyAccount}
                  </dd>
                </div>
                {receiptRecord.counterpartyIfsc && (
                  <div className="pt-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">IFSC Code</dt>
                    <dd className="font-mono text-slate-700 text-right">
                      {receiptRecord.counterpartyIfsc}
                    </dd>
                  </div>
                )}
                <div className="pt-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Memo</dt>
                  <dd className="text-slate-800 text-right">
                    {receiptRecord.memo}
                  </dd>
                </div>
                <div className="pt-2.5 flex items-start justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">Idempotency-Key</dt>
                  <dd className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#ECF3DC] text-[#3D4E21] break-all text-right">
                    {receiptRecord.idempotencyKey}
                  </dd>
                </div>
                {receiptRecord.createdAt && (
                  <div className="pt-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Timestamp</dt>
                    <dd className="font-mono text-[11px] text-slate-600 text-right">
                      {receiptRecord.createdAt}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setReceiptRecord(null)}
                  className="px-4 py-2 rounded-lg bg-[#556B2F] hover:bg-[#445725] active:scale-[0.98] text-[#F7F9F2] font-medium transition-all"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}