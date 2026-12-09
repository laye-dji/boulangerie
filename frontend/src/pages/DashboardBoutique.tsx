import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api';

export default function DashboardBoutique() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    dashboardApi.boutique().then(r => setData(r.data));
  }, []);

  if (!data) return <div className="page-container">Chargement...</div>;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">🏪 Ma Boutique</h1>
          <p className="page-subtitle">Vue d'ensemble de votre activité</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 32 }}>
        <div className="stat-card">
          <div className="stat-label">CA du jour</div>
          <div className="stat-value">{Number(data.ca_jour).toFixed(2)} €</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Articles vendus</div>
          <div className="stat-value">{data.articles_jour}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Alertes stock</div>
          <div className="stat-value" style={{
            color: data.alertes_stock > 0 ? 'var(--color-danger)' : 'var(--color-success)',
          }}>
            {data.alertes_stock}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        <div className="card">
          <h2 style={{ fontSize: 16, margin: '0 0 16px 0', fontWeight: 700 }}>
            🔥 Top 5 produits (7 jours)
          </h2>
          {data.top_produits.length === 0 ? (
            <p style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>
              Aucune vente enregistrée
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.top_produits.map((p: any, i: number) => (
                <div key={p.nom} style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 0',
                  borderBottom: i < data.top_produits.length - 1 ? '1px solid #f0e8dc' : 'none',
                }}>
                  <span style={{ fontWeight: 500 }}>
                    <span style={{ color: 'var(--color-accent)', marginRight: 8, fontWeight: 700 }}>
                      {i + 1}.
                    </span>
                    {p.nom}
                  </span>
                  <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>
                    {p.total} vendus
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: 16, margin: '0 0 16px 0', fontWeight: 700 }}>
            ⚡ Actions rapides
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Link to="/ventes" style={quickLink}>💰 Enregistrer une vente</Link>
            <Link to="/stock" style={quickLink}>📦 Mettre à jour le stock</Link>
            <Link to="/recettes" style={quickLink}>📖 Voir mes recettes</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

const quickLink: React.CSSProperties = {
  padding: '14px 18px',
  background: '#F4EDE5',
  borderRadius: 10,
  color: 'var(--color-text)',
  textDecoration: 'none',
  fontSize: 14,
  fontWeight: 600,
  transition: 'all 0.15s',
  border: '1px solid var(--color-border)',
};