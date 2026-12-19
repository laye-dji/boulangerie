import React, { useEffect, useState } from 'react';
import { tenantApi, demandeSuiviApi } from '../api';
import PageHeader from '../components/ui/PageHeader';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';


interface Tenant {
  id: number;
  nom: string;
  adresse: string | null;
  actif: boolean;
  suivi: boolean;
  nb_users: number;
  nb_stocks: number;
}

export default function Boutiques() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [error, setError] = useState('');
  const [toggling, setToggling] = useState<number | null>(null);

  const [form, setForm] = useState({ nom: '', adresse: '', actif: true });

 const [confirmToggleSuivi, setConfirmToggleSuivi] = useState<Tenant | null>(null);
const [togglingSuivi, setTogglingSuivi] = useState(false);

  const load = async () => {
    try {
      const { data } = await tenantApi.list();
      setTenants(data);
    } catch {
      setError('Impossible de charger les boutiques');
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ nom: '', adresse: '', actif: true });
    setShowForm(true);
  };

  const openEdit = (t: Tenant) => {
    setEditing(t);
    setForm({ nom: t.nom, adresse: t.adresse ?? '', actif: t.actif });
    setShowForm(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await tenantApi.update(editing.id, form);
      } else {
        await tenantApi.create({ nom: form.nom, adresse: form.adresse });
      }
      setShowForm(false);
      setEditing(null);
      load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erreur');
    }
  };

  const toggleActif = async (t: Tenant) => {
    try {
      await tenantApi.update(t.id, {
        nom: t.nom,
        adresse: t.adresse,
        actif: !t.actif,
      });
      load();
    } catch {
      setError('Erreur lors du changement de statut');
    }
  };

  // ✅ Nouveau : toggle suivi direct

const doToggleSuivi = async () => {
  if (!confirmToggleSuivi) return;
  const t = confirmToggleSuivi;
  const newSuivi = !t.suivi;
  setTogglingSuivi(true);
  try {
    await demandeSuiviApi.toggleTenant(t.id, newSuivi);
    await load();
    setConfirmToggleSuivi(null);
  } catch (err: any) {
    setError(err.response?.data?.message || 'Erreur');
  } finally {
    setTogglingSuivi(false);
  }
};

// Dans le JSX :
<ConfirmDialog
  open={!!confirmToggleSuivi}
  title={confirmToggleSuivi?.suivi ? 'Désactiver le suivi ?' : 'Activer le suivi ?'}
  message={
    confirmToggleSuivi?.suivi
      ? `"${confirmToggleSuivi?.nom}" ne sera plus suivie par l'administrateur. Ses données redeviendront privées.`
      : `"${confirmToggleSuivi?.nom}" sera suivie par l'administrateur. Il pourra consulter recettes, productions, ventes et marges.`
  }
  confirmLabel={confirmToggleSuivi?.suivi ? '🚫 Désactiver' : '✅ Activer'}
  variant={confirmToggleSuivi?.suivi ? 'danger' : 'primary'}
  icon={confirmToggleSuivi?.suivi ? '🚫' : '🔍'}
  onConfirm={doToggleSuivi}
  onCancel={() => setConfirmToggleSuivi(null)}
  loading={togglingSuivi}
/>

  return (
    <div className="page-container">
      <PageHeader
        title="🏬 Boutiques"
        subtitle={`${tenants.length} boutique${tenants.length > 1 ? 's' : ''} — ${tenants.filter(t => t.suivi).length} suivie${tenants.filter(t => t.suivi).length > 1 ? 's' : ''}`}
        actions={
          <button onClick={openCreate} className="btn-primary" style={{ width: 'auto', marginTop: 0 }}>
            ➕ Nouvelle boutique
          </button>
        }
      />

      {error && <div className="error-box">{error}</div>}

      {/* Formulaire */}
      {showForm && (
        <form onSubmit={submit} className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ marginTop: 0, fontSize: 20 }}>
            {editing ? 'Modifier' : 'Créer'} une boutique
          </h2>

          <label className="form-label">Nom</label>
          <input
            required
            value={form.nom}
            onChange={e => setForm({ ...form, nom: e.target.value })}
            placeholder="Ex: Boulangerie du Marché"
            className="form-input"
          />

          <label className="form-label">Adresse</label>
          <input
            value={form.adresse}
            onChange={e => setForm({ ...form, adresse: e.target.value })}
            placeholder="Ex: 12 rue de la Paix, Dakar"
            className="form-input"
          />

          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button type="submit" className="btn-primary" style={{ width: 'auto', marginTop: 0 }}>
              {editing ? '💾 Enregistrer' : '✅ Créer'}
            </button>
            <button
              type="button"
              onClick={() => { setShowForm(false); setEditing(null); }}
              className="btn-secondary"
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      {/* Liste des boutiques */}
      {tenants.length === 0 && !showForm ? (
        <EmptyState
          icon="🏬"
          title="Aucune boutique"
          description="Créez votre première boulangerie pour commencer."
          action={
            <button onClick={openCreate} className="btn-primary" style={{ width: 'auto' }}>
              Créer la première
            </button>
          }
        />
      ) : (
        <div className="grid-cards">
          {tenants.map(t => (
            <div
              key={t.id}
              className="card"
              style={{
                opacity: t.actif ? 1 : 0.55,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >

              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                width: 'fit-content',
                padding: '4px 8px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 700,
                background: t.suivi ? 'var(--success-soft)' : 'var(--surface-2)',
                color: t.suivi ? 'var(--success)' : 'var(--text-muted)',
              }}>
                {t.suivi ? '🔍 Suivi' : '— Non suivi'}
              </span>
              {/* En-tête carte */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: 17, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {t.nom}
                  </h3>
                  {t.adresse && (
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '4px 0 0' }}>
                      📍 {t.adresse}
                    </p>
                  )}
                </div>
                <span className={`badge ${t.actif ? 'badge-success' : 'badge-danger'}`}>
                  {t.actif ? 'Active' : 'Inactive'}
                </span>
              </div>

              {/* ✅ Section suivi avec toggle switch */}
              <div style={{
                padding: 12,
                background: t.suivi ? 'var(--success-soft)' : 'var(--surface-2)',
                borderRadius: 'var(--r-md)',
                border: `1px solid ${t.suivi ? 'var(--success)' : 'var(--border)'}`,
                transition: 'all 0.2s',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: t.suivi ? 'var(--success)' : 'var(--text-muted)',
                      textTransform: 'uppercase',
                      letterSpacing: 0.3,
                    }}>
                      {t.suivi ? '🔍 Suivi activé' : '— Non suivie'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {t.suivi
                        ? 'Données visibles par l\'admin'
                        : 'Données privées'}
                    </div>
                  </div>

                  {/* Toggle switch */}
                  <button
                    onClick={() => setConfirmToggleSuivi(t)}
                    disabled={toggling === t.id}
                    aria-label={t.suivi ? 'Désactiver le suivi' : 'Activer le suivi'}
                    style={{
                      position: 'relative',
                      width: 52,
                      height: 28,
                      borderRadius: 14,
                      border: 'none',
                      background: t.suivi ? 'var(--success)' : 'var(--border-strong)',
                      cursor: toggling === t.id ? 'wait' : 'pointer',
                      transition: 'background 0.2s',
                      flexShrink: 0,
                      opacity: toggling === t.id ? 0.6 : 1,
                      padding: 0,
                    }}
                  >
                    <span style={{
                      position: 'absolute',
                      top: 3,
                      left: t.suivi ? 27 : 3,
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: '#fff',
                      transition: 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 10,
                    }}>
                      {toggling === t.id ? '⏳' : ''}
                    </span>
                  </button>
                </div>
              </div>

              {/* Stats */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 12,
                paddingTop: 12,
                borderTop: '1px solid var(--border)',
              }}>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.3 }}>
                    Utilisateurs
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
                    {t.nb_users}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.3 }}>
                    Produits
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
                    {t.nb_stocks}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div style={{
                display: 'flex',
                gap: 8,
                marginTop: 'auto',
                paddingTop: 8,
                flexWrap: 'wrap',
              }}>
                <button
                  onClick={() => openEdit(t)}
                  className="btn-secondary"
                  style={{ padding: '6px 12px', fontSize: 12, flex: 1 }}
                >
                  ✏️ Modifier
                </button>
                <button
                  onClick={() => toggleActif(t)}
                  className="btn-secondary"
                  style={{ padding: '6px 12px', fontSize: 12, flex: 1 }}
                >
                  {t.actif ? '⏸️ Désactiver' : '▶️ Activer'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}