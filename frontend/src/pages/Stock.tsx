import React, { useEffect, useState, useMemo } from 'react';
import { stockApi } from '../api';
import { formatFCFA } from '../utils/currency';

interface StockItem {
  id: number;
  nom_produit: string;
  unite: string;
  quantite: number;
  seuil_alerte: number;
  prix_unitaire: number;
}

const emptyForm = {
  nom_produit: '',
  unite: 'kg',
  quantite: 0,
  seuil_alerte: 0,
  prix_unitaire: 0,
};

export default function Stock() {
  const [items, setItems] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<StockItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await stockApi.list();
      setItems(data);
    } catch {
      setError('Impossible de charger le stock');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const stats = useMemo(() => {
    const total = items.length;
    const alerts = items.filter(i => Number(i.quantite) <= Number(i.seuil_alerte)).length;
    const valeur = items.reduce(
      (s, i) => s + Number(i.quantite) * Number(i.prix_unitaire),
      0
    );
    return { total, alerts, valeur };
  }, [items]);

  const filtered = useMemo(() => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(i => i.nom_produit.toLowerCase().includes(q));
  }, [items, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setShowModal(true);
  };

  const openEdit = (item: StockItem) => {
    setEditing(item);
    setForm({
      nom_produit: item.nom_produit,
      unite: item.unite,
      quantite: Number(item.quantite),
      seuil_alerte: Number(item.seuil_alerte),
      prix_unitaire: Number(item.prix_unitaire),
    });
    setError('');
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
    setError('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (editing) {
        await stockApi.update(editing.id, form);
      } else {
        await stockApi.create(form);
      }
      closeModal();
      load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erreur lors de l\'enregistrement');
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (item: StockItem) => {
    if (!confirm(`Supprimer "${item.nom_produit}" ?`)) return;
    try {
      await stockApi.remove(item.id);
      load();
    } catch {
      alert('Erreur lors de la suppression');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">📦 Stock</h1>
          <p className="page-subtitle">Gérez vos matières premières</p>
        </div>
        <button onClick={openCreate} className="btn-primary" style={{ width: 'auto' }}>
          ➕ Ajouter un produit
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
        <div className="stat-card">
          <div className="stat-label">Produits</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Valeur totale</div>
          <div className="stat-value" style={{ fontSize: 24 }}>{formatFCFA(stats.valeur)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Alertes</div>
          <div className="stat-value" style={{
            color: stats.alerts > 0 ? 'var(--color-danger)' : 'var(--color-success)',
          }}>
            {stats.alerts}
          </div>
        </div>
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="🔍 Rechercher un produit..."
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="form-input"
        style={{ marginBottom: 20, maxWidth: 400 }}
      />

      {/* Liste */}
      {loading ? (
        <p style={{ color: 'var(--color-text-muted)' }}>Chargement...</p>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--color-text-muted)' }}>
          {search ? 'Aucun résultat' : 'Aucun produit. Ajoutez votre premier produit !'}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Produit</th>
                <th>Stock</th>
                <th>Seuil</th>
                <th>Prix unitaire</th>
                <th>Valeur</th>
                <th>Statut</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(i => {
                const qty = Number(i.quantite);
                const seuil = Number(i.seuil_alerte);
                const prix = Number(i.prix_unitaire);
                const alerte = qty <= seuil;
                return (
                  <tr key={i.id}>
                    <td data-label="Produit">
                      <strong>{i.nom_produit}</strong>
                    </td>
                    <td data-label="Stock">
                      {qty} <span style={{ color: 'var(--color-text-muted)' }}>{i.unite}</span>
                    </td>
                    <td data-label="Seuil">{seuil} {i.unite}</td>
                    <td data-label="Prix unitaire">{formatFCFA(prix)} / {i.unite}</td>
                    <td data-label="Valeur">
                      <strong>{formatFCFA(qty * prix)}</strong>
                    </td>
                    <td data-label="Statut">
                      <span className={`badge ${alerte ? 'badge-danger' : 'badge-success'}`}>
                        {alerte ? '⚠️ Alerte' : '✓ OK'}
                      </span>
                    </td>
                    <td data-label="Actions" style={{ textAlign: 'right' }}>
                      <button onClick={() => openEdit(i)} className="btn-secondary"
                        style={{ padding: '6px 12px', fontSize: 13, marginRight: 6 }}>
                        ✏️
                      </button>
                      <button onClick={() => remove(i)} className="btn-logout"
                        style={{ padding: '6px 12px', fontSize: 13 }}>
                        🗑️
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal create/edit */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">
                {editing ? '✏️ Modifier le produit' : '➕ Nouveau produit'}
              </h2>
              <button className="modal-close" onClick={closeModal}>×</button>
            </div>

            {error && <div className="error-box">{error}</div>}

            <form onSubmit={submit}>
              <label className="form-label">Nom du produit</label>
              <input
                required
                value={form.nom_produit}
                onChange={e => setForm({ ...form, nom_produit: e.target.value })}
                placeholder="Ex: Farine T65"
                className="form-input"
                autoFocus
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="form-label">Unité</label>
                  <select
                    value={form.unite}
                    onChange={e => setForm({ ...form, unite: e.target.value })}
                    className="form-input"
                  >
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="L">L</option>
                    <option value="mL">mL</option>
                    <option value="unité">unité</option>
                    <option value="sachet">sachet</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Quantité</label>
                  <input
                    required
                    type="number"
                    step="1"
                    min="0"
                    value={form.quantite}
                    onChange={e => setForm({ ...form, quantite: +e.target.value })}
                    className="form-input"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="form-label">Seuil d'alerte</label>
                  <input
                    required
                    type="number"
                    step="1"
                    min="0"
                    value={form.seuil_alerte}
                    onChange={e => setForm({ ...form, seuil_alerte: +e.target.value })}
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label">Prix unitaire (FCFA)</label>
                  <input
                    required
                    type="number"
                    step="1"
                    min="0"
                    value={form.prix_unitaire}
                    onChange={e => setForm({ ...form, prix_unitaire: +e.target.value })}
                    className="form-input"
                  />
                </div>
              </div>

              {form.prix_unitaire > 0 && form.quantite > 0 && (
                <div style={{
                  marginTop: 16, padding: 12, background: '#F4EDE5',
                  borderRadius: 8, fontSize: 14,
                }}>
                  <strong>Valeur totale :</strong>{' '}
                  {formatFCFA(form.prix_unitaire * form.quantite)}
                </div>
              )}

              <div className="modal-footer">
                <button type="button" onClick={closeModal} className="btn-secondary">
                  Annuler
                </button>
                <button type="submit" disabled={submitting} className="btn-primary" style={{ marginTop: 0 }}>
                  {submitting ? 'Enregistrement...' : editing ? '💾 Enregistrer' : '✅ Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}