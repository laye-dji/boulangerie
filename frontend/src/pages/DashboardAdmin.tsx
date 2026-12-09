import React, { useEffect, useState } from 'react';
import { dashboardApi } from '../api';

export default function DashboardAdmin() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    dashboardApi.global().then(r => setData(r.data));
  }, []);

  if (!data) return <div className="page-container">Chargement...</div>;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">🌐 Vue Globale</h1>
          <p className="page-subtitle">Toutes vos boutiques en temps réel</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 32 }}>
        <div className="stat-card">
          <div className="stat-label">CA global du jour</div>
          <div className="stat-value">{Number(data.ca_global_jour).toFixed(2)} €</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Boutiques actives</div>
          <div className="stat-value">{data.nb_boutiques}</div>
        </div>
      </div>

      <h2 style={{ fontSize: 18, marginBottom: 16, fontWeight: 700 }}>Détail par boutique</h2>
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Boutique', 'CA du jour', 'Alertes stock'].map(h => (
                <th key={h} style={{
                  padding: '14px 20px',
                  background: '#F4EDE5',
                  textAlign: 'left',
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--color-text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.boutiques.map((b: any) => (
              <tr key={b.tenant_id} style={{ borderTop: '1px solid var(--color-border)' }}>
                <td style={{ padding: '14px 20px', fontWeight: 600 }}>{b.nom}</td>
                <td style={{ padding: '14px 20px' }}>{Number(b.ca_jour).toFixed(2)} €</td>
                <td style={{ padding: '14px 20px' }}>
                  {b.alertes > 0 ? (
                    <span style={{
                      padding: '3px 10px',
                      background: '#FDECEA',
                      color: 'var(--color-danger)',
                      borderRadius: 10,
                      fontSize: 12,
                      fontWeight: 600,
                    }}>⚠️ {b.alertes}</span>
                  ) : (
                    <span style={{ color: 'var(--color-success)', fontSize: 13 }}>✓ OK</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}