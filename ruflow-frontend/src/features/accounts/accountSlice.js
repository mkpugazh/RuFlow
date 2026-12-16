import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { gatewayRequest, getGatewayOperator } from '../../utils/apiClient';

function toSafeInt(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.trunc(num) : fallback;
}

function normalizeAccount(raw, existing) {
  const id = String(raw?.id ?? raw?.accountId ?? existing?.id ?? '').trim();
  const availableMinor = toSafeInt(
    raw?.availableMinor ?? raw?.availableBalanceMinor ?? existing?.availableMinor,
    0
  );

  return {
    id,
    name:
      raw?.name ||
      raw?.ownerName ||
      existing?.name ||
      (id ? `Account (${id.slice(0, 8)})` : 'Account'),
    ownerName: raw?.ownerName ?? existing?.ownerName ?? null,
    email: raw?.email
      ? String(raw.email).trim().toLowerCase()
      : existing?.email ?? null,
    role: raw?.role ?? existing?.role ?? null,
    accountNumber: raw?.accountNumber ?? existing?.accountNumber ?? null,
    ifscCode: raw?.ifscCode ?? existing?.ifscCode ?? null,
    accountType: raw?.accountType ?? existing?.accountType ?? null,
    currency: raw?.currency || existing?.currency || 'INR',
    status: raw?.status || existing?.status || 'ACTIVE',
    availableMinor,
    pendingHoldsMinor: toSafeInt(
      raw?.pendingHoldsMinor ?? existing?.pendingHoldsMinor,
      0
    ),
    monthlyInflowMinor: toSafeInt(
      raw?.monthlyInflowMinor ?? existing?.monthlyInflowMinor,
      0
    ),
    monthlyOutflowMinor: toSafeInt(
      raw?.monthlyOutflowMinor ?? existing?.monthlyOutflowMinor,
      0
    ),
    createdAt: raw?.createdAt ?? existing?.createdAt ?? null,
  };
}

function scopeLiveAccounts(accountsList, operatorEmail) {
  const normalizedEmail = String(
    operatorEmail ?? getGatewayOperator()?.email ?? ''
  )
    .trim()
    .toLowerCase();

  const normalized = (Array.isArray(accountsList) ? accountsList : [])
    .map((item) => normalizeAccount(item))
    .filter((acc) => acc.id);

  if (normalized.length === 0) {
    return [];
  }

  if (normalizedEmail) {
    const matched = normalized.find((acc) => acc.email === normalizedEmail);
    return matched ? [matched] : normalized.slice(0, 1);
  }

  return normalized.slice(0, 1);
}

export const fetchAccounts = createAsyncThunk(
  'accounts/fetchAccounts',
  async (explicitEmail, thunkAPI) => {
    const operator = getGatewayOperator();
    const targetEmail = String(explicitEmail ?? operator?.email ?? '')
      .trim()
      .toLowerCase();

    if (!targetEmail) {
      return [];
    }

    try {
      const { data } = await gatewayRequest('/accounts', {
        method: 'GET',
        operator: { email: targetEmail, name: operator?.name },
        signal: thunkAPI.signal,
      });
      const list = Array.isArray(data) ? data : data?.accounts || [];
      return scopeLiveAccounts(list, targetEmail);
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Unable to load accounts from Gateway.'
      );
    }
  }
);

const initialState = {
  byId: {},
  allIds: [],
  status: 'idle',
  error: null,
};

function writeAccountsState(state, accounts) {
  state.byId = {};
  state.allIds = [];
  for (const account of accounts) {
    state.byId[account.id] = account;
    state.allIds.push(account.id);
  }
}

export const accountSlice = createSlice({
  name: 'accounts',
  initialState,
  reducers: {
    clearAccounts(state) {
      state.byId = {};
      state.allIds = [];
      state.status = 'idle';
      state.error = null;
    },
    setAccounts(state, action) {
      const scoped = scopeLiveAccounts(action.payload || []);
      writeAccountsState(state, scoped);
      state.status = 'succeeded';
      state.error = null;
    },
    adjustAccountBalanceMinor(state, action) {
      const { accountId, deltaMinor } = action.payload || {};
      const delta = toSafeInt(deltaMinor, 0);
      const account = state.byId[accountId];
      if (!account || delta === 0) return;

      const nextAvailable = account.availableMinor + delta;
      account.availableMinor = Math.max(0, nextAvailable);
      if (delta < 0) {
        account.monthlyOutflowMinor += Math.abs(delta);
      } else {
        account.monthlyInflowMinor += delta;
      }
    },
    setAccountsStatus(state, action) {
      state.status = action.payload?.status ?? state.status;
      state.error = action.payload?.error ?? null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase('RESET_ALL_STATE', (state) => {
        state.byId = {};
        state.allIds = [];
        state.status = 'idle';
        state.error = null;
      })
      .addCase(fetchAccounts.pending, (state) => {
        state.byId = {};
        state.allIds = [];
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchAccounts.fulfilled, (state, action) => {
        const scoped = scopeLiveAccounts(action.payload || []);
        writeAccountsState(state, scoped);
        state.status = 'succeeded';
        state.error = null;
      })
      .addCase(fetchAccounts.rejected, (state, action) => {
        state.byId = {};
        state.allIds = [];
        state.status = 'failed';
        state.error = action.payload || 'Failed to fetch accounts.';
      });
  },
});

export const {
  clearAccounts,
  setAccounts,
  adjustAccountBalanceMinor,
  setAccountsStatus,
} = accountSlice.actions;
export default accountSlice.reducer;