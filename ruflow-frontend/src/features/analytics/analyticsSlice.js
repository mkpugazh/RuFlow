import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { gatewayRequest } from '../../utils/apiClient';

const initialState = {
  timeframe: 'Q3',
  currency: 'INR',
  status: 'succeeded',
  error: null,
  cashFlowSeries: [],
  categoryBreakdown: [],
  recurringOutflows: [],
};

function isNotFoundError(err, msg) {
  return err?.status === 404 || /\b404\b|not found/i.test(msg);
}

export const fetchAnalytics = createAsyncThunk(
  'analytics/fetchAnalytics',
  async (timeframe = 'Q3', thunkAPI) => {
    const resolvedTimeframe = timeframe || 'Q3';

    try {
      const { data } = await gatewayRequest(
        `/analytics?timeframe=${encodeURIComponent(resolvedTimeframe)}`,
        {
          method: 'GET',
          signal: thunkAPI.signal,
        }
      );
      return { timeframe: resolvedTimeframe, ...(data || {}) };
    } catch (err) {
      const msg = err?.message || 'Unable to load analytics.';
      if (isNotFoundError(err, msg)) {
        return { timeframe: resolvedTimeframe, fallbackOnNotFound: true };
      }
      return thunkAPI.rejectWithValue(msg);
    }
  }
);

export const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {
    setAnalyticsTimeframe(state, action) {
      if (action.payload) {
        state.timeframe = action.payload;
      }
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase('RESET_ALL_STATE', (state) => {
        state.timeframe = initialState.timeframe;
        state.currency = initialState.currency;
        state.status = 'idle';
        state.error = null;
        state.cashFlowSeries = [];
        state.categoryBreakdown = [];
        state.recurringOutflows = [];
      })
      .addCase(fetchAnalytics.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchAnalytics.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.error = null;
        if (action.payload?.timeframe) {
          state.timeframe = action.payload.timeframe;
        }
        if (action.payload?.currency) {
          state.currency = action.payload.currency;
        }
        if (action.payload?.fallbackOnNotFound) {
          return;
        }
        if (Array.isArray(action.payload?.cashFlowSeries)) {
          state.cashFlowSeries = action.payload.cashFlowSeries;
        }
        if (Array.isArray(action.payload?.categoryBreakdown)) {
          state.categoryBreakdown = action.payload.categoryBreakdown;
        }
        if (Array.isArray(action.payload?.recurringOutflows)) {
          state.recurringOutflows = action.payload.recurringOutflows;
        }
      })
      .addCase(fetchAnalytics.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || 'Failed to load analytics.';
      });
  },
});

export const { setAnalyticsTimeframe } = analyticsSlice.actions;
export default analyticsSlice.reducer;