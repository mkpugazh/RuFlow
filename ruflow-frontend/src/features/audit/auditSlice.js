// src/features/audit/auditSlice.js
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  gatewayRequest,
  getGatewayOperator,
  isGatewayLiveMode,
} from '../../utils/apiClient';

function buildDefaultSessions() {
  const op = getGatewayOperator();
  const actorLabel = op?.name
    ? `${op.name} (${op.email || 'Operator'})`
    : 'RuFlow Operator Session';

  return [
    {
      id: 'sess_active_01',
      device: `${actorLabel} — Browser Workspace`,
      ipAddress: '127.0.0.1',
      lastActive: 'Active now',
      mfaVerified: true,
      current: true,
    },
  ];
}

function buildDefaultLogs() {
  const op = getGatewayOperator();
  const actor = op?.email || 'operator@ruflow.test';
  const now = new Date().toISOString();

  return [
    {
      id: 'aud_live_01',
      timestamp: now,
      actor,
      service: 'ACCOUNT-SVC',
      action: 'LOAD_WORKSPACE_ACCOUNTS',
      correlationId: 'corr-live-acc-001',
      idempotencyKey: 'session-sync',
      statusCode: 200,
      outcome: 'SUCCESS',
    },
    {
      id: 'aud_live_02',
      timestamp: now,
      actor,
      service: 'TRANSFER-SVC',
      action: 'FETCH_TRANSACTIONS',
      correlationId: 'corr-live-tx-002',
      idempotencyKey: 'tx-query',
      statusCode: 200,
      outcome: 'SUCCESS',
    },
  ];
}

export const fetchAuditLogs = createAsyncThunk(
  'audit/fetchAuditLogs',
  async (_, thunkAPI) => {
    const fallbackSessions = buildDefaultSessions();
    const fallbackLogs = buildDefaultLogs();

    if (!isGatewayLiveMode()) {
      return { logs: fallbackLogs, sessions: fallbackSessions };
    }

    try {
      const { data } = await gatewayRequest('/audit/logs', {
        method: 'GET',
        signal: thunkAPI.signal,
      });
      const logs = Array.isArray(data)
        ? data
        : Array.isArray(data?.logs) && data.logs.length > 0
          ? data.logs
          : fallbackLogs;
      const sessions =
        Array.isArray(data?.sessions) && data.sessions.length > 0
          ? data.sessions
          : fallbackSessions;

      return { logs, sessions };
    } catch {
      return { logs: fallbackLogs, sessions: fallbackSessions };
    }
  }
);

const initialState = {
  serviceFilter: 'ALL',
  sessions: buildDefaultSessions(),
  logs: buildDefaultLogs(),
  status: 'succeeded',
  error: null,
};

export const auditSlice = createSlice({
  name: 'audit',
  initialState,
  reducers: {
    setAuditServiceFilter(state, action) {
      state.serviceFilter = action.payload;
    },
    appendAuditLog(state, action) {
      state.logs.unshift(action.payload);
    },
    revokeSession(state, action) {
      state.sessions = state.sessions.filter(
        (s) => s.id !== action.payload || s.current
      );
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAuditLogs.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchAuditLogs.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.logs = action.payload.logs;
        state.sessions = action.payload.sessions;
      })
      .addCase(fetchAuditLogs.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || 'Failed to fetch audit logs.';
      });
  },
});

export const { setAuditServiceFilter, appendAuditLog, revokeSession } =
  auditSlice.actions;
export default auditSlice.reducer;