import React, { useEffect, useState, useMemo } from 'react';
import { venteApi, recetteApi } from '../api';
import { formatFCFA } from '../utils/currency';

interface Vente {
  id: number;
  recette: string;
  recette_id: number;
  quantite: number;
  prix_total: number;
  date_vente: string;
}

interface Recette {
  id: number;
  nom: string;
  prix_vente: number;
}

type Periode = 'jour' | 'semaine' | 'mois' | 'tout';

export default function Ventes() {
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [recettes, setRecettes] = useState<Recette[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ recette_id: 0, quantite: 1, date_vente: today() });
  const [periode, setPeriode] = useState<Periode>('jour');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [v, r] = await Promise.all([venteApi.list(), recetteApi.list()]);
      setVentes(v.data);
      setRecettes(r.data);
    } catch {
      setError('Impossible de charger les ventes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - 7);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    return ventes.filter(v => {
      const d = new Date(v.date_vente);
      if (periode === 'jour') return v.date_vente.slice(0, 10) === todayStr;
      if (periode === 'semaine') return d >= startOfWeek;
      if (periode === 'mois') return d >= startOfMonth;
      return true;
    });
  }, [ventes, periode]);

  const stats = useMemo(() => {
    const ca = filtered.reduce((s, v) => s + Number(v.prix_total), 0);
    const articles = filtered.reduce((s, v) => s + Number(v.quantite), 0);
    return { ca, articles, nbVentes: filtered.length };
  }, [filtered]);

  const recetteSelectionnee = recettes.find(r => r.id === form.recette_id);
  const prixEstime = recetteSelectionnee
    ? Number(recetteSelectionnee.prix_vente) * form.quantite
    : 0;

  const openModal = () => {
    setForm({ recette_id: recettes[0]?.id ?? 0, quantite: 1, date_vente: today() });
    setError('');
    setShowModal(true);
  };

  const closeModal = () => { setShowModal(false); setError(''); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.recette_id) {
      setError('Choisis une recette');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await venteApi.create(form);
      closeModal();
      load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erreur');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title"> Ventes</h1>
          <p className="page-subtitle">Suivez vos ventes quotidiennes</p>
        </div>
        <button onClick={openModal} className="btn-primary" style={{ width: 'auto' }}>
          ➕ Nouvelle vente
        </button>
      </div>

      {/* Filtres */}
      <div className="filter-bar">
        {([
          { key: 'jour', label: "Aujourd'hui" },
          { key: 'semaine', label: '7 derniers jours' },
          { key: 'mois', label: 'Ce mois' },
          { key: 'tout', label: 'Tout' },
        ] as const).map(f => (
          <button
            key={f.key}
            onClick={() => setPeriode(f.key)}
            className={`filter-chip ${periode === f.key ? 'active' : ''}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
        <div className="stat-card">
          <div className="stat-label">Chiffre d'affaires</div>
          <div className="stat-value" style={{ fontSize: 24 }}>{formatFCFA(stats.ca)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Articles vendus</div>
          <div className="stat-value">{stats.articles}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Transactions</div>
          <div className="stat-value">{stats.nbVentes}</div>
        </div>
      </div>

      {/* Liste */}
      {loading ? (
        <p style={{ color: 'var(--color-text-muted)' }}>Chargement...</p>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--color-text-muted)' }}>
          Aucune vente sur cette période
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Produit</th>
                <th>Quantité</th>
                <th>Prix unitaire</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(v => {
                const unit = Number(v.prix_total) / Number(v.quantite);
                return (
                  <tr key={v.id}>
                    <td data-label="Date">
                      {new Date(v.date_vente).toLocaleDateString('fr-FR')}
                    </td>
                    <td data-label="Produit">
                      <strong>{v.recette}</strong>
                    </td>
                    <td data-label="Quantité">{v.quantite}</td>
                    <td data-label="Prix unitaire">{formatFCFA(unit)}</td>
                    <td data-label="Total">
                      <strong style={{ color: 'var(--color-primary)' }}>
                        {formatFCFA(v.prix_total)}
                      </strong>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal ajout vente */}
      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">➕ Nouvelle vente</h2>
              <button className="modal-close" onClick={closeModal}>×</button>
            </div>

            {error && <div className="error-box">{error}</div>}

            {recettes.length === 0 ? (
              <div className="error-box">
                Aucune recette disponible. Créez d'abord une recette.
              </div>
            ) : (
              <form onSubmit={submit}>
                <label className="form-label">Produit</label>
                <select
                  required
                  value={form.recette_id}
                  onChange={e => setForm({ ...form, recette_id: +e.target.value })}
                  className="form-input"
                  autoFocus
                >
                  <option value={0}>-- Choisir une recette --</option>
                  {recettes.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.nom} — {formatFCFA(r.prix_vente)}
                    </option>
                  ))}
                </select>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label className="form-label">Quantité</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={form.quantite}
                      onChange={e => setForm({ ...form, quantite: +e.target.value })}
                      className="form-input"
                    />
                  </div>
                  <div>
                    <label className="form-label">Date</label>
                    <input
                      type="date"
                      required
                      value={form.date_vente}
                      onChange={e => setForm({ ...form, date_vente: e.target.value })}
                      className="form-input"
                    />
                  </div>
                </div>

                {prixEstime > 0 && (
                  <div style={{
                    marginTop: 16, padding: 14, background: '#F4EDE5',
                    borderRadius: 10, display: 'flex', justifyContent: 'space-between',
                    alignItems: 'center',
                  }}>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>
                      Total à encaisser
                    </span>
                    <strong style={{ fontSize: 22, color: 'var(--color-primary)' }}>
                      {formatFCFA(prixEstime)}
                    </strong>
                  </div>
                )}

                <div className="modal-footer">
                  <button type="button" onClick={closeModal} className="btn-secondary">
                    Annuler
                  </button>
                  <button type="submit" disabled={submitting} className="btn-primary" style={{ marginTop: 0 }}>
                    {submitting ? 'Enregistrement...' : '✅ Enregistrer'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function today() {
  return new Date().toISOString().slice(0, 10);
}