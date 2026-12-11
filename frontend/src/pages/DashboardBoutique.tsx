import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api';
import { formatFCFA } from '../utils/currency';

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
          <h1 className="page-title"> Ma Boutique</h1>
          <p className="page-subtitle">Vue d'ensemble de votre activité</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">CA du jour</div>
          <div className="stat-value" style={{ fontSize: 26 }}>
            {formatFCFA(data.ca_jour)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Articles vendus</div>
          <div className="stat-value">{data.articles_jour}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Alertes stock</div>
          <div className="stat-value" style={{
            color: data.alertes_stock > 0 ? 'var(--danger)' : 'var(--success)',
          }}>
            {data.alertes_stock}
          </div>
        </div>
      </div>

      <div className="grid-2col">
        <div className="card">
          <h2 style={{ fontSize: 18, marginBottom: 20 }}> Top 5 produits</h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: -8, marginBottom: 16 }}>
            7 derniers jours
          </p>
          {data.top_produits.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
              Aucune vente enregistrée
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {data.top_produits.map((p: any, i: number) => (
                <div key={p.nom} style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 0',
                  borderBottom: i < data.top_produits.length - 1 ? '1px solid var(--border)' : 'none',
                  gap: 12,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <span style={{
                      width: 26, height: 26, borderRadius: 8,
                      background: i === 0 ? 'var(--primary)' : 'var(--surface-2)',
                      color: i === 0 ? '#fff' : 'var(--text-mid)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 12, fontWeight: 700, flexShrink: 0,
                    }}>{i + 1}</span>
                    <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.nom}
                    </span>
                  </div>
                  <span style={{ fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap', fontSize: 14 }}>
                    {p.total} vendus
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: 18, marginBottom: 20 }}>⚡ Actions rapides</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <QuickLink to="/ventes"  label="Enregistrer une vente" icon={''}/>
            <QuickLink to="/production"  label="Planifier la production" icon={''}/>
            {/* <QuickLink to="/materiel premiere" icon="📦" label="Mettre à jour le stock" /> */}
            <QuickLink to="/employes" label="Gérer l'équipe" icon={''} />
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickLink({ to, icon, label }: { to: string; icon: string; label: string }) {
  return (
    <Link to={to} style={{
      padding: '14px 18px',
      background: 'var(--surface-2)',
      borderRadius: 'var(--r-md)',
      color: 'var(--text)',
      textDecoration: 'none',
      fontSize: 14,
      fontWeight: 600,
      transition: 'all 0.15s',
      border: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
    }}>
      <span style={{ fontSize: 18 }}>{icon}</span>
      {label}
    </Link>
  );
}