import React from 'react';

interface Props {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  color?: 'default' | 'success' | 'danger' | 'warning';
  size?: 'md' | 'lg';
}

export default function StatCard({ label, value, hint, color = 'default', size = 'md' }: Props) {
  const colorMap: Record<string, string> = {
    default: 'var(--text)',
    success: 'var(--success)',
    danger: 'var(--danger)',
    warning: 'var(--warning)',
  };

  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div
        className="stat-value"
        style={{
          color: colorMap[color],
          fontSize: size === 'lg' ? 28 : 24,
        }}
      >
        {value}
      </div>
      {hint && (
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6, fontWeight: 500 }}>
          {hint}
        </div>
      )}
    </div>
  );
}