import React, { useEffect } from 'react';

interface DetailLigne {
  label: string;
  value: string;
  color?: 'default' | 'success' | 'warning' | 'danger';
  hint?: string;
}

interface Props {
  open: boolean;
  title: string;
  subtitle?: string;
  icon?: string;
  variant?: 'success' | 'warning' | 'danger' | 'info';
  message?: string;
  details?: DetailLigne[];
  table?: {
    headers: string[];
    rows: Array<Array<{ text: string; color?: string; bold?: boolean }>>;
  };
  actions?: Array<{
    label: string;
    variant?: 'primary' | 'secondary';
    onClick: () => void;
  }>;
  onClose: () => void;
}

export default function ResultDialog({
  open,
  title,
  subtitle,
  icon,
  variant = 'success',
  message,
  details,
  table,
  actions,
  onClose,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const variantMap: Record<string, { bg: string; color: string; icon: string }> = {
    success: { bg: 'var(--success)', color: '#fff', icon: '✓' },
    warning: { bg: 'var(--warning)', color: '#fff', icon: '⚠' },
    danger:  { bg: 'var(--danger)',  color: '#fff', icon: '✕' },
    info:    { bg: 'var(--primary)', color: '#fff', icon: 'ℹ' },
  };
  const v = variantMap[variant];

  const colorMap: Record<string, string> = {
    default: 'var(--text)',
    success: 'var(--success)',
    warning: 'var(--warning)',
    danger:  'var(--danger)',
  };

  return (
    <div
      onClick={onClose}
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
        animation: 'resultFadeIn 0.18s ease',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        style={{
          background: 'var(--surface)',
          borderRadius: 'var(--r-xl)',
          width: '100%',
          maxWidth: table ? 680 : 480,
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 24px 64px rgba(0,0,0,0.28), 0 8px 16px rgba(0,0,0,0.12)',
          animation: 'resultPopIn 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Header */}
        <div style={{
          padding: '28px 32px 20px',
          textAlign: 'center',
          borderBottom: '1px solid var(--border)',
        }}>
          <div style={{
            width: 68,
            height: 68,
            borderRadius: '50%',
            background: `${v.bg}20`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            fontSize: icon ? 34 : 26,
            color: v.bg,
            fontWeight: 700,
          }}>
            {icon || v.icon}
          </div>

          <h2 style={{
            fontSize: 22,
            fontWeight: 800,
            margin: 0,
            color: 'var(--text)',
            letterSpacing: '-0.02em',
          }}>
            {title}
          </h2>

          {subtitle && (
            <p style={{
              fontSize: 14,
              color: 'var(--text-muted)',
              margin: '6px 0 0',
            }}>
              {subtitle}
            </p>
          )}
        </div>

        {/* Body */}
        <div style={{ padding: '24px 32px' }}>
          {message && (
            <p style={{
              fontSize: 15,
              color: 'var(--text-mid)',
              lineHeight: 1.6,
              margin: 0,
              marginBottom: details || table ? 20 : 0,
              textAlign: 'center',
            }}>
              {message}
            </p>
          )}

          {/* Details (KPIs) */}
          {details && details.length > 0 && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: 12,
              marginBottom: table ? 20 : 0,
            }}>
              {details.map((d, i) => (
                <div key={i} style={{
                  padding: 14,
                  background: 'var(--surface-2)',
                  borderRadius: 'var(--r-md)',
                  textAlign: 'center',
                }}>
                  <div style={{
                    fontSize: 10,
                    color: 'var(--text-muted)',
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    fontWeight: 700,
                  }}>
                    {d.label}
                  </div>
                  <div style={{
                    fontSize: 18,
                    fontWeight: 700,
                    marginTop: 4,
                    color: colorMap[d.color || 'default'],
                  }}>
                    {d.value}
                  </div>
                  {d.hint && (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {d.hint}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Table */}
          {table && (
            <div style={{
              border: '1px solid var(--border)',
              borderRadius: 'var(--r-md)',
              overflow: 'hidden',
            }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: 'var(--surface-2)' }}>
                    {table.headers.map((h, i) => (
                      <th key={i} style={{
                        padding: '10px 12px',
                        textAlign: i === 0 ? 'left' : 'right',
                        fontSize: 11,
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: 0.4,
                        whiteSpace: 'nowrap',
                      }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, ri) => (
                    <tr key={ri} style={{
                      borderTop: '1px solid var(--border)',
                    }}>
                      {row.map((cell, ci) => (
                        <td key={ci} style={{
                          padding: '10px 12px',
                          textAlign: ci === 0 ? 'left' : 'right',
                          color: cell.color || 'var(--text)',
                          fontWeight: cell.bold ? 700 : 400,
                          fontFamily: ci > 0 ? 'monospace' : 'inherit',
                          fontSize: ci > 0 ? 12 : 13,
                        }}>
                          {cell.text}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Actions */}
        <div style={{
          padding: '0 32px 28px',
          display: 'flex',
          gap: 12,
          justifyContent: 'center',
        }}>
          {actions ? actions.map((a, i) => (
            <button
              key={i}
              onClick={a.onClick}
              className={a.variant === 'secondary' ? 'btn-secondary' : 'btn-primary'}
              style={{
                flex: 1,
                marginTop: 0,
                padding: '13px 20px',
                fontSize: 15,
                maxWidth: 220,
              }}
            >
              {a.label}
            </button>
          )) : (
            <button
              onClick={onClose}
              className="btn-primary"
              style={{ marginTop: 0, padding: '13px 32px', fontSize: 15, minWidth: 160 }}
            >
              OK
            </button>
          )}
        </div>
      </div>

      <style>{`
        @keyframes resultFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes resultPopIn {
          from { opacity: 0; transform: scale(0.94) translateY(10px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
}