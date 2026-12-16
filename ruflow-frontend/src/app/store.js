import { configureStore } from '@reduxjs/toolkit';
import accountsReducer from '../features/accounts/accountSlice';
import transfersReducer from '../features/transfers/transferSlice';
import ledgerReducer from '../features/ledger/ledgerSlice';
import cardsReducer from '../features/cards/cardSlice';
import analyticsReducer from '../features/analytics/analyticsSlice';
import auditReducer from '../features/audit/auditSlice';

export const store = configureStore({
  reducer: {
    accounts: accountsReducer,
    transfers: transfersReducer,
    ledger: ledgerReducer,
    cards: cardsReducer,
    analytics: analyticsReducer,
    audit: auditReducer,
  },
});