import React, { useEffect, useState } from 'react';
import { demandeSuiviApi } from '../api';
import PageHeader from '../components/ui/PageHeader';
import EmptyState from '../components/ui/EmptyState';

export default function DemandesSuivi() {
  const [demandes, setDemandes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'en_attente' | 'toutes'>('en_attente');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await demandeSuiviApi.toutes();
      setDemandes(data);
    } catch {
      setError('Impossible de charger les demandes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const traiter = async (id: number, decision: 'approuvee' | 'refusee') => {
    const label = decision === 'approuvee' ? 'approuver' : 'refuser';
    if (!confirm(`Confirmer : ${label} cette demande ?`)) return;
    try {
      await demandeSuiviApi.traiter(id, decision);
      await load();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Erreur');
    }
  };

  const filtered = filter === 'en_attente'
    ? demandes.filter(d => d.statut === 'en_attente')
    : demandes;

  const nbEnAttente = demandes.filter(d => d.statut === 'en_attente').length;

  if (loading) return <div className="page-container">Chargement...</div>;

  return (
    <div className="page-container">
      <PageHeader
        title="📬 Demandes de suivi"
        subtitle={
          nbEnAttente > 0
            ? `${nbEnAttente} demande${nbEnAttente > 1 ? 's' : ''} en attente de traitement`
            : 'Aucune demande en attente'
        }
      />

      {error && <div className="error-box">{error}</div>}

      <div className="filter-bar">
        <button
          onClick={() => setFilter('en_attente')}
          className={`filter-chip ${filter === 'en_attente' ? 'active' : ''}`}
        >
          ⏳ En attente {nbEnAttente > 0 && `(${nbEnAttente})`}
        </button>
        <button
          onClick={() => setFilter('toutes')}
          className={`filter-chip ${filter === 'toutes' ? 'active' : ''}`}
        >
          📋 Toutes
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={filter === 'en_attente' ? '✅' : '📭'}
          title={filter === 'en_attente' ? 'Aucune demande en attente' : 'Aucune demande'}
          description={
            filter === 'en_attente'
              ? 'Toutes les demandes ont été traitées.'
              : 'Aucune boulangerie n\'a fait de demande pour le moment.'
          }
        />
      ) : (
        <div className="grid-cards">
          {filtered.map(d => (
            <div key={d.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 12 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 17 }}>{d.tenant_nom}</h3>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
                    {d.demandeur_nom} · {d.demandeur_email}
                  </p>
                </div>
                {d.statut === 'en_attente' && <span className="badge badge-warning">⏳</span>}
                {d.statut === 'approuvee' && <span className="badge badge-success">✓</span>}
                {d.statut === 'refusee' && <span className="badge badge-danger">✗</span>}
              </div>

              <div style={{
                marginTop: 16, padding: 12, background: 'var(--surface-2)',
                borderRadius: 'var(--r-md)', fontSize: 14,
              }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>
                  {d.action === 'activer' ? '✅ Demande d\'ACTIVATION' : '🚫 Demande de DÉSACTIVATION'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Suivi actuel : <strong>{d.tenant_suivi ? 'Activé' : 'Désactivé'}</strong>
                </div>
                {d.motif && (
                  <div style={{ marginTop: 8, fontSize: 13, color: 'var(--text-mid)', fontStyle: 'italic' }}>
                    « {d.motif} »
                  </div>
                )}
              </div>

              <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>
                Demande du {new Date(d.created_at).toLocaleDateString('fr-FR', {
                  day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                })}
                {d.traite_le && (
                  <span> · Traitée le {new Date(d.traite_le).toLocaleDateString('fr-FR')}</span>
                )}
              </div>

              {d.statut === 'en_attente' && (
                <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                  <button
                    onClick={() => traiter(d.id, 'approuvee')}
                    className="btn-primary"
                    style={{ flex: 1, marginTop: 0, padding: '10px 14px', fontSize: 13 }}
                  >
                    ✓ Approuver
                  </button>
                  <button
                    onClick={() => traiter(d.id, 'refusee')}
                    className="btn-secondary"
                    style={{ flex: 1, padding: '10px 14px', fontSize: 13 }}
                  >
                    ✗ Refuser
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}