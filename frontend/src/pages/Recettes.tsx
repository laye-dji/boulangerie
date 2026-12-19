import React, { useEffect, useState } from 'react';
import { recetteApi, stockApi } from '../api';
import { formatFCFA } from '../utils/currency';
import PageHeader from '../components/ui/PageHeader';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import ResultDialog from '../components/ui/ResultDialog';
import { useToast } from '../components/ui/Toast';

export default function Recettes() {
  const toast = useToast();
  const [recettes, setRecettes] = useState<any[]>([]);
  const [stocks, setStocks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    nom: '',
    description: '',
    ingredients: [{ stock_id: 0, quantite: 1000 }],
  });
  const [submitting, setSubmitting] = useState(false);

  const [detailRecette, setDetailRecette] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);
  const [resultDialog, setResultDialog] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [r, s] = await Promise.all([recetteApi.list(), stockApi.list()]);
      setRecettes(r.data);
      setStocks(s.data);
    } catch {
      setError('Impossible de charger les données');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = recettes.filter(r =>
    !search.trim() || r.nom.toLowerCase().includes(search.toLowerCase())
  );

  const openCreate = () => {
    setForm({ nom: '', description: '', ingredients: [{ stock_id: 0, quantite: 1000 }] });
    setShowForm(true);
  };

  const addIngredient = () =>
    setForm({ ...form, ingredients: [...form.ingredients, { stock_id: 0, quantite: 0 }] });

  const removeIngredient = (idx: number) => {
    if (form.ingredients.length <= 1) return;
    setForm({ ...form, ingredients: form.ingredients.filter((_, i) => i !== idx) });
  };

  const updateIngredient = (idx: number, patch: any) => {
    const next = [...form.ingredients];
    next[idx] = { ...next[idx], ...patch };
    setForm({ ...form, ingredients: next });
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const valid = form.ingredients.filter(i => i.stock_id > 0 && i.quantite > 0);
      if (valid.length === 0) {
        toast.show('error', 'Ajoutez au moins un ingrédient');
        return;
      }
      await recetteApi.create({
        nom: form.nom,
        description: form.description,
        prix_vente: 0,
        quantite_produite: 0,
        ingredients: valid,
      });
      toast.show('success', 'Recette créée');
      setShowForm(false);
      load();
    } catch (err: any) {
      toast.show('error', err.response?.data?.message || 'Erreur');
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = async (r: any) => {
    setDetailRecette(r);
    setDetailLoading(true);
    try {
      const { data } = await recetteApi.consommation(r.id);
      setDetailRecette({ ...r, ...data });
    } catch {
      toast.show('error', 'Erreur lors du chargement');
    } finally {
      setDetailLoading(false);
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const { data } = await recetteApi.remove(confirmDelete.id);
      setConfirmDelete(null);
      setResultDialog({
        variant: 'success',
        title: 'Recette supprimée',
        icon: '🗑️',
        message: data.avertissement || `"${confirmDelete.nom}" a été définitivement supprimée.`,
        details: data.productions_historiques > 0 ? [
          { label: 'Productions historiques', value: `${data.productions_historiques}` },
        ] : undefined,
        actions: [{ label: 'OK', variant: 'primary', onClick: () => setResultDialog(null) }],
      });
      load();
    } catch (err: any) {
      setConfirmDelete(null);
      const msg = err.response?.data?.message || 'Erreur lors de la suppression';
      const produits = err.response?.data?.produits_lies;
      setResultDialog({
        variant: 'danger',
        title: 'Impossible de supprimer',
        icon: '⛔',
        message: msg,
        table: produits ? {
          headers: ['Produit lié', 'Action'],
          rows: produits.map((p: any) => [
            { text: p.nom, bold: true },
            { text: 'Modifier la recette de ce produit', color: 'var(--text-muted)' },
          ]),
        } : undefined,
        actions: [{ label: 'OK', variant: 'primary', onClick: () => setResultDialog(null) }],
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <div className="page-container">Chargement...</div>;

  return (
    <>
      <div className="page-container">
        <PageHeader
          title="📖 Recettes"
          subtitle="Chaque recette définit les quantités de matières premières pour 1 kg de farine"
          actions={
            <button onClick={openCreate} className="btn-primary" style={{ width: 'auto', marginTop: 0 }}>
              ➕ Nouvelle recette
            </button>
          }
        />

        {error && <div className="error-box">{error}</div>}

        {recettes.length > 0 && (
          <input
            type="text"
            placeholder="🔍 Rechercher une recette..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="form-input"
            style={{ marginBottom: 20, maxWidth: 400 }}
          />
        )}

        {filtered.length === 0 ? (
          <EmptyState
            icon="📖"
            title={search ? 'Aucun résultat' : 'Aucune recette'}
            description={
              search
                ? 'Aucune recette ne correspond à cette recherche'
                : 'Créez votre première recette (pâte à pain, croissant, etc.)'
            }
            action={
              !search
                ? <button onClick={openCreate} className="btn-primary" style={{ width: 'auto' }}>Créer une recette</button>
                : undefined
            }
          />
        ) : (
          <div className="grid-cards">
            {filtered.map((r: any) => {
              const totalG = (r.ingredients || []).reduce(
                (s: number, i: any) => s + Number(i.quantite), 0
              );
              const nbIng = (r.ingredients || []).length;

              return (
                <div key={r.id} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                  <h3 style={{ margin: 0, fontSize: 17 }}>{r.nom}</h3>
                  {r.description && (
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '6px 0 0' }}>
                      {r.description}
                    </p>
                  )}

                  <div style={{
                    marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)',
                    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12,
                  }}>
                    <div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                        Ingrédients
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>{nbIng}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                        Total pâte
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
                        {(totalG / 1000).toFixed(2)} kg
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                    <button
                      onClick={() => openDetail(r)}
                      className="btn-secondary"
                      style={{ flex: 1, padding: '8px 12px', fontSize: 13 }}
                    >
                      👁️ Détail
                    </button>
                    <button
                      onClick={() => setConfirmDelete(r)}
                      className="btn-logout"
                      style={{ flex: 1, padding: '8px 12px', fontSize: 13 }}
                    >
                      🗑️ Supprimer
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODALE CRÉATION */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 620 }}>
            <div className="modal-header">
              <h2 className="modal-title">Nouvelle recette</h2>
              <button className="modal-close" onClick={() => setShowForm(false)}>×</button>
            </div>
            <form onSubmit={submitForm}>
              <label className="form-label">Nom de la recette</label>
              <input required value={form.nom}
                onChange={e => setForm({ ...form, nom: e.target.value })}
                placeholder="Ex: Pâte à pain" className="form-input" autoFocus />

              <label className="form-label">Description (optionnel)</label>
              <input value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                className="form-input" />

              <label className="form-label">Ingrédients (grammes pour 1 kg de farine)</label>
              {form.ingredients.map((ing, idx) => (
                <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
                  <select value={ing.stock_id}
                    onChange={e => updateIngredient(idx, { stock_id: +e.target.value })}
                    className="form-input" style={{ flex: 2 }}>
                    <option value={0}>-- Choisir une matière --</option>
                    {stocks.map((s: any) => (
                      <option key={s.id} value={s.id}>{s.nom_produit} ({s.unite})</option>
                    ))}
                  </select>
                  <input type="number" min="0" step="0.01"
                    value={ing.quantite || ''}
                    onChange={e => updateIngredient(idx, { quantite: +e.target.value })}
                    placeholder="Grammes" className="form-input" style={{ flex: 1 }} />
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>g</span>
                  <button type="button" onClick={() => removeIngredient(idx)}
                    disabled={form.ingredients.length <= 1}
                    className="btn-logout" style={{ padding: '8px 10px' }}>🗑️</button>
                </div>
              ))}
              <button type="button" onClick={addIngredient}
                className="btn-secondary" style={{ marginTop: 4 }}>
                ➕ Ajouter un ingrédient
              </button>
              <div className="modal-footer">
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Annuler</button>
                <button type="submit" disabled={submitting} className="btn-primary" style={{ marginTop: 0 }}>
                  {submitting ? '...' : '✅ Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE DÉTAIL */}
      {detailRecette && (
        <div className="modal-overlay" onClick={() => setDetailRecette(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="modal-header">
              <h2 className="modal-title">📖 {detailRecette.nom}</h2>
              <button className="modal-close" onClick={() => setDetailRecette(null)}>×</button>
            </div>
            {detailLoading ? (
              <p style={{ color: 'var(--text-muted)' }}>Chargement...</p>
            ) : detailRecette.ingredients && detailRecette.ingredients.length > 0 ? (
              <>
                <div style={{
                  padding: 14, background: 'var(--surface-2)',
                  borderRadius: 'var(--r-md)', marginBottom: 16, fontSize: 13,
                }}>
                  <strong>💡</strong> Pour 1 kg de farine, cette recette consomme{' '}
                  <strong>{(Number(detailRecette.total_g) / 1000).toFixed(2)} kg</strong> de matières.
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Matière</th><th>Quantité</th><th>Équivalent</th>
                        <th>Ratio</th><th>Stock</th><th>Coût</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailRecette.ingredients.map((i: any) => (
                        <tr key={i.stock_id}>
                          <td data-label="Matière"><strong>{i.nom_produit}</strong></td>
                          <td data-label="Quantité">{Number(i.grammes).toFixed(0)} g</td>
                          <td data-label="Équivalent">{Number(i.quantite_unite).toFixed(2)} {i.unite}</td>
                          <td data-label="Ratio">{i.ratio.toFixed(1)}%</td>
                          <td data-label="Stock">{Number(i.stock_actuel).toFixed(2)} {i.unite}</td>
                          <td data-label="Coût">{formatFCFA(i.cout_matiere)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p style={{ color: 'var(--text-muted)' }}>Aucun ingrédient</p>
            )}
            <div className="modal-footer">
              <button onClick={() => setDetailRecette(null)} className="btn-primary" style={{ marginTop: 0 }}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        title="Supprimer cette recette ?"
        message={`"${confirmDelete?.nom}" sera définitivement supprimée. Les matières premières restent dans le stock.`}
        confirmLabel="🗑️ Supprimer"
        variant="danger"
        icon="🗑️"
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(null)}
        loading={deleting}
      />

      <ResultDialog
        open={!!resultDialog}
        title={resultDialog?.title || ''}
        icon={resultDialog?.icon}
        variant={resultDialog?.variant || 'success'}
        message={resultDialog?.message}
        details={resultDialog?.details}
        table={resultDialog?.table}
        actions={resultDialog?.actions}
        onClose={() => setResultDialog(null)}
      />
    </>
  );
}