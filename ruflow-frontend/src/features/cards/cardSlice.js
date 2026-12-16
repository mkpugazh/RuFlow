import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { gatewayRequest, getGatewayOperator } from '../../utils/apiClient';
import { appendAuditLog } from '../audit/auditSlice';
import { createIdempotencyKey } from '../../utils/currency';

function isNotFoundError(err) {
  const msg = err?.message || '';
  return err?.status === 404 || /\b404\b|not found/i.test(msg);
}

function toSafeNumber(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function normalizeCard(raw, existing) {
  const digitsOnly = String(raw?.last4 ?? existing?.last4 ?? '').replace(/\D/g, '');
  const last4 = (digitsOnly || '0000').slice(-4).padStart(4, '0');
  return {
    id: String(raw?.id ?? existing?.id ?? `crd_${Date.now()}`),
    accountId: raw?.accountId ?? existing?.accountId ?? null,
    accountNumber: raw?.accountNumber ? String(raw.accountNumber) : existing?.accountNumber ?? null,
    holderEmail: raw?.holderEmail
      ? String(raw.holderEmail).trim().toLowerCase()
      : existing?.holderEmail ?? null,
    label: raw?.label || existing?.label || 'RuFlow Card',
    holderName: raw?.holderName || existing?.holderName || '',
    last4,
    cardNumber:
      raw?.cardNumber ?? existing?.cardNumber ?? `453289103402${last4}`,
    expiry: raw?.expiry || existing?.expiry || '12/29',
    cvv: String(raw?.cvv ?? existing?.cvv ?? '***'),
    network: raw?.network || existing?.network || 'VISA',
    type: raw?.type || raw?.cardType || existing?.type || 'VIRTUAL',
    frozen: Boolean(raw?.frozen ?? existing?.frozen ?? false),
    onlineEnabled: Boolean(raw?.onlineEnabled ?? existing?.onlineEnabled ?? true),
    internationalEnabled: Boolean(
      raw?.internationalEnabled ?? existing?.internationalEnabled ?? false
    ),
    contactlessEnabled: Boolean(
      raw?.contactlessEnabled ?? existing?.contactlessEnabled ?? false
    ),
    perTxLimitMinor: toSafeNumber(
      raw?.perTxLimitMinor ?? existing?.perTxLimitMinor,
      150000
    ),
    monthlyLimitMinor: toSafeNumber(
      raw?.monthlyLimitMinor ?? existing?.monthlyLimitMinor,
      500000
    ),
    monthlySpentMinor: toSafeNumber(
      raw?.monthlySpentMinor ?? existing?.monthlySpentMinor,
      0
    ),
    currency: raw?.currency || existing?.currency || 'INR',
  };
}

function getActorEmail() {
  return getGatewayOperator()?.email || 'operator@ruflow.io';
}

export const fetchCards = createAsyncThunk(
  'cards/fetchCards',
  async (accountFilter, thunkAPI) => {
    try {
      const query = accountFilter
        ? `?accountId=${encodeURIComponent(accountFilter)}`
        : '';
      const { data } = await gatewayRequest(`/cards${query}`, {
        method: 'GET',
        signal: thunkAPI.signal,
      });
      const list = Array.isArray(data) ? data : data?.cards || [];
      return {
        cards: list.map((item) => normalizeCard(item)),
      };
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Unable to load cards from Gateway.'
      );
    }
  }
);

export const createVirtualCard = createAsyncThunk(
  'cards/createVirtualCard',
  async (input, thunkAPI) => {
    const idempotencyKey = createIdempotencyKey();
    try {
      const res = await gatewayRequest('/cards', {
        method: 'POST',
        idempotencyKey,
        body: {
          accountId: input.accountId,
          accountNumber: input.accountNumber || null,
          label: input.label,
          holderName: input.holderName,
          network: input.network || 'VISA',
          type: input.type || 'VIRTUAL',
          currency: input.currency || 'INR',
          perTxLimitMinor: input.perTxLimitMinor,
          monthlyLimitMinor: input.monthlyLimitMinor,
        },
        signal: thunkAPI.signal,
      });

      const cardPayload = { ...input, ...(res.data || {}) };

      thunkAPI.dispatch(
        appendAuditLog({
          id: `aud_${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: getActorEmail(),
          service: 'CARD-SVC',
          action: 'ISSUE_CARD',
          correlationId: res.correlationId,
          idempotencyKey,
          statusCode: res.status || 201,
          outcome: 'SUCCESS',
        })
      );

      return normalizeCard(cardPayload);
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Failed to issue virtual card.'
      );
    }
  }
);

export const syncCardFreeze = createAsyncThunk(
  'cards/syncCardFreeze',
  async ({ cardId, frozen }, thunkAPI) => {
    const idempotencyKey = createIdempotencyKey();
    try {
      let nextFrozen = Boolean(frozen);
      let correlationId = `corr-${Math.random().toString(16).slice(2, 10)}`;

      try {
        const res = await gatewayRequest(
          `/cards/${encodeURIComponent(cardId)}/freeze`,
          {
            method: 'PATCH',
            idempotencyKey,
            body: { frozen: nextFrozen },
            signal: thunkAPI.signal,
          }
        );
        correlationId = res.correlationId;
        if (typeof res.data?.frozen === 'boolean') {
          nextFrozen = res.data.frozen;
        }
      } catch (err) {
        if (!isNotFoundError(err)) {
          throw err;
        }
      }

      thunkAPI.dispatch(
        appendAuditLog({
          id: `aud_${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: getActorEmail(),
          service: 'CARD-SVC',
          action: nextFrozen ? 'FREEZE_CARD' : 'UNFREEZE_CARD',
          correlationId,
          idempotencyKey,
          statusCode: 200,
          outcome: 'SUCCESS',
        })
      );

      return { cardId, frozen: nextFrozen };
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Failed to update card freeze status.'
      );
    }
  }
);

export const syncCardChannel = createAsyncThunk(
  'cards/syncCardChannel',
  async ({ cardId, channel, enabled }, thunkAPI) => {
    const idempotencyKey = createIdempotencyKey();
    try {
      let nextEnabled = Boolean(enabled);
      let correlationId = `corr-${Math.random().toString(16).slice(2, 10)}`;

      try {
        const res = await gatewayRequest(
          `/cards/${encodeURIComponent(cardId)}/channels`,
          {
            method: 'PATCH',
            idempotencyKey,
            body: { [channel]: nextEnabled },
            signal: thunkAPI.signal,
          }
        );
        correlationId = res.correlationId;
        if (typeof res.data?.[channel] === 'boolean') {
          nextEnabled = res.data[channel];
        }
      } catch (err) {
        if (!isNotFoundError(err)) {
          throw err;
        }
      }

      thunkAPI.dispatch(
        appendAuditLog({
          id: `aud_${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: getActorEmail(),
          service: 'CARD-SVC',
          action: 'UPDATE_CARD_CHANNEL',
          correlationId,
          idempotencyKey,
          statusCode: 200,
          outcome: 'SUCCESS',
        })
      );

      return { cardId, channel, enabled: nextEnabled };
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Failed to update card channel setting.'
      );
    }
  }
);

export const syncCardLimits = createAsyncThunk(
  'cards/syncCardLimits',
  async ({ cardId, perTxLimitMinor, monthlyLimitMinor }, thunkAPI) => {
    const idempotencyKey = createIdempotencyKey();
    try {
      let nextPerTx = perTxLimitMinor;
      let nextMonthly = monthlyLimitMinor;
      let correlationId = `corr-${Math.random().toString(16).slice(2, 10)}`;

      try {
        const res = await gatewayRequest(
          `/cards/${encodeURIComponent(cardId)}/limits`,
          {
            method: 'PATCH',
            idempotencyKey,
            body: { perTxLimitMinor, monthlyLimitMinor },
            signal: thunkAPI.signal,
          }
        );
        correlationId = res.correlationId;
        if (res.data?.perTxLimitMinor !== undefined) {
          nextPerTx = toSafeNumber(res.data.perTxLimitMinor, nextPerTx);
        }
        if (res.data?.monthlyLimitMinor !== undefined) {
          nextMonthly = toSafeNumber(res.data.monthlyLimitMinor, nextMonthly);
        }
      } catch (err) {
        if (!isNotFoundError(err)) {
          throw err;
        }
      }

      thunkAPI.dispatch(
        appendAuditLog({
          id: `aud_${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: getActorEmail(),
          service: 'CARD-SVC',
          action: 'UPDATE_CARD_LIMITS',
          correlationId,
          idempotencyKey,
          statusCode: 200,
          outcome: 'SUCCESS',
        })
      );

      return {
        cardId,
        perTxLimitMinor: nextPerTx,
        monthlyLimitMinor: nextMonthly,
      };
    } catch (err) {
      return thunkAPI.rejectWithValue(
        err?.message || 'Failed to update card spending limits.'
      );
    }
  }
);

const initialState = {
  cards: [],
  activeCardId: null,
  status: 'idle',
  error: null,
};

export const cardSlice = createSlice({
  name: 'cards',
  initialState,
  reducers: {
    selectCard(state, action) {
      state.activeCardId = action.payload;
      state.error = null;
    },
    toggleCardFreeze(state, action) {
      const card = state.cards.find((c) => c.id === action.payload);
      if (card) {
        card.frozen = !card.frozen;
      }
    },
    toggleCardChannel(state, action) {
      const { cardId, channel } = action.payload || {};
      const card = state.cards.find((c) => c.id === cardId);
      if (card && typeof card[channel] === 'boolean') {
        card[channel] = !card[channel];
      }
    },
    updateCardLimitsMinor(state, action) {
      const { cardId, perTxLimitMinor, monthlyLimitMinor } = action.payload || {};
      const card = state.cards.find((c) => c.id === cardId);
      if (!card) return;
      if (perTxLimitMinor !== undefined) {
        card.perTxLimitMinor = toSafeNumber(perTxLimitMinor, card.perTxLimitMinor);
      }
      if (monthlyLimitMinor !== undefined) {
        card.monthlyLimitMinor = toSafeNumber(
          monthlyLimitMinor,
          card.monthlyLimitMinor
        );
      }
    },
    issueVirtualCard(state, action) {
      const newCard = normalizeCard(action.payload);
      const exists = state.cards.some((c) => c.id === newCard.id);
      if (!exists) {
        state.cards.unshift(newCard);
      }
      state.activeCardId = newCard.id;
      state.error = null;
    },
    clearCardError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase('RESET_ALL_STATE', (state) => {
        state.cards = [];
        state.activeCardId = null;
        state.status = 'idle';
        state.error = null;
      })
      .addCase(fetchCards.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchCards.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.error = null;

        const remoteCards = Array.isArray(action.payload?.cards)
          ? action.payload.cards
          : [];
        state.cards = remoteCards;
        if (
          state.cards.length > 0 &&
          !state.cards.some((c) => c.id === state.activeCardId)
        ) {
          state.activeCardId = state.cards[0].id;
        } else if (state.cards.length === 0) {
          state.activeCardId = null;
        }
      })
      .addCase(fetchCards.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || 'Failed to fetch cards.';
      })
      .addCase(createVirtualCard.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(createVirtualCard.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.error = null;
        const newCard = action.payload;
        const exists = state.cards.some((c) => c.id === newCard.id);
        if (!exists) {
          state.cards.unshift(newCard);
        }
        state.activeCardId = newCard.id;
      })
      .addCase(createVirtualCard.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || 'Failed to issue virtual card.';
      })
      .addCase(syncCardFreeze.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(syncCardFreeze.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.error = null;
        const card = state.cards.find((c) => c.id === action.payload.cardId);
        if (card) {
          card.frozen = action.payload.frozen;
        }
      })
      .addCase(syncCardFreeze.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || 'Failed to update card freeze status.';
      })
      .addCase(syncCardChannel.fulfilled, (state, action) => {
        const { cardId, channel, enabled } = action.payload;
        const card = state.cards.find((c) => c.id === cardId);
        if (card && typeof card[channel] === 'boolean') {
          card[channel] = enabled;
        }
      })
      .addCase(syncCardChannel.rejected, (state, action) => {
        state.error = action.payload || 'Failed to update card channel setting.';
      })
      .addCase(syncCardLimits.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(syncCardLimits.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.error = null;
        const { cardId, perTxLimitMinor, monthlyLimitMinor } = action.payload;
        const card = state.cards.find((c) => c.id === cardId);
        if (!card) return;
        if (perTxLimitMinor !== undefined) {
          card.perTxLimitMinor = perTxLimitMinor;
        }
        if (monthlyLimitMinor !== undefined) {
          card.monthlyLimitMinor = monthlyLimitMinor;
        }
      })
      .addCase(syncCardLimits.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || 'Failed to update card spending limits.';
      });
  },
});

export const {
  selectCard,
  toggleCardFreeze,
  toggleCardChannel,
  updateCardLimitsMinor,
  issueVirtualCard,
  clearCardError,
} = cardSlice.actions;
export default cardSlice.reducer;