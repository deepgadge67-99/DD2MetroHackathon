import { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, variant = 'info', duration = 4500) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
    return id;
  }, [dismiss]);

  const icons = {
    success: <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />,
    warning: <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" aria-hidden="true" />,
    error: <XCircle className="h-5 w-5 text-red-700 shrink-0" aria-hidden="true" />,
    info: <Info className="h-5 w-5 text-brand-700 shrink-0" aria-hidden="true" />,
  };

  const styles = {
    success: 'bg-verified-bg border-verified-border text-verified-text',
    warning: 'bg-pending-bg border-pending-border text-pending-text',
    error: 'bg-critical-bg border-critical-border text-critical-text',
    info: 'bg-brand-50 border-brand-200 text-brand-900',
  };

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      {/* Centralized accessible live region for notifications */}
      <div
        className="fixed bottom-4 right-4 z-[900] flex flex-col gap-2 max-w-sm w-full px-4 pointer-events-none no-print"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-4 shadow-elevated ${styles[toast.variant] || styles.info}`}
          >
            {icons[toast.variant] || icons.info}
            <p className="text-sm font-medium flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
