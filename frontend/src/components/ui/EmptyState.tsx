import React from 'react';

interface Props {
  icon?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export default function EmptyState({ icon = '📭', title, description, action }: Props) {
  return (
    <div style={{
      textAlign: 'center',
      padding: '56px 24px',
      background: 'var(--surface)',
      borderRadius: 'var(--r-lg)',
      border: '2px dashed var(--border)',
    }}>
      <div style={{ fontSize: 48, marginBottom: 12, opacity: 0.6 }}>{icon}</div>
      <h3 style={{ fontSize: 18, marginBottom: 6 }}>{title}</h3>
      {description && (
        <p style={{
          color: 'var(--text-muted)',
          fontSize: 14,
          margin: '0 0 20px',
          maxWidth: 380,
          marginInline: 'auto',
        }}>
          {description}
        </p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}