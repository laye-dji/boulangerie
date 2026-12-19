import React, { useEffect, useState } from 'react';
import { bilanApi } from '../api';
import { formatFCFA } from '../utils/currency';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import EmptyState from '../components/ui/EmptyState';
import LineChart from '../components/ui/LineChart';

export default function Rendements() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async (d: number = days) => {
    setLoading(true);
    try {
      const { data } = await bilanApi.rendements(d);
      setData(data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(days); }, [days]);

  if (loading) return <div className="page-container">Chargement...</div>;
  if (!data) return <div className="page-container">Aucune donnée</div>;

  const chartCA = data.jours.map((j: any) => ({
    label: new Date(j.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
    value: j.ca,
  }));

  const chartProd = data.jours.map((j: any) => ({
    label: new Date(j.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
    value: j.production,
    secondary: j.ventes,
  }));

  const chartInvendus = data.jours.map((j: any) => ({
    label: new Date(j.date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
    value: j.invendus,
  }));

  return (
    <div className="page-container">
      <PageHeader
        title="📈 Rendements & Évolution"
        subtitle={`Analyse sur les ${days} derniers jours`}
        actions={
          <div>
            <label className="form-label" style={{ marginTop: 0, marginBottom: 4 }}>Période</label>
            <select
              value={days}
              onChange={e => setDays(+e.target.value)}
              className="form-input"
              style={{ width: 'auto' }}
            >
              <option value={7}>7 jours</option>
              <option value={14}>14 jours</option>
              <option value={30}>30 jours</option>
              <option value={60}>60 jours</option>
              <option value={90}>90 jours</option>
            </select>
          </div>
        }
      />

      {data.jours.length === 0 ? (
        <EmptyState
          icon="📊"
          title="Aucune donnée sur cette période"
          description="Renseignez d'abord des bilans dans le module Bilan."
        />
      ) : (
        <>
          {/* Totaux période */}
          <div className="stats-grid" style={{ marginBottom: 28 }}>
            <StatCard
              label="CA période"
              value={formatFCFA(data.totaux.ca)}
            />
            <StatCard
              label="Production totale"
              value={`${data.totaux.production} u.`}
            />
            <StatCard
              label="Articles vendus"
              value={`${data.totaux.ventes} u.`}
            />
            <StatCard
              label="Taux d'invendus"
              value={`${data.totaux.taux_invendus.toFixed(1)}%`}
              color={
                data.totaux.taux_invendus > 15 ? 'danger'
                : data.totaux.taux_invendus > 8 ? 'warning'
                : 'success'
              }
            />
          </div>

          {/* Courbe CA */}
          <div className="card" style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 17, marginTop: 0, marginBottom: 16 }}>
              💰 Évolution du chiffre d'affaires
            </h2>
            <LineChart
              data={chartCA}
              formatValue={(v) => `${Math.round(v / 1000)}k`}
              color="var(--primary)"
            />
          </div>

          {/* Courbe Production vs Ventes */}
          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
              <h2 style={{ fontSize: 17, margin: 0 }}>
                🏭 Production vs Ventes
              </h2>
              <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text-muted)' }}>
                <span>
                  <span style={{
                    display: 'inline-block', width: 14, height: 3, background: 'var(--primary)',
                    marginRight: 6, verticalAlign: 'middle', borderRadius: 2,
                  }} />
                  Production
                </span>
                <span>
                  <span style={{
                    display: 'inline-block', width: 14, height: 3, background: 'var(--success)',
                    marginRight: 6, verticalAlign: 'middle', borderRadius: 2,
                    borderTop: '2px dashed var(--success)',
                  }} />
                  Ventes
                </span>
              </div>
            </div>
            <LineChart
              data={chartProd}
              showSecondary
              formatValue={(v) => `${Math.round(v)}`}
              color="var(--primary)"
              secondaryColor="var(--success)"
            />
          </div>

          {/* Courbe Invendus */}
          <div className="card" style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 17, marginTop: 0, marginBottom: 16 }}>
              🗑️ Évolution des invendus
            </h2>
            <LineChart
              data={chartInvendus}
              formatValue={(v) => `${Math.round(v)}`}
              color="var(--danger)"
            />
          </div>

          {/* Tableau par produit */}
          <h3 style={{ fontSize: 18, marginBottom: 12 }}>
            📖 Rendement par produit ({days} jours)
          </h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Prix vente</th>
                  <th>Production</th>
                  <th>Vendus</th>
                  <th>Invendus</th>
                  <th>Taux inv.</th>
                  <th>CA</th>
                </tr>
              </thead>
              <tbody>
                {data.produits.map((p: any) => (
                  <tr key={p.id}>
                    <td data-label="Produit"><strong>{p.nom}</strong></td>
                    <td data-label="Prix">{formatFCFA(p.prix_vente)}</td>
                    <td data-label="Production">{p.production} u.</td>
                    <td data-label="Vendus" style={{ color: 'var(--success)', fontWeight: 600 }}>
                      {p.ventes} u.
                    </td>
                    <td data-label="Invendus">
                      {p.invendus > 0 ? (
                        <span className="badge badge-danger">{p.invendus} u.</span>
                      ) : (
                        <span className="badge badge-success">0</span>
                      )}
                    </td>
                    <td data-label="Taux inv." style={{
                      color: p.taux_invendus > 15 ? 'var(--danger)'
                        : p.taux_invendus > 8 ? 'var(--warning)'
                        : 'var(--success)',
                      fontWeight: 600,
                    }}>
                      {p.taux_invendus.toFixed(1)}%
                    </td>
                    <td data-label="CA" style={{ fontWeight: 700 }}>
                      {formatFCFA(p.ca)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tableau journalier */}
          <h3 style={{ fontSize: 18, marginBottom: 12, marginTop: 28 }}>
            📅 Détail par jour
          </h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Production</th>
                  <th>Ventes</th>
                  <th>Invendus</th>
                  <th>CA</th>
                </tr>
              </thead>
              <tbody>
                {[...data.jours].reverse().map((j: any, i: number) => (
                  <tr key={i}>
                    <td data-label="Date">
                      {new Date(j.date).toLocaleDateString('fr-FR', {
                        weekday: 'short', day: '2-digit', month: 'short',
                      })}
                    </td>
                    <td data-label="Production">{j.production} u.</td>
                    <td data-label="Ventes">{j.ventes} u.</td>
                    <td data-label="Invendus">
                      {j.invendus > 0 ? (
                        <span className="badge badge-danger">{j.invendus}</span>
                      ) : (
                        <span className="badge badge-success">0</span>
                      )}
                    </td>
                    <td data-label="CA" style={{ fontWeight: 600 }}>
                      {formatFCFA(j.ca)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}