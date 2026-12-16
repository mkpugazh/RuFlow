import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAccounts } from '../features/accounts/accountSlice';
import { fetchLedgerEntries } from '../features/ledger/ledgerSlice';
import { fetchAnalytics } from '../features/analytics/analyticsSlice';
import { fetchAuditLogs } from '../features/audit/auditSlice';
import { useAuth } from './AuthContext';

const WorkspaceContext = createContext(undefined);

export function WorkspaceProvider({ children }) {
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useAuth();
  const accountsById = useSelector((state) => state.accounts.byId);
  const accountIds = useSelector((state) => state.accounts.allIds);
  const accountsStatus = useSelector((state) => state.accounts.status);

  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const environment = 'LIVE';

  useEffect(() => {
    if (!isAuthenticated || !user?.email) {
      setSelectedAccountId('');
      return;
    }
    dispatch(fetchAccounts(user.email));
    dispatch(fetchAuditLogs());
  }, [dispatch, isAuthenticated, user?.email]);

  useEffect(() => {
    if (accountIds.length === 0) {
      setSelectedAccountId('');
      return;
    }
    if (!selectedAccountId || !accountsById[selectedAccountId]) {
      setSelectedAccountId(accountIds[0]);
    }
  }, [accountIds, accountsById, selectedAccountId]);

  const activeAccount =
    (selectedAccountId && accountsById[selectedAccountId]) ||
    (accountIds.length > 0 ? accountsById[accountIds[0]] : null);

  const activeAccountId = activeAccount?.id || '';
  const workspacesReady =
    isAuthenticated &&
    Boolean(activeAccountId) &&
    accountsStatus !== 'loading';

  useEffect(() => {
    if (!isAuthenticated || !activeAccountId) return;
    dispatch(
      fetchLedgerEntries({
        accountId: activeAccountId,
        accountNumber: activeAccount?.accountNumber || null,
      })
    );
    dispatch(fetchAnalytics('Q3'));
  }, [dispatch, isAuthenticated, activeAccountId, activeAccount?.accountNumber]);

  const accounts = useMemo(
    () => accountIds.map((id) => accountsById[id]).filter(Boolean),
    [accountIds, accountsById]
  );

  const switchAccount = useCallback((accountId) => {
    setSelectedAccountId(accountId);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const refreshAccounts = useCallback(() => {
    if (user?.email) {
      return dispatch(fetchAccounts(user.email));
    }
    return null;
  }, [dispatch, user?.email]);

  const value = useMemo(
    () => ({
      environment,
      accounts,
      activeAccount,
      activeAccountId,
      workspacesReady,
      switchAccount,
      refreshAccounts,
      sidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebar,
    }),
    [
      environment,
      accounts,
      activeAccount,
      activeAccountId,
      workspacesReady,
      switchAccount,
      refreshAccounts,
      sidebarCollapsed,
      toggleSidebar,
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return ctx;
}