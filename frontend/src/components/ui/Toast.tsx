import React, { createContext, useContext, useState, useCallback } from 'react';

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastContextValue {
  show: (type: ToastType, message: string) => void;
}

const ToastContext = createContext<ToastContextValue>({ show: () => {} });

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const show = useCallback((type: ToastType, message: string) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  const colors: Record<ToastType, { bg: string; border: string; icon: string }> = {
    success: { bg: 'var(--success-soft)', border: 'var(--success)', icon: '✓' },
    error:   { bg: 'var(--danger-soft)',  border: 'var(--danger)',  icon: '✕' },
    warning: { bg: 'var(--warning-soft)', border: 'var(--warning)', icon: '⚠' },
    info:    { bg: 'var(--surface-2)',    border: 'var(--primary)', icon: 'ℹ' },
  };

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div style={{
        position: 'fixed',
        top: 80,
        right: 20,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        maxWidth: 360,
        pointerEvents: 'none',
      }}>
        {toasts.map(t => {
          const c = colors[t.type];
          return (
            <div
              key={t.id}
              style={{
                padding: '14px 18px',
                background: c.bg,
                borderLeft: `4px solid ${c.border}`,
                borderRadius: 'var(--r-md)',
                boxShadow: 'var(--shadow-lg)',
                fontSize: 14,
                color: 'var(--text)',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                pointerEvents: 'auto',
                animation: 'toastIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <span style={{
                width: 24, height: 24, borderRadius: '50%',
                background: c.border, color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 13, fontWeight: 700, flexShrink: 0,
              }}>{c.icon}</span>
              <span style={{ flex: 1 }}>{t.message}</span>
            </div>
          );
        })}
      </div>
      <style>{`
        @keyframes toastIn {
          from { opacity: 0; transform: translateX(40px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </ToastContext.Provider>
  );
}