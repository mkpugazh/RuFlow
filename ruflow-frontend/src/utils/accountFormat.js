// src/utils/accountFormat.js
export const ACCOUNT_NUMBER_REGEX = /^\d{16}$/;
export const RFLOW_IFSC_REGEX = /^RFLO000[A-Z0-9]{6}$/;

export function normalizeAccountNumber(value) {
  return String(value ?? '').replace(/\D/g, '').slice(0, 16);
}

export function normalizeIfscCode(value) {
  return String(value ?? '').trim().toUpperCase().slice(0, 13);
}

export function isValid16DigitAccount(value) {
  return ACCOUNT_NUMBER_REGEX.test(normalizeAccountNumber(value));
}

export function isValidRflowIfsc(value) {
  return RFLOW_IFSC_REGEX.test(normalizeIfscCode(value));
}