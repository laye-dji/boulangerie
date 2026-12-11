import React, { useEffect, useState } from 'react';
import { recetteApi, stockApi } from '../api';
import { formatFCFA } from '../utils/currency';

interface Ingredient {
  stock_id: number;
  quantite: number;
}

interface StockItem {
  id: number;
  nom_produit: string;
  unite: string;
  prix_unitaire: number;
  quantite: number;
}

export default function Recettes() {
  const [recettes, setRecettes] = useState<any[]>([]);
  const [stocks, setStocks] = useState<StockItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');

 const [form, setForm] = useState({
  nom: '',
  description: '',
  prix_vente: 0,
  quantite_produite: 0,
  ingredients: [{ stock_id: 0, quantite: 1 }] as Ingredient[],
});

  const load = async () => {
    try {
      const [r1, r2] = await Promise.all([recetteApi.list(), stockApi.list()]);
      setRecettes(r1.data);
      setStocks(r2.data);
    } catch {
      setError('Impossible de charger les données');
    }
  };

  useEffect(() => { load(); }, []);

  // Calcul du coût en temps réel
  const coutEstime = form.ingredients.reduce((sum, ing) => {
    const stock = stocks.find(s => s.id === ing.stock_id);
    return sum + (stock ? Number(stock.prix_unitaire) * Number(ing.quantite) : 0);
  }, 0);

  const marge = form.prix_vente - coutEstime;
  const margePct = form.prix_vente > 0 ? (marge / form.prix_vente) * 100 : 0;

  const addIngredient = () =>
    setForm({ ...form, ingredients: [...form.ingredients, { stock_id: 0, quantite: 1 }] });

  const removeIngredient = (idx: number) => {
    if (form.ingredients.length <= 1) return;
    setForm({ ...form, ingredients: form.ingredients.filter((_, i) => i !== idx) });
  };

  const updateIngredient = (idx: number, patch: Partial<Ingredient>) => {
    const next = [...form.ingredients];
    next[idx] = { ...next[idx], ...patch };
    setForm({ ...form, ingredients: next });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validIngredients = form.ingredients.filter(i => i.stock_id > 0 && i.quantite > 0);
    if (validIngredients.length === 0) {
      setError('Ajoute au moins un ingrédient valide');
      return;
    }

    try {
      await recetteApi.create({
        nom: form.nom,
        description: form.description,
        prix_vente: form.prix_vente,
        ingredients: validIngredients,
        quantite_produite: form.quantite_produite,
      });
      setForm({
        nom: '',
        description: '',
        prix_vente: 0,
        quantite_produite: 0,
        ingredients: [{ stock_id: 0, quantite: 1 }],
      });
      setShowForm(false);
      load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Erreur lors de la création');
    }
  };

  return (
    <div style={{ padding: 24, fontFamily: 'sans-serif', maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>📖 Recettes</h2>
        <button onClick={() => setShowForm(!showForm)} style={styles.primaryBtn }>
          {showForm ? '✕ Annuler' : '➕ Nouvelle recette'}
        </button>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {showForm && (
        <form onSubmit={submit} style={styles.formCard}>
          <h3 style={{ marginTop: 0 }}>Nouvelle recette</h3>

          <div style={styles.row}>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Nom</label>
              <input
                required
                value={form.nom}
                onChange={e => setForm({ ...form, nom: e.target.value })}
                placeholder="Ex: Baguette tradition"
                style={styles.input}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={styles.label}>Prix de vente (FCFA)</label>
              <input
                required
                type="number"
                step="1"
                min="0"
                value={form.prix_vente}
                onChange={e => setForm({ ...form, prix_vente: +e.target.value })}
                style={styles.input}
              />
            </div>
          </div>

          <label style={styles.label}>Description</label>
          <textarea
            value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            placeholder="Description optionnelle"
            style={{ ...styles.input, minHeight: 60 }}
          />

          <h3 style={{ marginTop: 24 }}>Ingrédients</h3>

          {form.ingredients.map((ing, idx) => {
            const stock = stocks.find(s => s.id === ing.stock_id);
            const coutLigne = stock ? Number(stock.prix_unitaire) * Number(ing.quantite) : 0;
            return (
              <div key={idx} style={styles.ingredientRow}>
                <select
                  value={ing.stock_id}
                  onChange={e => updateIngredient(idx, { stock_id: +e.target.value })}
                  style={{ ...styles.input, flex: 2 }}
                >
                  <option value={0}>-- Ingrédient --</option>
                  {stocks.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.nom_produit} ({s.prix_unitaire} FCFA/{s.unite})
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  min="0"
                  step="1"
                  value={ing.quantite}
                  onChange={e => updateIngredient(idx, { quantite: +e.target.value })}
                  placeholder="Quantité"
                  style={{ ...styles.input, flex: 1 }}
                />

                <span style={styles.coutLigne}>
                  {coutLigne.toFixed(2)} FCFA
                </span>

                <button
                  type="button"
                  onClick={() => removeIngredient(idx)}
                  disabled={form.ingredients.length <= 1}
                  style={styles.removeBtn}
                >
                  🗑️
                </button>
              </div>
            );
          })}

          <button type="button" onClick={addIngredient} style={styles.secondaryBtn}>
            ➕ Ajouter un ingrédient
          </button>
<div style={{ flex: 1 }}>
  <label style={styles.label}>Quantité par production</label>
  <input
    required type="number" min="0" step="1"
    value={form.quantite_produite}
    onChange={e => setForm({ ...form, quantite_produite: +e.target.value })}
    placeholder="Ex: 50"
    style={styles.input}
  />
</div>
          <div style={styles.summary}>
            <div>
              <span style={styles.summaryLabel}>Coût de production :</span>
              <span style={styles.summaryValue}>{coutEstime.toFixed(2)} FCFA</span>
            </div>
            <div>
              <span style={styles.summaryLabel}>Marge :</span>
              <span style={{ ...styles.summaryValue, color: marge >= 0 ? '#27ae60' : '#c0392b' }}>
                {marge.toFixed(2)} FCFA ({margePct.toFixed(0)}%)
              </span>
            </div>
          </div>

          <button type="submit" style={{ ...styles.primaryBtn, marginTop: 16 }}>
            ✅ Créer la recette
          </button>
        </form>
      )}

      <div style={styles.grid }>
        {recettes.length === 0 && !showForm && (
          <div style={{ ...styles.emptyBox, marginRight: 50 }}>
            Aucune recette pour l'instant. Clique sur "Nouvelle recette" pour commencer.
          </div>
        )}

        {recettes.map(r => {
          const margeR = Number(r.prix_vente) - Number(r.cout_production);
          const margeRPct = Number(r.prix_vente) > 0
            ? (margeR / Number(r.prix_vente)) * 100
            : 0;
          return (
            <div key={r.id} style={styles.card}>
              <h3 style={{ margin: '0 0 8px 0' }}>{r.nom}</h3>
              {r.description && (
                <p style={styles.desc}>{r.description}</p>
              )}
        <div style={styles.stats}>
  <div>
    <div style={styles.statLabel}>Production</div>
    <div style={styles.statValue}>{r.quantite_produite} u.</div>
  </div>
  <div>
    <div style={styles.statLabel}>Coût</div>
    <div style={styles.statValue}>{formatFCFA(r.cout_production)}</div>
  </div>
  <div>
    <div style={styles.statLabel}>Prix vente</div>
    <div style={styles.statValue}>{formatFCFA(r.prix_vente)}</div>
  </div>
  <div>
    <div style={styles.statLabel}>Marge</div>
    <div style={{ ...styles.statValue, color: margeR >= 0 ? '#27ae60' : '#c0392b' }}>
      {margeRPct.toFixed(0)}%
    </div>
  </div>
</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  primaryBtn: {
    padding: '10px 18px',
    background: '#2c1810',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 'bold',
  },
  secondaryBtn: {
    padding: '8px 14px',
    background: '#e8dfd5',
    color: '#2c1810',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 13,
    marginTop: 8,
  },
  removeBtn: {
    padding: '8px 12px',
    background: '#fdeaea',
    color: '#c0392b',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
  },
  formCard: {
    background: '#fff',
    padding: 24,
    borderRadius: 10,
    boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
    marginBottom: 24,
  },
  row: {
    display: 'flex',
    gap: 12,
    marginBottom: 12,
  },
  input: {
    width: '100%',
    padding: '8px 12px',
    border: '1px solid #ddd',
    borderRadius: 6,
    fontSize: 14,
    fontFamily: 'inherit',
    boxSizing: 'border-box',
    marginTop: 4,
  },
  label: {
    display: 'block',
    fontSize: 12,
    fontWeight: 'bold',
    color: '#555',
    marginTop: 8,
  },
  ingredientRow: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  coutLigne: {
    minWidth: 70,
    textAlign: 'right',
    fontSize: 13,
    color: '#666',
  },
  summary: {
    background: '#f4ede5',
    padding: 16,
    borderRadius: 8,
    marginTop: 16,
    display: 'flex',
    gap: 32,
    fontSize: 14,
  },
  summaryLabel: {
    color: '#666',
    marginRight: 8,
  },
  summaryValue: {
    fontWeight: 'bold',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: 16,
  },
  card: {
    background: '#fff',
    padding: 20,
    borderRadius: 10,
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
    border: '1px solid #ede4d8',
  },
  desc: {
    fontSize: 13,
    color: '#777',
    margin: '0 0 12px 0',
  },
  stats: {
    display: 'flex',
    justifyContent: 'space-between',
    borderTop: '1px solid #eee',
    paddingTop: 12,
  },
  statLabel: {
    fontSize: 11,
    color: '#999',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 2,
  },
  errorBox: {
    padding: 12,
    background: '#fdeaea',
    color: '#c0392b',
    borderRadius: 6,
    marginBottom: 16,
    fontSize: 14,
  },
  emptyBox: {
    gridColumn: '1 / -1',
    padding: 40,
    textAlign: 'center',
    color: '#999',
    background: '#fff',
    borderRadius: 10,
    border: '2px dashed #ddd',
  },
};