import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { gatewayRequest, getGatewayOperator } from '../../utils/apiClient';
import { adjustAccountBalanceMinor } from '../accounts/accountSlice';
import { prependLedgerEntry } from '../ledger/ledgerSlice';
import { appendAuditLog } from '../audit/auditSlice';

const initialState = {
  mode: 'SEND',
  beneficiaries: [],
  beneficiariesStatus: 'idle',
  paymentRequests: [],
  records: [],
  submitting: false,
  lastError: null,
};

function getActorEmail() {
  return getGatewayOperator()?.email || 'operator@ruflow.io';
}

export const fetchTransfers = createAsyncThunk(
  'transfers/fetchTransfers',
  async (_, thunkAPI) => {
    try {
      const { data } = await gatewayRequest('/transfers', {
        method: 'GET',
        signal: thunkAPI.signal,
      });
      return Array.isArray(data) ? data : data?.transfers || [];
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Unable to load transfers from Gateway.'
      );
    }
  }
);

export const fetchTransferRecipients = createAsyncThunk(
  'transfers/fetchTransferRecipients',
  async (_, thunkAPI) => {
    try {
      const { data } = await gatewayRequest('/transfers/recipients', {
        method: 'GET',
        signal: thunkAPI.signal,
      });
      return Array.isArray(data) ? data : data?.recipients || [];
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Unable to load recipients from Gateway.'
      );
    }
  }
);

export const fetchGatewayPaymentRequests = createAsyncThunk(
  'transfers/fetchGatewayPaymentRequests',
  async (_, thunkAPI) => {
    try {
      const { data } = await gatewayRequest('/transfers/requests', {
        method: 'GET',
        signal: thunkAPI.signal,
      });
      return Array.isArray(data) ? data : data?.requests || [];
    } catch (err) {
      if (err?.status === 404) {
        return [];
      }
      return thunkAPI.rejectWithValue(
        err?.message || 'Unable to load payment requests.'
      );
    }
  }
);

export const createGatewayPaymentRequest = createAsyncThunk(
  'transfers/createGatewayPaymentRequest',
  async (input, thunkAPI) => {
    try {
      const requestItem = {
        id: `req_${Date.now()}`,
        idempotencyKey: input.idempotencyKey,
        sourceAccountId: input.sourceAccountId,
        fromName: input.fromName,
        fromAccount: input.fromAccount,
        fromIfsc: input.fromIfsc || input.counterpartyIfsc || '',
        amountMinor: input.amountMinor,
        currency: input.currency || 'INR',
        memo: input.memo || 'Payment request',
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      };

      const { data } = await gatewayRequest('/transfers/requests', {
        method: 'POST',
        idempotencyKey: input.idempotencyKey,
        body: requestItem,
        signal: thunkAPI.signal,
      });
      return { ...requestItem, ...(data || {}) };
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Unable to create payment request.'
      );
    }
  }
);

export const resolveGatewayPaymentRequest = createAsyncThunk(
  'transfers/resolveGatewayPaymentRequest',
  async ({ requestId, status }, thunkAPI) => {
    try {
      const { data } = await gatewayRequest(
        `/transfers/requests/${encodeURIComponent(requestId)}`,
        {
          method: 'PATCH',
          body: { status },
          signal: thunkAPI.signal,
        }
      );
      return { requestId, status: data?.status || status };
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Unable to update payment request.'
      );
    }
  }
);

export const submitIdempotentTransfer = createAsyncThunk(
  'transfers/submitIdempotentTransfer',
  async (input, thunkAPI) => {
    if (!Number.isSafeInteger(input?.amountMinor) || input.amountMinor <= 0) {
      return thunkAPI.rejectWithValue(
        'Amount must be a positive integer in minor units (paise).'
      );
    }

    try {
      const nowIso = new Date().toISOString();
      const preState = thunkAPI.getState();
      const alreadyRecorded = preState.transfers.records.some(
        (r) => r.idempotencyKey === input.idempotencyKey
      );

      const res = await gatewayRequest('/transfers', {
        method: 'POST',
        idempotencyKey: input.idempotencyKey,
        body: {
          sourceAccountId: input.sourceAccountId,
          sourceAccountNumber: input.sourceAccountNumber || null,
          destinationAccountId: input.destinationAccountId || null,
          counterpartyName: input.counterpartyName,
          counterpartyAccount: input.counterpartyAccount,
          counterpartyIfsc: input.counterpartyIfsc || null,
          amountMinor: input.amountMinor,
          currency: input.currency || 'INR',
          memo: input.memo,
        },
        signal: thunkAPI.signal,
      });

      const correlationId =
        res.correlationId || `corr-${Math.random().toString(16).slice(2, 10)}`;
      const statusCode = res.status || 201;
      const serverRecord = res.data;

      const state = thunkAPI.getState();
      const sourceAccount = state.accounts.byId[input.sourceAccountId];
      const nextSourceBalanceMinor = Math.max(
        0,
        (sourceAccount?.availableMinor ?? 0) - input.amountMinor
      );

      const record = {
        id: serverRecord?.id || `trf_${Date.now()}`,
        idempotencyKey: serverRecord?.idempotencyKey || input.idempotencyKey,
        sourceAccountId: serverRecord?.sourceAccountId || input.sourceAccountId,
        destinationAccountId:
          serverRecord?.destinationAccountId || input.destinationAccountId || null,
        counterpartyName:
          serverRecord?.counterpartyName || input.counterpartyName,
        counterpartyAccount:
          serverRecord?.counterpartyAccount || input.counterpartyAccount,
        counterpartyIfsc:
          serverRecord?.counterpartyIfsc || input.counterpartyIfsc || null,
        amountMinor: Number(serverRecord?.amountMinor ?? input.amountMinor),
        currency: serverRecord?.currency || input.currency || 'INR',
        memo: serverRecord?.memo || input.memo,
        status: serverRecord?.status || 'COMPLETED',
        createdAt: serverRecord?.createdAt || nowIso,
      };

      const isReplay = alreadyRecorded || statusCode === 200;
      if (!isReplay) {
        thunkAPI.dispatch(
          adjustAccountBalanceMinor({
            accountId: input.sourceAccountId,
            deltaMinor: -input.amountMinor,
          })
        );

        if (input.destinationAccountId) {
          thunkAPI.dispatch(
            adjustAccountBalanceMinor({
              accountId: input.destinationAccountId,
              deltaMinor: input.amountMinor,
            })
          );
        }

        thunkAPI.dispatch(
          prependLedgerEntry({
            id: `TX-${String(Date.now()).slice(-5)}`,
            accountId: input.sourceAccountId,
            timestamp: record.createdAt,
            counterparty: record.counterpartyName,
            description: record.memo || 'Idempotent transfer execution',
            direction: 'DEBIT',
            debitAccount: '2010 Accounts Payable',
            creditAccount: input.destinationAccountId
              ? '1020 Treasury Clearing'
              : '1010 Cash Clearing',
            amountMinor: -record.amountMinor,
            runningBalanceMinor: nextSourceBalanceMinor,
            currency: record.currency,
            status: 'COMPLETED',
          })
        );
      }

      thunkAPI.dispatch(
        appendAuditLog({
          id: `aud_${Date.now()}`,
          timestamp: nowIso,
          actor: getActorEmail(),
          service: 'TRANSFER-SVC',
          action: input.destinationAccountId
            ? 'INTER_ACCOUNT_TRANSFER'
            : 'CREATE_TRANSFER',
          correlationId,
          idempotencyKey: input.idempotencyKey,
          statusCode,
          outcome: 'SUCCESS',
        })
      );

      return record;
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message ||
          'Transfer submission failed. Safe to retry with the same Idempotency-Key.'
      );
    }
  }
);

export const transferSlice = createSlice({
  name: 'transfers',
  initialState,
  reducers: {
    setTransferMode(state, action) {
      state.mode = action.payload;
      state.lastError = null;
    },
    addPaymentRequest(state, action) {
      if (!action.payload) return;
      const exists = state.paymentRequests.some(
        (item) => item.id === action.payload.id
      );
      if (!exists) {
        state.paymentRequests.unshift(action.payload);
      }
    },
    resolvePaymentRequest(state, action) {
      const { requestId, status } = action.payload || {};
      const req = state.paymentRequests.find((item) => item.id === requestId);
      if (req) {
        req.status = status;
      }
    },
    clearTransferError(state) {
      state.lastError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase('RESET_ALL_STATE', (state) => {
        state.mode = initialState.mode;
        state.beneficiaries = [];
        state.beneficiariesStatus = 'idle';
        state.paymentRequests = [];
        state.records = [];
        state.submitting = false;
        state.lastError = null;
      })
      .addCase(fetchTransfers.fulfilled, (state, action) => {
        state.records = action.payload;
      })
      .addCase(fetchTransferRecipients.pending, (state) => {
        state.beneficiariesStatus = 'loading';
      })
      .addCase(fetchTransferRecipients.fulfilled, (state, action) => {
        state.beneficiariesStatus = 'succeeded';
        state.beneficiaries = action.payload;
      })
      .addCase(fetchTransferRecipients.rejected, (state) => {
        state.beneficiariesStatus = 'failed';
      })
      .addCase(fetchGatewayPaymentRequests.fulfilled, (state, action) => {
        state.paymentRequests = action.payload;
      })
      .addCase(createGatewayPaymentRequest.pending, (state) => {
        state.submitting = true;
        state.lastError = null;
      })
      .addCase(createGatewayPaymentRequest.fulfilled, (state, action) => {
        state.submitting = false;
        const exists = state.paymentRequests.some(
          (item) => item.id === action.payload.id
        );
        if (!exists) {
          state.paymentRequests.unshift(action.payload);
        }
      })
      .addCase(createGatewayPaymentRequest.rejected, (state, action) => {
        state.submitting = false;
        state.lastError = action.payload ?? 'Unable to create payment request.';
      })
      .addCase(resolveGatewayPaymentRequest.fulfilled, (state, action) => {
        const { requestId, status } = action.payload;
        const req = state.paymentRequests.find((item) => item.id === requestId);
        if (req) {
          req.status = status;
        }
      })
      .addCase(submitIdempotentTransfer.pending, (state) => {
        state.submitting = true;
        state.lastError = null;
      })
      .addCase(submitIdempotentTransfer.fulfilled, (state, action) => {
        state.submitting = false;
        const exists = state.records.some(
          (r) => r.idempotencyKey === action.payload.idempotencyKey
        );
        if (!exists) {
          state.records.unshift(action.payload);
        }
      })
      .addCase(submitIdempotentTransfer.rejected, (state, action) => {
        state.submitting = false;
        state.lastError = action.payload ?? 'Unable to complete transfer.';
      });
  },
});

export const {
  setTransferMode,
  addPaymentRequest,
  resolvePaymentRequest,
  clearTransferError,
} = transferSlice.actions;
export default transferSlice.reducer;