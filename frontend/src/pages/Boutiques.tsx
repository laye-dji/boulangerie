import React, { useEffect, useState } from 'react';
import { tenantApi } from '../api';

interface Tenant {
  id: number;
  nom: string;
  adresse: string | null;
  actif: boolean;
  nb_users: number;
  nb_stocks: number;
}

export default function Boutiques() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [error, setError] = useState('');

  const [form, setForm] = useState({ nom: '', adresse: '', actif: true });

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

  return (
    <div style={{ padding: 24, fontFamily: 'sans-serif', maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 10 }}>🏪 Boutiques</h3>
        <button onClick={openCreate} style={styles.primaryBtn}>➕ Nouvelle boutique</button>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {showForm && (
        <form onSubmit={submit} style={styles.formCard}>
          <h2 style={{ marginTop: 0 }}>{editing ? 'Modifier' : 'Créer'} une boutique</h2>

          <label style={styles.label}>Nom</label>
          <input
            required
            value={form.nom}
            onChange={e => setForm({ ...form, nom: e.target.value })}
            placeholder="Ex: Boulangerie du Marché"
            style={styles.input}
          />

          <label style={styles.label}>Adresse</label>
          <input
            value={form.adresse}
            onChange={e => setForm({ ...form, adresse: e.target.value })}
            placeholder="Ex: Dakar"
            style={styles.input}
          />

          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button type="submit" style={styles.primaryBtn}>
              {editing ? '💾 Enregistrer' : '✅ Créer'}
            </button>
            <button
              type="button"
              onClick={() => { setShowForm(false); setEditing(null); }}
              style={styles.secondaryBtn}
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      <div style={styles.grid}>
        {tenants.map(t => (
          <div key={t.id} style={{ ...styles.card, opacity: t.actif ? 1 : 0.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <h3 style={{ margin: -0 }}>{t.nom}</h3>
              <span style={{
                ...styles.badge,
                background: t.actif ? '#d4f4dd' : '#f4d4d4',
                color: t.actif ? '#27ae60' : '#c0392b',
              }}>
                {t.actif ? 'Active' : 'Inactive'}
              </span>
            </div>
            {t.adresse && <p style={styles.desc}>📍 {t.adresse}</p>}

            <div style={styles.stats}>
              <div>
                <div style={styles.statLabel}>Utilisateurs</div>
                <div style={styles.statValue}>{t.nb_users}</div>
              </div>
              <div>
                <div style={styles.statLabel}>Produits en stock</div>
                <div style={styles.statValue}>{t.nb_stocks}</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button onClick={() => openEdit(t)} style={styles.smallBtn}>✏️ Modifier</button>
              <button onClick={() => toggleActif(t)} style={styles.smallBtn}>
                {t.actif ? '⏸️ Désactiver' : '▶️ Activer'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {tenants.length === 0 && !showForm && (
        <div style={styles.emptyBox}>Aucune boutique. Crée la première !</div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  primaryBtn: {
    padding: '10px 18px', background: '#2c1810', color: '#fff',
    border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 14, fontWeight: 'bold',
  },
  secondaryBtn: {
    padding: '10px 18px', background: '#e8dfd5', color: '#2c1810',
    border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 14,
  },
  smallBtn: {
    padding: '6px 12px', background: '#f4ede5', color: '#2c1810',
    border: '1px solid #d8cabb', borderRadius: 6, cursor: 'pointer', fontSize: 12,
  },
  formCard: {
    background: '#fff', padding: 24, borderRadius: 10,
    boxShadow: '0 2px 8px rgba(0,0,0,0.08)', marginBottom: 24,
  },
  input: {
    width: '100%', padding: '8px 12px', border: '1px solid #ddd',
    borderRadius: 6, fontSize: 14, boxSizing: 'border-box', marginTop: 4,
  },
  label: { display: 'block', fontSize: 12, fontWeight: 'bold', color: '#555', marginTop: 12 },
  grid: {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16,
  },
  card: {
    background: '#fff', padding: 20, borderRadius: 10,
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)', border: '1px solid #ede4d8',
  },
  badge: {
    padding: '2px 10px', borderRadius: 10, fontSize: 11, fontWeight: 'bold',
  },
  desc: { fontSize: 13, color: '#777', margin: '8px 0 0 0' },
  stats: {
    display: 'flex', gap: 24, marginTop: 16, borderTop: '1px solid #eee', paddingTop: 12,
  },
  statLabel: { fontSize: 11, color: '#999', textTransform: 'uppercase' },
  statValue: { fontSize: 18, fontWeight: 'bold', marginTop: 2 },
  errorBox: {
    padding: 12, background: '#fdeaea', color: '#c0392b',
    borderRadius: 6, marginBottom: 16, fontSize: 14,
  },
  emptyBox: {
    padding: 40, textAlign: 'center', color: '#999',
    background: '#fff', borderRadius: 10, border: '2px dashed #ddd',
  },
};