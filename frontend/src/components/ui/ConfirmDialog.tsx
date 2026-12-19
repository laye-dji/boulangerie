import React, { useEffect } from 'react';

interface Props {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger' | 'warning';
  icon?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  variant = 'primary',
  icon,
  onConfirm,
  onCancel,
  loading = false,
}: Props) {
  // ESC ferme
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
      if (e.key === 'Enter' && !loading) onConfirm();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, loading, onConfirm, onCancel]);

  if (!open) return null;

  const variantStyles: Record<string, { bg: string; color: string; icon: string }> = {
    primary: { bg: 'var(--primary)',     color: '#fff', icon: '✓' },
    danger:  { bg: 'var(--danger)',      color: '#fff', icon: '🗑️' },
    warning: { bg: 'var(--warning)',     color: '#fff', icon: '⚠️' },
  };
  const v = variantStyles[variant];

  return (
    <div
      onClick={() => !loading && onCancel()}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(26, 20, 16, 0.6)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: 20,
        animation: 'confirmFadeIn 0.18s ease',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        style={{
          background: 'var(--surface)',
          borderRadius: 'var(--r-xl)',
          padding: 32,
          width: '100%',
          maxWidth: 440,
          boxShadow: '0 24px 64px rgba(0,0,0,0.28), 0 8px 16px rgba(0,0,0,0.12)',
          animation: 'confirmPopIn 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
          textAlign: 'center',
        }}
      >
        {/* Icône */}
        <div style={{
          width: 64,
          height: 64,
          borderRadius: '50%',
          background: `${v.bg}20`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 20px',
          fontSize: icon ? 32 : 24,
          color: v.color === '#fff' ? v.bg : v.color,
        }}>
          {icon || v.icon}
        </div>

        {/* Titre */}
        <h2 style={{
          fontSize: 22,
          fontWeight: 800,
          margin: 0,
          marginBottom: 10,
          color: 'var(--text)',
          letterSpacing: '-0.02em',
        }}>
          {title}
        </h2>

        {/* Message */}
        <p style={{
          fontSize: 15,
          color: 'var(--text-mid)',
          lineHeight: 1.6,
          margin: 0,
          marginBottom: 28,
        }}>
          {message}
        </p>

        {/* Boutons */}
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={onCancel}
            disabled={loading}
            style={{
              flex: 1,
              padding: '13px 20px',
              background: 'var(--surface-2)',
              color: 'var(--text)',
              border: '1.5px solid var(--border)',
              borderRadius: 'var(--r-md)',
              fontSize: 15,
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s',
              opacity: loading ? 0.5 : 1,
            }}
            onMouseEnter={e => {
              if (!loading) e.currentTarget.style.background = 'var(--border)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'var(--surface-2)';
            }}
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            style={{
              flex: 1,
              padding: '13px 20px',
              background: v.bg,
              color: v.color,
              border: 'none',
              borderRadius: 'var(--r-md)',
              fontSize: 15,
              fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s',
              boxShadow: `0 4px 12px ${v.bg}40`,
              opacity: loading ? 0.6 : 1,
            }}
            onMouseEnter={e => {
              if (!loading) e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            {loading ? '...' : confirmLabel}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes confirmFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes confirmPopIn {
          from { opacity: 0; transform: scale(0.94) translateY(10px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
}