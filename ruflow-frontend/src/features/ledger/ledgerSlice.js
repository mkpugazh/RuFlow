import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { gatewayRequest, isGatewayLiveMode } from '../../utils/apiClient';

const initialEntries = [
  {
    id: 'TX-90415',
    accountId: 'acc_test_02',
    accountNumber: '1001200230034002',
    timestamp: '2026-11-18T10:25:05Z',
    counterparty: 'Aarav Sharma',
    counterpartyAccount: '1001200230034001',
    counterpartyIfsc: 'RFLO000101A01',
    description: 'Incoming settlement from Aarav',
    direction: 'CREDIT',
    debitAccount: '1010 Cash Clearing',
    creditAccount: '4010 Client Settlements',
    amountMinor: 450000,
    runningBalanceMinor: 18500000,
    currency: 'INR',
    status: 'COMPLETED',
  },
  {
    id: 'TX-90395',
    accountId: 'acc_test_02',
    accountNumber: '1001200230034002',
    timestamp: '2026-11-14T11:50:00Z',
    counterparty: 'Metro Office Supplies',
    counterpartyAccount: '9900110022003303',
    counterpartyIfsc: 'RFLO000903C03',
    description: 'Operations card office consumables',
    direction: 'DEBIT',
    debitAccount: '5040 Facilities',
    creditAccount: '1010 Cash Clearing',
    amountMinor: -164000,
    runningBalanceMinor: 18050000,
    currency: 'INR',
    status: 'COMPLETED',
  },
];

function normalizeDigits16(value) {
  if (!value) return '';
  const digits = String(value).replace(/\D/g, '');
  return digits.length === 16 ? digits : '';
}

function normalizeEntry(raw, fallbackAccountId = '', fallbackAccountNumber = '') {
  const rawAmount = Number(raw?.amountMinor ?? raw?.amount_minor ?? 0);
  const rawDirection = String(
    raw?.direction || (rawAmount < 0 ? 'DEBIT' : 'CREDIT')
  ).toUpperCase();
  const direction = rawDirection === 'DEBIT' ? 'DEBIT' : 'CREDIT';
  const signedAmount =
    direction === 'DEBIT' ? -Math.abs(rawAmount) : Math.abs(rawAmount);

  const accNum =
    normalizeDigits16(raw?.accountNumber ?? raw?.account_number) ||
    normalizeDigits16(fallbackAccountNumber);

  return {
    id: String(
      raw?.id || `TX-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
    ),
    accountId: String(raw?.accountId ?? raw?.account_id ?? fallbackAccountId ?? ''),
    accountNumber: accNum,
    timestamp: String(
      raw?.timestamp ||
        raw?.occurredAt ||
        raw?.occurred_at ||
        raw?.createdAt ||
        raw?.created_at ||
        new Date().toISOString()
    ),
    counterparty: String(raw?.counterparty || 'RuFlow Counterparty'),
    counterpartyAccount: normalizeDigits16(
      raw?.counterpartyAccount ?? raw?.counterparty_account
    ),
    counterpartyIfsc: String(
      raw?.counterpartyIfsc ?? raw?.counterparty_ifsc ?? ''
    ).trim(),
    description: String(raw?.description || 'Ledger settlement'),
    direction,
    debitAccount: String(
      raw?.debitAccount ?? raw?.debit_account ?? '2010 Accounts Payable'
    ),
    creditAccount: String(
      raw?.creditAccount ?? raw?.credit_account ?? '1010 Cash Clearing'
    ),
    amountMinor: signedAmount,
    runningBalanceMinor: Number(
      raw?.runningBalanceMinor ?? raw?.running_balance_minor ?? 0
    ),
    currency: String(raw?.currency || 'INR').toUpperCase(),
    status: String(raw?.status || 'COMPLETED').toUpperCase(),
  };
}

export const fetchLedgerEntries = createAsyncThunk(
  'ledger/fetchLedgerEntries',
  async (accountArg, thunkAPI) => {
    const accountId =
      typeof accountArg === 'string'
        ? accountArg
        : String(accountArg?.accountId || '');
    const accountNumber =
      typeof accountArg === 'object'
        ? normalizeDigits16(accountArg?.accountNumber)
        : '';

    if (!isGatewayLiveMode()) {
      return initialEntries;
    }

    try {
      const txParams = new URLSearchParams();
      if (accountNumber) txParams.set('accountNumber', accountNumber);
      if (accountId) txParams.set('accountId', accountId);
      const txUrl = txParams.toString()
        ? `/transfers/transactions?${txParams.toString()}`
        : '/transfers/transactions';

      const ledgerUrl = accountId
        ? `/accounts/${encodeURIComponent(accountId)}/ledger`
        : '/ledger';

      const [txRes, ledgerRes] = await Promise.allSettled([
        gatewayRequest(txUrl, { method: 'GET', signal: thunkAPI.signal }),
        gatewayRequest(ledgerUrl, { method: 'GET', signal: thunkAPI.signal }),
      ]);

      const txList =
        txRes.status === 'fulfilled'
          ? Array.isArray(txRes.value.data)
            ? txRes.value.data
            : txRes.value.data?.transactions || txRes.value.data?.content || []
          : [];

      const ledgerList =
        ledgerRes.status === 'fulfilled'
          ? Array.isArray(ledgerRes.value.data)
            ? ledgerRes.value.data
            : ledgerRes.value.data?.entries || ledgerRes.value.data?.content || []
          : [];

      if (
        txRes.status === 'rejected' &&
        ledgerRes.status === 'rejected' &&
        !accountNumber &&
        !accountId
      ) {
        throw txRes.reason;
      }

      const merged = new Map();
      for (const row of [...txList, ...ledgerList]) {
        const normalized = normalizeEntry(row, accountId, accountNumber);
        if (!merged.has(normalized.id)) {
          merged.set(normalized.id, normalized);
        }
      }

      return Array.from(merged.values()).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Unable to load ledger entries from Gateway.'
      );
    }
  }
);

const initialState = {
  entries: initialEntries,
  selectedEntryId: null,
  status: 'idle',
  error: null,
  filters: {
    query: '',
    direction: 'ALL',
    status: 'ALL',
  },
};

export const ledgerSlice = createSlice({
  name: 'ledger',
  initialState,
  reducers: {
    prependLedgerEntry(state, action) {
      const normalized = normalizeEntry(action.payload);
      const exists = state.entries.some((e) => e.id === normalized.id);
      if (!exists) {
        state.entries.unshift(normalized);
      }
    },
    selectLedgerEntry(state, action) {
      state.selectedEntryId = action.payload;
    },
    updateLedgerFilters(state, action) {
      state.filters = { ...state.filters, ...action.payload };
    },
    resetLedgerFilters(state) {
      state.filters = { query: '', direction: 'ALL', status: 'ALL' };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLedgerEntries.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchLedgerEntries.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.entries = action.payload;
      })
      .addCase(fetchLedgerEntries.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || 'Failed to fetch ledger entries.';
      });
  },
});

export const {
  prependLedgerEntry,
  selectLedgerEntry,
  updateLedgerFilters,
  resetLedgerFilters,
} = ledgerSlice.actions;
export default ledgerSlice.reducer;