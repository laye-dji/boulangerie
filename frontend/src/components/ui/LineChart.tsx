import React from 'react';

interface DataPoint {
  label: string;
  value: number;
  secondary?: number;
}

interface Props {
  data: DataPoint[];
  height?: number;
  color?: string;
  secondaryColor?: string;
  formatValue?: (v: number) => string;
  showSecondary?: boolean;
}

export default function LineChart({
  data,
  height = 220,
  color = 'var(--primary)',
  secondaryColor = 'var(--success)',
  formatValue = (v) => String(v),
  showSecondary = false,
}: Props) {
  if (data.length === 0) {
    return (
      <div style={{
        height, display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--text-muted)', fontSize: 14,
      }}>
        Aucune donnée sur la période
      </div>
    );
  }

  const padding = { top: 20, right: 20, bottom: 40, left: 60 };
  const width = 800;
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const allValues = data.flatMap(d => showSecondary ? [d.value, d.secondary ?? 0] : [d.value]);
  const maxVal = Math.max(...allValues, 1);
  const minVal = Math.min(0, ...allValues);
  const range = maxVal - minVal || 1;

  const xStep = data.length > 1 ? chartW / (data.length - 1) : 0;
  const xAt = (i: number) => padding.left + i * xStep;
  const yAt = (v: number) => padding.top + chartH - ((v - minVal) / range) * chartH;

  const linePath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i)} ${yAt(d.value)}`).join(' ');
  const secondaryPath = showSecondary
    ? data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i)} ${yAt(d.secondary ?? 0)}`).join(' ')
    : null;

  // Grille horizontale (5 lignes)
  const gridLines = 4;
  const yLabels = Array.from({ length: gridLines + 1 }, (_, i) => {
    const value = minVal + (range * i) / gridLines;
    return { value, y: yAt(value) };
  });

  // X labels (max 6 pour lisibilité)
  const xLabelStep = Math.max(1, Math.ceil(data.length / 6));
  const xLabels = data.filter((_, i) => i % xLabelStep === 0 || i === data.length - 1);

  // Aire sous la courbe
  const areaPath = `${linePath} L ${xAt(data.length - 1)} ${yAt(minVal)} L ${xAt(0)} ${yAt(minVal)} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height, display: 'block' }}
      preserveAspectRatio="none"
    >
      {/* Grille */}
      {yLabels.map((g, i) => (
        <g key={i}>
          <line
            x1={padding.left}
            x2={width - padding.right}
            y1={g.y}
            y2={g.y}
            stroke="var(--border)"
            strokeDasharray="2,4"
            strokeWidth={1}
          />
          <text
            x={padding.left - 8}
            y={g.y + 4}
            textAnchor="end"
            fontSize={11}
            fill="var(--text-muted)"
          >
            {formatValue(g.value)}
          </text>
        </g>
      ))}

      {/* Aire sous la courbe */}
      <path d={areaPath} fill={color} fillOpacity="0.08" />

      {/* Ligne secondaire */}
      {showSecondary && secondaryPath && (
        <path
          d={secondaryPath}
          fill="none"
          stroke={secondaryColor}
          strokeWidth="2"
          strokeDasharray="4,3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Ligne principale */}
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Points */}
      {data.map((d, i) => (
        <g key={i}>
          <circle cx={xAt(i)} cy={yAt(d.value)} r="4" fill={color} />
          <title>{`${d.label}: ${formatValue(d.value)}`}</title>
        </g>
      ))}

      {/* X labels */}
      {xLabels.map((d, i) => {
        const idx = data.indexOf(d);
        return (
          <text
            key={i}
            x={xAt(idx)}
            y={height - 12}
            textAnchor="middle"
            fontSize={11}
            fill="var(--text-muted)"
          >
            {d.label}
          </text>
        );
      })}
    </svg>
  );
}