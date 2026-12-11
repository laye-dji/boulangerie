import React from 'react';

export interface TabItem {
  key: string;
  label: string;
}

interface Props {
  items: TabItem[];
  active: string;
  onChange: (key: string) => void;
}

export default function Tabs({ items, active, onChange }: Props) {
  return (
    <div style={{
      display: 'flex',
      gap: 6,
      marginBottom: 24,
      borderBottom: '1px solid var(--border)',
      overflowX: 'auto',
      scrollbarWidth: 'thin',
    }}>
      {items.map(t => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          style={{
            padding: '12px 18px',
            background: 'transparent',
            border: 'none',
            borderBottom: active === t.key ? '2px solid var(--primary)' : '2px solid transparent',
            color: active === t.key ? 'var(--primary)' : 'var(--text-muted)',
            fontSize: 14,
            fontWeight: active === t.key ? 700 : 500,
            cursor: 'pointer',
            transition: 'all 0.15s',
            whiteSpace: 'nowrap',
            marginBottom: -1,
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}