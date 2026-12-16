export function formatMinorUnits(minorUnits, currency = 'INR', locale = 'en-IN') {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minorUnits / 100);
}

export function majorStringToMinorUnits(majorAmount) {
  const cleaned = String(majorAmount ?? '').replace(/[^0-9.]/g, '');
  if (!cleaned || cleaned.split('.').length > 2) return null;

  const [whole, fraction = ''] = cleaned.split('.');
  const paddedFraction = fraction.padEnd(2, '0').slice(0, 2);
  const combined = `${whole || '0'}${paddedFraction}`;
  const parsed = Number.parseInt(combined, 10);

  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem_${Date.now()}_${Math.random().toString(16).slice(2, 12)}`;
}