import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    ({ title, message, type = 'success', duration = 4200 }) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-3), { id, title, message, type }]);
      if (duration > 0) {
        setTimeout(() => remove(id), duration);
      }
    },
    [remove]
  );

  const api = {
    success: (title, message) => push({ title, message, type: 'success' }),
    error: (title, message) => push({ title, message, type: 'error', duration: 5500 }),
    info: (title, message) => push({ title, message, type: 'info' }),
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="fixed bottom-20 lg:bottom-5 right-5 z-[80] flex flex-col gap-2.5 w-[340px] max-w-[calc(100vw-2.5rem)] pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => {
            const Icon =
              t.type === 'error' ? AlertCircle : t.type === 'info' ? Info : CheckCircle2;
            const iconColor =
              t.type === 'error'
                ? 'text-crimson-600'
                : t.type === 'info'
                  ? 'text-blue-600'
                  : 'text-sage-600';
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-auto bg-white border border-surface-border shadow-modal rounded-xl p-3.5 flex items-start gap-3"
              >
                <Icon className={`w-4.5 h-4.5 mt-0.5 shrink-0 ${iconColor}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold text-ink leading-snug">{t.title}</div>
                  {t.message && (
                    <div className="text-xs text-ink-muted mt-0.5 leading-relaxed">{t.message}</div>
                  )}
                </div>
                <button
                  onClick={() => remove(t.id)}
                  className="text-ink-subtle hover:text-ink transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
