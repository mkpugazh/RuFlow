const RAW_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  '/api/v1';

function normalizeBaseUrl(raw) {
  const trimmed = String(raw || '/api/v1').trim().replace(/\/+$/, '');
  if (!trimmed) return '/api/v1';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

const API_BASE_URL = normalizeBaseUrl(RAW_BASE_URL);
const LIVE_MODE_STORAGE_KEY = 'ruflow_gateway_live_mode';

let liveModeOverride = null;
let currentOperator = {
  id: 'usr_alex_morgan_ruflow_io',
  name: 'Alex Morgan',
  email: 'alex.morgan@ruflow.io',
  role: 'OWNER',
};

function readInitialLiveMode() {
  if (typeof window !== 'undefined' && window.localStorage) {
    const saved = window.localStorage.getItem(LIVE_MODE_STORAGE_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
  }
  const envFlag =
    typeof import.meta !== 'undefined' &&
    import.meta.env?.VITE_USE_LIVE_GATEWAY;
  return String(envFlag).toLowerCase() === 'true';
}

export function isGatewayLiveMode() {
  if (typeof liveModeOverride === 'boolean') {
    return liveModeOverride;
  }
  return readInitialLiveMode();
}

export function setGatewayLiveMode(enabled) {
  liveModeOverride = Boolean(enabled);
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(
      LIVE_MODE_STORAGE_KEY,
      String(Boolean(enabled))
    );
  }
}

export function setGatewayOperator(operator) {
  if (!operator || !operator.email) {
    currentOperator = null;
    return;
  }
  const normalizedEmail = String(operator.email).trim().toLowerCase();
  currentOperator = {
    id:
      operator.id ||
      `usr_${normalizedEmail.replace(/[^a-z0-9]/g, '_')}`,
    name: String(operator.name || '').trim(),
    email: normalizedEmail,
    role: operator.role || 'OWNER',
  };
}

export function getGatewayOperator() {
  return currentOperator;
}

function createCorrelationId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `corr-${crypto.randomUUID()}`;
  }
  return `corr-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export async function gatewayRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers: customHeaders = {},
    idempotencyKey,
    operator,
    signal,
  } = options;

  const normalizedPath = `/${String(path || '').replace(/^\/+/, '')}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  const effectiveOperator = operator ?? currentOperator;
  const correlationId = createCorrelationId();

  const headers = {
    Accept: 'application/json',
    'X-Correlation-Id': correlationId,
    ...customHeaders,
  };

  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }

  if (effectiveOperator?.email) {
    headers['X-Operator-Email'] = effectiveOperator.email;
  }

  if (effectiveOperator?.name) {
    headers['X-Operator-Name'] = effectiveOperator.name;
  }

  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  const response = await fetch(url, {
    method,
    headers,
    body:
      body === undefined || body === null
        ? undefined
        : body instanceof FormData || typeof body === 'string'
        ? body
        : JSON.stringify(body),
    signal,
  });

  const contentType = response.headers.get('content-type') || '';
  let payload = null;

  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => '');
    payload = text || null;
  }

  if (!response.ok) {
    const message =
      (payload && (payload.message || payload.error || payload.detail)) ||
      response.statusText ||
      'Enter valid credentials within the login page';
    const err = new Error(message);
    err.status = response.status;
    err.correlationId =
      response.headers.get('X-Correlation-Id') || correlationId;
    err.payload = payload;
    throw err;
  }

  return {
    status: response.status,
    correlationId:
      response.headers.get('X-Correlation-Id') || correlationId,
    data: payload,
    headers: response.headers,
  };
}