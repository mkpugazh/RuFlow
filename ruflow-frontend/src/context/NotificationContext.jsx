import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const NotificationContext = createContext(undefined);

const TONE_STYLES = {
  success: 'border-teal-500/40 bg-slate-900 text-white',
  error: 'border-rose-500/40 bg-slate-900 text-rose-100',
  info: 'border-sky-500/40 bg-slate-900 text-sky-50',
  warning: 'border-amber-500/40 bg-slate-900 text-amber-50',
};

const BADGE_STYLES = {
  success: 'bg-teal-500/20 text-teal-300',
  error: 'bg-rose-500/20 text-rose-300',
  info: 'bg-sky-500/20 text-sky-300',
  warning: 'bg-amber-500/20 text-amber-300',
};

const DEDUP_WINDOW_MS = 1200;

export function NotificationProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [history, setHistory] = useState([]);
  const timersRef = useRef(new Map());
  const lastEventRef = useRef({ signature: '', timestamp: 0 });

  const dismissToast = useCallback((id) => {
    const timerId = timersRef.current.get(id);
    if (timerId) {
      clearTimeout(timerId);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    ({
      title = 'Notification',
      message = '',
      tone = 'info',
      durationMs = 4200,
    } = {}) => {
      const safeTitle = String(title || 'Notification').trim() || 'Notification';
      const safeMessage = String(message || '').trim();
      const safeTone = TONE_STYLES[tone] ? tone : 'info';

      const now = Date.now();
      const signature = `${safeTone}::${safeTitle}::${safeMessage}`;
      if (
        lastEventRef.current.signature === signature &&
        now - lastEventRef.current.timestamp < DEDUP_WINDOW_MS
      ) {
        return null;
      }
      lastEventRef.current = { signature, timestamp: now };

      const id = `notif_${now}_${Math.random().toString(36).slice(2, 7)}`;
      const entry = {
        id,
        title: safeTitle,
        message: safeMessage,
        tone: safeTone,
        createdAt: new Date(now).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        timestamp: now,
        read: false,
      };

      setToasts((prev) => [...prev.slice(-3), entry]);
      setHistory((prev) => [entry, ...prev.slice(0, 29)]);

      if (durationMs > 0) {
        const timerId = setTimeout(() => {
          dismissToast(id);
        }, durationMs);
        timersRef.current.set(id, timerId);
      }

      return id;
    },
    [dismissToast]
  );

  const markAllRead = useCallback(() => {
    setHistory((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const markNotificationRead = useCallback((id) => {
    if (!id) return;
    setHistory((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const unreadCount = useMemo(
    () => history.filter((item) => !item.read).length,
    [history]
  );

  useEffect(() => {
    const timersMap = timersRef.current;
    return () => {
      timersMap.forEach((timerId) => clearTimeout(timerId));
      timersMap.clear();
    };
  }, []);

  const value = useMemo(
    () => ({
      toasts,
      history,
      notifications: history,
      unreadCount,
      notify,
      dismissToast,
      markAllRead,
      markAllAsRead: markAllRead,
      markNotificationRead,
      markAsRead: markNotificationRead,
      clearHistory,
    }),
    [
      toasts,
      history,
      unreadCount,
      notify,
      dismissToast,
      markAllRead,
      markNotificationRead,
      clearHistory,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`animate-ruflow-enter pointer-events-auto rounded-xl border px-4 py-3 shadow-lg flex items-start justify-between gap-3 transition-all duration-200 ${
              TONE_STYLES[toast.tone] || TONE_STYLES.info
            }`}
          >
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded shrink-0 ${
                    BADGE_STYLES[toast.tone] || BADGE_STYLES.info
                  }`}
                >
                  {toast.tone}
                </span>
                <p className="text-xs font-semibold truncate">{toast.title}</p>
              </div>
              {toast.message && (
                <p className="text-xs text-slate-300 break-words">
                  {toast.message}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-xs text-slate-400 hover:text-white active:scale-95 shrink-0 px-1 transition-all"
            >
              &times;
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return ctx;
}

export const useNotifications = useNotification;