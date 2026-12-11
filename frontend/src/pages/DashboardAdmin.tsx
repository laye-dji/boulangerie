import React, { useEffect, useState } from 'react';
import { dashboardApi } from '../api';
import { formatFCFA } from '../utils/currency';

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

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">CA global du jour</div>
          <div className="stat-value" style={{ fontSize: 26 }}>
            {formatFCFA(data.ca_global_jour)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Boutiques actives</div>
          <div className="stat-value">{data.nb_boutiques}</div>
        </div>
      </div>

      <h2 style={{ fontSize: 20, marginBottom: 16 }}>Détail par boutique</h2>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Boutique</th>
              <th>CA du jour</th>
              <th>Alertes stock</th>
            </tr>
          </thead>
          <tbody>
            {data.boutiques.map((b: any) => (
              <tr key={b.tenant_id}>
                <td data-label="Boutique"><strong>{b.nom}</strong></td>
                <td data-label="CA du jour">{formatFCFA(b.ca_jour)}</td>
                <td data-label="Alertes">
                  {b.alertes > 0 ? (
                    <span className="badge badge-danger">⚠️ {b.alertes}</span>
                  ) : (
                    <span className="badge badge-success">✓ OK</span>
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