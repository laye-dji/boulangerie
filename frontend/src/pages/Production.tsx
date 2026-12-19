import React, { useEffect, useState, useMemo } from 'react';
import {
  productionApi, recetteApi, stockApi,
  produitApi, chargeApi, planApi,
} from '../api';
import { formatFCFA } from '../utils/currency';
import { calculerProduction } from '../utils/production-calc';
import UniteSelect from '../components/ui/UniteSelect';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import ResultDialog from '../components/ui/ResultDialog';

type Tab = 'plan' | 'mp' | 'recettes' | 'produits' | 'charges';

const TABS: { key: Tab; label: string }[] = [
  { key: 'plan', label: ' Production du jour' },
  { key: 'mp', label: ' Matières premières' },
  { key: 'recettes', label: ' Recettes' },
  { key: 'produits', label: ' Produits' },
  { key: 'charges', label: ' Charges' },
];

export default function Production() {
  const [tab, setTab] = useState<Tab>('plan');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const [matieres, setMatieres] = useState<any[]>([]);
  const [recettes, setRecettes] = useState<any[]>([]);
  const [produits, setProduits] = useState<any[]>([]);
  const [charges, setCharges] = useState<any[]>([]);
  const [plan, setPlan] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // ─── États pour l'enregistrement (avec déduction) ───
  const [confirmEnregistrer, setConfirmEnregistrer] = useState(false);
  const [resultEnregistrer, setResultEnregistrer] = useState<any>(null);
  const [enregistrant, setEnregistrant] = useState(false);

  // ─── Chargement ───
  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, r, p, c, pl] = await Promise.all([
        stockApi.list(),
        recetteApi.list(),
        produitApi.list(),
        chargeApi.list(),
        planApi.list(date),
      ]);
      const recettesDet = await Promise.all(
        r.data.map((rec: any) => recetteApi.detail(rec.id).then(x => x.data))
      );
      setMatieres(s.data);
      setRecettes(recettesDet);
      setProduits(p.data);
      setCharges(c.data);
      const planMap: Record<number, number> = {};
      pl.data.forEach((row: any) => { planMap[row.produit_id] = row.quantite; });
      setPlan(planMap);
    } catch {
      setError('Impossible de charger les données');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, [date]);

  // ─── Calcul en temps réel ───
  const calc = useMemo(
    () => calculerProduction(produits, recettes, matieres, charges,
      Object.entries(plan).map(([id, quantite]) => ({ produit_id: +id, quantite }))),
    [produits, recettes, matieres, charges, plan]
  );

  const setQte = (produitId: number, q: number) => {
    setPlan(p => ({ ...p, [produitId]: Math.max(0, Math.round(q)) }));
  };

  // ═══════════════════════════════════════════════════════════
  // ✅ ENREGISTRER = sauvegarde + déduction du stock
  // ═══════════════════════════════════════════════════════════
 const enregistrerProduction = async () => {
  setConfirmEnregistrer(false);
  setEnregistrant(true);

  try {
    const items = Object.entries(plan)
      .filter(([_, q]) => q > 0)
      .map(([id, quantite]) => ({ produit_id: +id, quantite }));

    if (items.length === 0) {
      setResultEnregistrer({
        variant: 'warning',
        title: 'Aucune quantité à enregistrer',
        icon: '⚠️',
        message: 'Saisissez d\'abord des quantités dans le tableau.',
        actions: [{ label: 'OK', variant: 'primary', onClick: () => setResultEnregistrer(null) }],
      });
      setEnregistrant(false);
      return;
    }

    // 1. Sauvegarder le plan
    await planApi.save({ date_production: date, items });

    // 2. Enregistrer la production (plus de déduction ici)
    await productionApi.valider({ items, date_production: date });

    // ✅ Popup simple (plus de tableau de déduction)
    setResultEnregistrer({
      variant: 'success',
      title: 'Production enregistrée',
      icon: '✓',
      subtitle: 'Le plan de production a été sauvegardé',
      details: [
        { label: 'Produits enregistrés', value: `${items.length}` },
        { label: 'Total unités', value: `${items.reduce((s, i) => s + i.quantite, 0)} u.` },
      ],
      message: '💡 Le stock a déjà été déduit lors de la création des recettes.',
      actions: [
        { label: '✓ OK', variant: 'primary', onClick: () => setResultEnregistrer(null) },
      ],
    });

    loadAll();
  } catch (err: any) {
    setResultEnregistrer({
      variant: 'danger',
      title: 'Erreur lors de l\'enregistrement',
      icon: '✕',
      message: err.response?.data?.message || 'Une erreur est survenue',
      actions: [{ label: 'Fermer', variant: 'primary', onClick: () => setResultEnregistrer(null) }],
    });
  } finally {
    setEnregistrant(false);
  }
};

  const copyBon = () => {
    const text = `BON DE PRODUCTION — ${date}\n\n` +
      calc.rows.filter((r: any) => r.quantite > 0)
        .map((r: any) => `${r.produit.nom} : ${r.quantite} pièces (pâton ${r.poids_paton_g} g)`)
        .join('\n') +
      `\n\nMATIÈRES À SORTIR\n` +
      calc.besoins.map((b: any) =>
        `${b.matiere.nom_produit} : ${(b.grammes / 1000).toFixed(2)} kg`
      ).join('\n') +
      `\n\nCA prévu : ${formatFCFA(calc.total_ca)} | Coût : ${formatFCFA(calc.total_cout)} | Marge : ${formatFCFA(calc.total_marge)}`;
    navigator.clipboard.writeText(text)
      .then(() => alert('📋 Bon copié'))
      .catch(() => alert('Copie refusée'));
  };

  if (loading) return <div className="page-container">Chargement...</div>;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title"> Production du jour</h1>
          <p className="page-subtitle">
            Coûts, rendements et conformité calculés à partir de vos matières premières
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
          <div>
            <label className="form-label" style={{ marginTop: 0 }}>Date</label>
            <input type="date" value={date}
              onChange={e => setDate(e.target.value)}
              className="form-input" style={{ width: 'auto' }} />
          </div>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}

      {/* Tabs */}
      <div className="filter-bar" style={{ marginBottom: 24 }}>
        {TABS.map(t => (
          <button key={t.key}
            onClick={() => setTab(t.key)}
            className={`filter-chip ${tab === t.key ? 'active' : ''}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'plan' && (
        <TabPlan
          calc={calc}
          plan={plan}
          setQte={setQte}
          onSave={() => setConfirmEnregistrer(true)}
          onCopy={copyBon}
          validating={enregistrant}
        />
      )}
      {tab === 'mp' && <TabMatieres matieres={matieres} onReload={loadAll} />}
      {tab === 'recettes' && (
        <TabRecettes
          recettes={recettes}
          matieres={matieres}
          produits={produits}
          onReload={loadAll}
        />
      )}
      {tab === 'produits' && <TabProduits produits={produits} recettes={recettes} onReload={loadAll} />}
      {tab === 'charges' && <TabCharges charges={charges} onReload={loadAll} />}

      {/* Confirmation d'enregistrement */}
      <ConfirmDialog
        open={confirmEnregistrer}
        title="Enregistrer la production ?"
        message={`${Object.values(plan).filter(q => q > 0).length} produit(s) vont être enregistrés. Le stock des matières premières sera automatiquement déduit selon les recettes.`}
        confirmLabel="💾 Enregistrer"
        variant="primary"
        icon="💾"
        onConfirm={enregistrerProduction}
        onCancel={() => setConfirmEnregistrer(false)}
        loading={enregistrant}
      />

      <ResultDialog
        open={!!resultEnregistrer}
        title={resultEnregistrer?.title || ''}
        subtitle={resultEnregistrer?.subtitle}
        icon={resultEnregistrer?.icon}
        variant={resultEnregistrer?.variant || 'success'}
        message={resultEnregistrer?.message}
        details={resultEnregistrer?.details}
        table={resultEnregistrer?.table}
        actions={resultEnregistrer?.actions}
        onClose={() => setResultEnregistrer(null)}
      />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB 1 — Production du jour
   ═══════════════════════════════════════════════════════════ */
function TabPlan({ calc, plan, setQte, onSave, onCopy, validating }: any) {
  const nonConformes = calc.rows.filter((r: any) => r.conforme === false && r.quantite > 0);
  const margeMax = Math.max(...calc.rows.map((r: any) => Math.abs(r.marge_unitaire)), 1);

  return (
    <>
      {nonConformes.length > 0 && (
        <div style={{
          borderLeft: '4px solid var(--danger)',
          background: '#FDECEA',
          padding: '12px 16px',
          borderRadius: 8,
          marginBottom: 16,
        }}>
          <strong>⚠️ Non conforme à l'homologation :</strong>{' '}
          {nonConformes.map((r: any) => r.produit.nom).join(', ')}.
          Augmentez le poids du pâton ou revenez au prix homologué.
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Chiffre d'affaires prévu</div>
          <div className="stat-value" style={{ fontSize: 20 }}>{formatFCFA(calc.total_ca)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Coût de revient</div>
          <div className="stat-value" style={{ fontSize: 20 }}>{formatFCFA(calc.total_cout)}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            {formatFCFA(calc.total_matiere)} mat. + {formatFCFA(calc.total_charges)} charges
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Marge prévue</div>
          <div className="stat-value" style={{
            fontSize: 20,
            color: calc.total_marge < 0 ? 'var(--danger)' : 'var(--success)',
          }}>
            {formatFCFA(calc.total_marge)}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            {calc.total_ca > 0 ? Math.round((calc.total_marge / calc.total_ca) * 100) : 0}% du CA
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Farine nécessaire</div>
          <div className="stat-value" style={{ fontSize: 20 }}>
            {calc.farine_kg.toFixed(2)} kg
          </div>
        </div>
      </div>

      <div className="table-wrap" style={{ marginBottom: 16 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Quantité</th>
              <th>Pâton</th>
              <th>Poids cuit</th>
              <th>Coût mat./pce</th>
              <th>Coût revient/pce</th>
              <th>Prix</th>
              <th>Marge/pce</th>
              <th>Marge totale</th>
              <th>Homologation</th>
            </tr>
          </thead>
          <tbody>
            {calc.rows.length === 0 ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                Aucun produit. Créez d'abord un produit dans l'onglet "Produits".
              </td></tr>
            ) : calc.rows.map((r: any) => (
              <tr key={r.produit.id}>
                <td data-label="Produit"><strong>{r.produit.nom}</strong></td>
                <td data-label="Quantité">
                  <input
                    type="number" min="0"
                    value={plan[r.produit.id] || ''}
                    onChange={e => setQte(r.produit.id, +e.target.value)}
                    placeholder="0"
                    className="form-input"
                    style={{ width: 80, padding: '6px 8px', fontSize: 14 }}
                  />
                </td>
                <td data-label="Pâton">{r.poids_paton_g} g</td>
                <td data-label="Poids cuit">
                  {Math.round(r.poids_cuit_g)} g
                  {r.produit.poids_homologue_g > 0 && (
                    <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                      {' '}/ {r.produit.poids_homologue_g}
                    </span>
                  )}
                </td>
                <td data-label="Coût mat.">{formatFCFA(r.cout_matiere)}</td>
                <td data-label="Coût revient">{formatFCFA(r.cout_revient)}</td>
                <td data-label="Prix">{formatFCFA(r.produit.prix_vente)}</td>
                <td data-label="Marge/pce">
                  <span style={{ color: r.marge_unitaire < 0 ? 'var(--danger)' : undefined }}>
                    {formatFCFA(r.marge_unitaire)}
                  </span>
                  <div style={{ height: 4, background: '#eee', borderRadius: 2, marginTop: 4 }}>
                    <div style={{
                      height: '100%',
                      width: `${Math.abs(r.marge_unitaire) / margeMax * 100}%`,
                      background: r.marge_unitaire < 0 ? 'var(--danger)' : 'var(--success)',
                      borderRadius: 2,
                    }} />
                  </div>
                </td>
                <td data-label="Marge totale" style={{
                  color: r.marge_totale < 0 ? 'var(--danger)' : undefined,
                  fontWeight: 700,
                }}>
                  {formatFCFA(r.marge_totale)}
                </td>
                <td data-label="Homologation">
                  {r.conforme === null ? (
                    <span className="badge badge-neutral">Prix libre</span>
                  ) : r.conforme ? (
                    <span className="badge badge-success">✓ Conforme</span>
                  ) : (
                    <span className="badge badge-danger">✗ Non conforme</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ✅ UN SEUL BOUTON : Enregistrer (= save + déduction) */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 28, flexWrap: 'wrap' }}>
        <button
          onClick={onSave}
          disabled={validating}
          className="btn-primary"
          style={{ width: 'auto', marginTop: 0 }}
        >
          {validating ? 'Enregistrement...' : '💾 Enregistrer la production'}
        </button>
        <button onClick={onCopy} className="btn-secondary">
          📋 Copier le bon
        </button>
      </div>

      <div className="grid-2col">
        <div className="card">
          <h2 style={{ fontSize: 16, margin: '0 0 16px 0' }}>🌾 Besoins matières premières</h2>
          {calc.besoins.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
              Saisissez des quantités à produire
            </p>
          ) : (
            <table className="data-table">
              <thead>
                <tr><th>Matière</th><th>Quantité</th><th>Coût</th></tr>
              </thead>
              <tbody>
                {calc.besoins.map((b: any) => (
                  <tr key={b.matiere.id}>
                    <td data-label="Matière">{b.matiere.nom_produit}</td>
                    <td data-label="Quantité">
                      {(b.grammes / 1000).toFixed(2)} kg
                      <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                        {' '}({(b.grammes / b.matiere.poids_unite_g).toFixed(2)} × {b.matiere.unite})
                      </span>
                    </td>
                    <td data-label="Coût">{formatFCFA(b.cout)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h2 style={{ fontSize: 16, margin: '0 0 16px 0' }}>📈 Rendements</h2>
          <table className="data-table">
            <thead>
              <tr><th>Produit</th><th>Pièces/sac</th><th>CA/sac</th><th>Marge/sac</th></tr>
            </thead>
            <tbody>
              {calc.rows.map((r: any) => (
                <tr key={r.produit.id}>
                  <td data-label="Produit">{r.produit.nom}</td>
                  <td data-label="Pièces/sac">{Math.floor(r.pieces_par_sac)}</td>
                  <td data-label="CA/sac">
                    {formatFCFA(Math.floor(r.pieces_par_sac) * r.produit.prix_vente)}
                  </td>
                  <td data-label="Marge/sac" style={{
                    color: r.marge_unitaire < 0 ? 'var(--danger)' : undefined,
                  }}>
                    {formatFCFA(Math.floor(r.pieces_par_sac) * r.marge_unitaire)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ marginTop: 12, fontSize: 14 }}>
            Marge sur matières couvre{' '}
            <strong style={{
              color: calc.couverture_charges < 1 ? 'var(--danger)' : 'var(--success)',
            }}>
              {Math.round(calc.couverture_charges * 100)}%
            </strong>{' '}
            des charges du jour.
          </p>
        </div>
      </div>
    </>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB 2 — Matières premières
   ═══════════════════════════════════════════════════════════ */
function TabMatieres({ matieres, onReload }: any) {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({
    nom_produit: '',
    unite: 'sac 50 kg',
    poids_unite_g: 50000,
    prix_unitaire: 0,
    est_farine: false,
    seuil_alerte: 0,
    quantite: 0,
  });
  const [submitting, setSubmitting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({
      nom_produit: '', unite: 'sac 50 kg', poids_unite_g: 50000,
      prix_unitaire: 0, est_farine: false, seuil_alerte: 0, quantite: 0,
    });
    setShowModal(true);
  };

  const openEdit = (m: any) => {
    setEditing(m);
    setForm({
      nom_produit: m.nom_produit, unite: m.unite,
      poids_unite_g: Number(m.poids_unite_g), prix_unitaire: Number(m.prix_unitaire),
      est_farine: !!m.est_farine, seuil_alerte: Number(m.seuil_alerte), quantite: Number(m.quantite),
    });
    setShowModal(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editing) await stockApi.update(editing.id, form);
      else await stockApi.create(form);
      setShowModal(false);
      onReload();
    } catch { alert('Erreur'); }
    finally { setSubmitting(false); }
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <p style={{ color: 'var(--text-muted)', margin: 0 }}>
          Indiquez le prix réel que vous payez pour chaque unité d'achat.
        </p>
        <button onClick={openCreate} className="btn-primary" style={{ width: 'auto', marginTop: 0 }}>
          ➕ Ajouter une matière
        </button>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Matière</th>
              <th>Unité</th>
              <th>Poids (g)</th>
              <th>Prix unité</th>
              <th>Prix au kg</th>
              <th>Stock</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {matieres.map((m: any) => (
              <tr key={m.id}>
                <td data-label="Matière">
                  <strong>{m.nom_produit}</strong>
                  {m.est_farine && (
                    <span className="badge badge-success" style={{ marginLeft: 6, fontSize: 10 }}>Farine</span>
                  )}
                </td>
                <td data-label="Unité">{m.unite}</td>
                <td data-label="Poids">{m.poids_unite_g} g</td>
                <td data-label="Prix unité">{formatFCFA(m.prix_unitaire)}</td>
                <td data-label="Prix au kg">
                  {formatFCFA((Number(m.prix_unitaire) / Number(m.poids_unite_g)) * 1000)}
                </td>
                <td data-label="Stock">{m.quantite} {m.unite}</td>
                <td data-label="Actions" style={{ textAlign: 'right' }}>
                  <button onClick={() => openEdit(m)} className="btn-secondary"
                    style={{ padding: '6px 12px', fontSize: 13 }}>✏️</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">{editing ? 'Modifier' : 'Nouvelle'} matière</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={submit}>
              <label className="form-label">Nom</label>
              <input required value={form.nom_produit}
                onChange={e => setForm({ ...form, nom_produit: e.target.value })}
                placeholder="Ex: Farine T55" className="form-input" autoFocus />

              <div className="form-row">
                <div>
                  <label className="form-label">Unité d'achat</label>
                  <UniteSelect
                    value={form.unite}
                    onChange={(unite, poids_g) => setForm({ ...form, unite, poids_unite_g: poids_g })}
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Poids unité (g)</label>
                  <input type="number" required value={form.poids_unite_g}
                    onChange={e => setForm({ ...form, poids_unite_g: +e.target.value })}
                    className="form-input" />
                </div>
              </div>

              <div className="form-row">
                <div>
                  <label className="form-label">Prix unité (FCFA)</label>
                  <input type="number" required value={form.prix_unitaire}
                    onChange={e => setForm({ ...form, prix_unitaire: +e.target.value })}
                    className="form-input" />
                </div>
                <div>
                  <label className="form-label">Stock actuel</label>
                  <input type="number" step="0.01" value={form.quantite}
                    onChange={e => setForm({ ...form, quantite: +e.target.value })}
                    className="form-input" />
                </div>
              </div>

              <label className="form-label">🚨 Seuil d'alerte</label>
              <input type="number" step="0.01" value={form.seuil_alerte}
                onChange={e => setForm({ ...form, seuil_alerte: +e.target.value })}
                placeholder="Ex: 10" className="form-input" />

              <label style={{
                display: 'flex', gap: 10, alignItems: 'center',
                marginTop: 16, cursor: 'pointer',
              }}>
                <input type="checkbox" checked={form.est_farine}
                  onChange={e => setForm({ ...form, est_farine: e.target.checked })}
                  style={{ width: 20, height: 20 }} />
                <span style={{ fontSize: 14, fontWeight: 600 }}>C'est de la farine (base des recettes)</span>
              </label>

              <div className="modal-footer">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Annuler</button>
                <button type="submit" disabled={submitting} className="btn-primary" style={{ marginTop: 0 }}>
                  {submitting ? '...' : editing ? '💾 Enregistrer' : '✅ Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB 3 — Recettes (avec suppression en cascade)
   ═══════════════════════════════════════════════════════════ */
function TabRecettes({ recettes, matieres, produits, onReload }: any) {
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ nom: '', description: '', ingredients: [] as any[] });
  const [submitting, setSubmitting] = useState(false);
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);
  const [resultDialog, setResultDialog] = useState<any>(null);

  const openCreate = () => {
    setForm({ nom: '', description: '', ingredients: [{ stock_id: 0, quantite: 1000 }] });
    setShowModal(true);
  };

  // Étape 1 : valider le formulaire puis demander confirmation
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = form.ingredients.filter(i => i.stock_id > 0 && i.quantite > 0);
    if (valid.length === 0) {
      alert('Au moins un ingrédient valide');
      return;
    }
    setConfirmCreate(true);
  };

  // Étape 2 : créer + afficher le résultat avec les déductions
  const doCreate = async () => {
    setConfirmCreate(false);
    setSubmitting(true);

    try {
      const valid = form.ingredients.filter(i => i.stock_id > 0 && i.quantite > 0);

      const { data } = await recetteApi.create({
        nom: form.nom,
        description: form.description,
        prix_vente: 0,
        quantite_produite: 0,
        ingredients: valid,
      });

      const deductions = data.deductions || [];
      const alertes = data.alertes_stock || [];
      const insuffisants = deductions.filter((d: any) => Number(d.stock_apres) < 0);

      let variant: 'success' | 'warning' | 'danger' = 'success';
      let title = 'Recette créée';
      let icon = '✓';
      let subtitle = 'Stock des matières premières mis à jour';

      if (insuffisants.length > 0) {
        variant = 'danger';
        title = 'Recette créée — Stock insuffisant';
        icon = '⛔';
        subtitle = `${insuffisants.length} matière(s) en rupture`;
      } else if (alertes.length > 0) {
        variant = 'warning';
        title = 'Recette créée — Attention';
        icon = '⚠️';
        subtitle = `${alertes.length} matière(s) sous le seuil d'alerte`;
      }

      const tableRows = deductions.map((d: any) => {
        const apres = Number(d.stock_apres);
        const alerte = apres < 0;
        const sousSeuil = !alerte && d.alerte;
        const grammes = Number(d.quantite_deduite_g);

        return [
          { text: d.nom, bold: true },
          { text: `${grammes.toFixed(0)} g`, color: 'var(--text-muted)' },
          { text: `−${Number(d.quantite_deduite_unite).toFixed(2)} ${d.unite}`, bold: true },
          { text: `${Number(d.stock_avant).toFixed(2)}` },
          {
            text: `${apres.toFixed(2)} ${d.unite}`,
            color: alerte ? 'var(--danger)' : sousSeuil ? 'var(--warning)' : 'var(--success)',
            bold: true,
          },
          {
            text: alerte ? '⛔ Rupture' : sousSeuil ? '⚠️ Sous seuil' : '✓ OK',
            color: alerte ? 'var(--danger)' : sousSeuil ? 'var(--warning)' : 'var(--success)',
            bold: true,
          },
        ];
      });

      setResultDialog({
        variant,
        title,
        icon,
        subtitle,
        details: [
          { label: 'Recette créée', value: '1' },
          { label: 'Ingrédients', value: `${valid.length}` },
          { label: 'Matières déduites', value: `${deductions.length}` },
          { label: 'Alertes', value: `${alertes.length}`, color: alertes.length > 0 ? 'warning' : 'success' },
        ],
        table: deductions.length > 0 ? {
          headers: ['Matière', 'En grammes', 'Déduit', 'Avant', 'Reste après', 'Statut'],
          rows: tableRows,
        } : undefined,
        message: deductions.length === 0
          ? 'Aucune matière première déduite.'
          : undefined,
        actions: [
          { label: '✓ OK', variant: 'primary', onClick: () => setResultDialog(null) },
        ],
      });

      setShowModal(false);
      onReload();
    } catch (err: any) {
      setResultDialog({
        variant: 'danger',
        title: 'Erreur lors de la création',
        icon: '✕',
        message: err.response?.data?.message || 'Une erreur est survenue',
        actions: [{ label: 'Fermer', variant: 'primary', onClick: () => setResultDialog(null) }],
      });
    } finally {
      setSubmitting(false);
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const { data } = await recetteApi.remove(confirmDelete.id);
      setConfirmDelete(null);

      const nbProduits = Number(data.produits_supprimes) || 0;

      setResultDialog({
        variant: 'success',
        title: 'Recette supprimée',
        icon: '🗑️',
        message: data.avertissement || `"${confirmDelete.nom}" a été supprimée.`,
        details: nbProduits > 0 ? [
          { label: 'Recette supprimée', value: '1' },
          { label: 'Produits liés supprimés', value: `${nbProduits}`, color: 'warning' },
        ] : undefined,
        table: nbProduits > 0 && data.produits ? {
          headers: ['Produit supprimé'],
          rows: data.produits.map((p: any) => [{ text: p.nom, bold: true }]),
        } : undefined,
        actions: [{ label: '✓ OK', variant: 'primary', onClick: () => setResultDialog(null) }],
      });
      onReload();
    } catch (err: any) {
      setConfirmDelete(null);
      const msg = err.response?.data?.message || 'Erreur';
      setResultDialog({
        variant: 'danger',
        title: 'Impossible de supprimer',
        icon: '⛔',
        message: msg,
        actions: [{ label: 'OK', variant: 'primary', onClick: () => setResultDialog(null) }],
      });
    } finally {
      setDeleting(false);
    }
  };

  const produitsLiesDe = (recetteId: number) =>
    (produits || []).filter((p: any) => p.recette_id === recetteId);

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: 14 }}>
          Quantités pour 1 kg de farine. <strong>Les ingrédients seront déduits du stock à la création.</strong>
        </p>
        <button onClick={openCreate} className="btn-primary" style={{ width: 'auto', marginTop: 0 }}>
          ➕ Nouvelle recette
        </button>
      </div>

      {recettes.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 32 }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📖</div>
          <h3 style={{ margin: '0 0 8px' }}>Aucune recette</h3>
          <p style={{ color: 'var(--text-muted)', margin: '0 0 16px' }}>Créez votre première recette.</p>
          <button onClick={openCreate} className="btn-primary" style={{ width: 'auto' }}>Créer</button>
        </div>
      ) : (
        <div className="grid-cards">
          {recettes.map((r: any) => {
            const totalG = (r.ingredients || []).reduce((s: number, i: any) => s + Number(i.quantite), 0);
            const nbProduitsLies = produitsLiesDe(r.id).length;
            return (
              <div key={r.id} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                <h3 style={{ margin: 0 }}>{r.nom}</h3>
                {r.description && <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{r.description}</p>}
                <div style={{ marginTop: 12, fontSize: 13 }}>
                  <strong>Total pâte :</strong> {(totalG / 1000).toFixed(2)} kg
                </div>
                <div style={{ marginTop: 6, fontSize: 13, color: 'var(--text-muted)' }}>
                  {(r.ingredients || []).length} ingrédient(s)
                </div>

                {nbProduitsLies > 0 && (
                  <div style={{
                    marginTop: 10, padding: '6px 10px',
                    background: 'var(--warning-soft)',
                    borderRadius: 'var(--r-sm)',
                    fontSize: 12,
                    color: 'var(--warning)',
                    fontWeight: 600,
                  }}>
                    ⚠️ Utilisée par {nbProduitsLies} produit(s)
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 14 }}>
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

      {/* Modale création */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 620 }}>
            <div className="modal-header">
              <h2 className="modal-title">Nouvelle recette</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={submit}>
              <label className="form-label">Nom</label>
              <input required value={form.nom}
                onChange={e => setForm({ ...form, nom: e.target.value })}
                className="form-input" autoFocus />
              <label className="form-label">Description</label>
              <input value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                className="form-input" />
              <label className="form-label">Ingrédients (g pour 1 kg farine)</label>
              {form.ingredients.map((ing, idx) => (
                <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                  <select value={ing.stock_id}
                    onChange={e => {
                      const next = [...form.ingredients];
                      next[idx].stock_id = +e.target.value;
                      setForm({ ...form, ingredients: next });
                    }}
                    className="form-input" style={{ flex: 2 }}>
                    <option value={0}>-- Choisir --</option>
                    {matieres.map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {m.nom_produit} ({Number(m.quantite).toFixed(2)} {m.unite})
                      </option>
                    ))}
                  </select>
                  <input type="number" min="0" value={ing.quantite}
                    onChange={e => {
                      const next = [...form.ingredients];
                      next[idx].quantite = +e.target.value;
                      setForm({ ...form, ingredients: next });
                    }}
                    className="form-input" style={{ flex: 1 }} />
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>g</span>
                  <button type="button" onClick={() => {
                    setForm({ ...form, ingredients: form.ingredients.filter((_, i) => i !== idx) });
                  }} className="btn-logout" style={{ padding: '6px 10px' }}>🗑️</button>
                </div>
              ))}
              <button type="button" onClick={() => setForm({
                ...form,
                ingredients: [...form.ingredients, { stock_id: 0, quantite: 0 }],
              })} className="btn-secondary" style={{ marginTop: 8 }}>
                ➕ Ajouter
              </button>
              <div className="modal-footer">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Annuler</button>
                <button type="submit" disabled={submitting} className="btn-primary" style={{ marginTop: 0 }}>
                  {submitting ? '...' : '✅ Créer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation création avec déduction */}
      <ConfirmDialog
        open={confirmCreate}
        title="Créer la recette et déduire le stock ?"
        message={`${form.ingredients.filter(i => i.stock_id > 0 && i.quantite > 0).length} ingrédient(s) vont être déduits du stock selon les quantités saisies. Cette action est irréversible.`}
        confirmLabel="✅ Créer + déduire"
        variant="primary"
        icon="📖"
        onConfirm={doCreate}
        onCancel={() => setConfirmCreate(false)}
        loading={submitting}
      />

      {/* Confirmation suppression */}
      {confirmDelete && (() => {
        const produitsLies = produitsLiesDe(confirmDelete.id);
        const hasProduits = produitsLies.length > 0;
        const message = hasProduits
          ? `"${confirmDelete.nom}" sera définitivement supprimée AINSI QUE ${produitsLies.length} produit(s) lié(s) : ${produitsLies.map((p: any) => p.nom).join(', ')}. Les matières premières restent dans le stock.`
          : `"${confirmDelete.nom}" sera définitivement supprimée.`;

        return (
          <ConfirmDialog
            open={true}
            title={hasProduits ? 'Supprimer la recette ET ses produits ?' : 'Supprimer cette recette ?'}
            message={message}
            confirmLabel={hasProduits ? '🗑️ Tout supprimer' : '🗑️ Supprimer'}
            variant="danger"
            icon={hasProduits ? '⚠️' : '🗑️'}
            onConfirm={doDelete}
            onCancel={() => setConfirmDelete(null)}
            loading={deleting}
          />
        );
      })()}

      {/* ResultDialog */}
      <ResultDialog
        open={!!resultDialog}
        title={resultDialog?.title || ''}
        subtitle={resultDialog?.subtitle}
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

/* ═══════════════════════════════════════════════════════════
   TAB 4 — Produits
   ═══════════════════════════════════════════════════════════ */
function TabProduits({ produits, recettes, onReload }: any) {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({
    recette_id: 0, nom: '', poids_paton_g: 100, perte_cuisson_pct: 12,
    prix_vente: 0, poids_homologue_g: 0, prix_homologue: 0,
  });
  const [submitting, setSubmitting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({
      recette_id: recettes[0]?.id ?? 0, nom: '', poids_paton_g: 100,
      perte_cuisson_pct: 12, prix_vente: 0, poids_homologue_g: 0, prix_homologue: 0,
    });
    setShowModal(true);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    setForm({
      recette_id: p.recette_id, nom: p.nom,
      poids_paton_g: Number(p.poids_paton_g), perte_cuisson_pct: Number(p.perte_cuisson_pct),
      prix_vente: Number(p.prix_vente),
      poids_homologue_g: Number(p.poids_homologue_g), prix_homologue: Number(p.prix_homologue),
    });
    setShowModal(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.recette_id) { alert('Choisis une recette'); return; }
    setSubmitting(true);
    try {
      if (editing) await produitApi.update(editing.id, form);
      else await produitApi.create(form);
      setShowModal(false);
      onReload();
    } catch { alert('Erreur'); }
    finally { setSubmitting(false); }
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <p style={{ color: 'var(--text-muted)', margin: 0 }}>
          Pour les pains homologués, renseignez le poids et le prix fixés (0 = prix libre).
        </p>
        <button onClick={openCreate} className="btn-primary" style={{ width: 'auto', marginTop: 0 }} disabled={recettes.length === 0}>
          ➕ Ajouter un produit
        </button>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Produit</th><th>Recette</th><th>Pâton</th>
              <th>Perte cuisson</th><th>Prix vente</th>
              <th>Poids homologué</th><th>Prix homologué</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {produits.map((p: any) => (
              <tr key={p.id}>
                <td data-label="Produit"><strong>{p.nom}</strong></td>
                <td data-label="Recette">{p.recette_nom}</td>
                <td data-label="Pâton">{p.poids_paton_g} g</td>
                <td data-label="Perte">{p.perte_cuisson_pct}%</td>
                <td data-label="Prix vente">{formatFCFA(p.prix_vente)}</td>
                <td data-label="Poids homologué">{p.poids_homologue_g > 0 ? `${p.poids_homologue_g} g` : '—'}</td>
                <td data-label="Prix homologué">{p.prix_homologue > 0 ? formatFCFA(p.prix_homologue) : '—'}</td>
                <td data-label="Actions" style={{ textAlign: 'right' }}>
                  <button onClick={() => openEdit(p)} className="btn-secondary"
                    style={{ padding: '6px 12px', fontSize: 13 }}>✏️</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">{editing ? 'Modifier' : 'Nouveau'} produit</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={submit}>
              <label className="form-label">Nom</label>
              <input required value={form.nom}
                onChange={e => setForm({ ...form, nom: e.target.value })}
                className="form-input" autoFocus />
              <label className="form-label">Recette</label>
              <select required value={form.recette_id}
                onChange={e => setForm({ ...form, recette_id: +e.target.value })}
                className="form-input">
                {recettes.map((r: any) => (
                  <option key={r.id} value={r.id}>{r.nom}</option>
                ))}
              </select>
              <div className="form-row">
                <div>
                  <label className="form-label">Pâton (g)</label>
                  <input type="number" required value={form.poids_paton_g}
                    onChange={e => setForm({ ...form, poids_paton_g: +e.target.value })}
                    className="form-input" />
                </div>
                <div>
                  <label className="form-label">Perte cuisson (%)</label>
                  <input type="number" required value={form.perte_cuisson_pct}
                    onChange={e => setForm({ ...form, perte_cuisson_pct: +e.target.value })}
                    className="form-input" />
                </div>
              </div>
              <label className="form-label">Prix de vente (FCFA)</label>
              <input type="number" required value={form.prix_vente}
                onChange={e => setForm({ ...form, prix_vente: +e.target.value })}
                className="form-input" />
              <div className="form-row">
                <div>
                  <label className="form-label">Poids homologué (g, 0=libre)</label>
                  <input type="number" value={form.poids_homologue_g}
                    onChange={e => setForm({ ...form, poids_homologue_g: +e.target.value })}
                    className="form-input" />
                </div>
                <div>
                  <label className="form-label">Prix homologué (0=libre)</label>
                  <input type="number" value={form.prix_homologue}
                    onChange={e => setForm({ ...form, prix_homologue: +e.target.value })}
                    className="form-input" />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Annuler</button>
                <button type="submit" disabled={submitting} className="btn-primary" style={{ marginTop: 0 }}>
                  {submitting ? '...' : '✅ Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

/* ═══════════════════════════════════════════════════════════
   TAB 5 — Charges
   ═══════════════════════════════════════════════════════════ */
function TabCharges({ charges, onReload }: any) {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ libelle: '', montant_jour: 0 });
  const [submitting, setSubmitting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({ libelle: '', montant_jour: 0 });
    setShowModal(true);
  };
  const openEdit = (c: any) => {
    setEditing(c);
    setForm({ libelle: c.libelle, montant_jour: Number(c.montant_jour) });
    setShowModal(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editing) await chargeApi.update(editing.id, form);
      else await chargeApi.create(form);
      setShowModal(false);
      onReload();
    } catch { alert('Erreur'); }
    finally { setSubmitting(false); }
  };

  const remove = async (id: number) => {
    if (!confirm('Supprimer cette charge ?')) return;
    try { await chargeApi.remove(id); onReload(); } catch { alert('Erreur'); }
  };

  const total = charges.reduce((s: number, c: any) => s + Number(c.montant_jour), 0);

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <p style={{ color: 'var(--text-muted)', margin: 0 }}>
          Charges d'une journée de production. Réparties au prorata du poids de pâte.
        </p>
        <button onClick={openCreate} className="btn-primary" style={{ width: 'auto', marginTop: 0 }}>
          ➕ Ajouter une charge
        </button>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Charge</th>
              <th>Montant/jour</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {charges.map((c: any) => (
              <tr key={c.id}>
                <td data-label="Charge">{c.libelle}</td>
                <td data-label="Montant">{formatFCFA(c.montant_jour)}</td>
                <td data-label="Actions" style={{ textAlign: 'right' }}>
                  <button onClick={() => openEdit(c)} className="btn-secondary"
                    style={{ padding: '6px 12px', fontSize: 13, marginRight: 6 }}>✏️</button>
                  <button onClick={() => remove(c.id)} className="btn-logout"
                    style={{ padding: '6px 12px', fontSize: 13 }}>🗑️</button>
                </td>
              </tr>
            ))}
            <tr style={{ background: 'var(--surface-2)', fontWeight: 700 }}>
              <td data-label="Charge">Total du jour</td>
              <td data-label="Montant">{formatFCFA(total)}</td>
              <td></td>
            </tr>
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">{editing ? 'Modifier' : 'Nouvelle'} charge</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={submit}>
              <label className="form-label">Libellé</label>
              <input required value={form.libelle}
                onChange={e => setForm({ ...form, libelle: e.target.value })}
                className="form-input" autoFocus />
              <label className="form-label">Montant / jour (FCFA)</label>
              <input type="number" required value={form.montant_jour}
                onChange={e => setForm({ ...form, montant_jour: +e.target.value })}
                className="form-input" />
              <div className="modal-footer">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Annuler</button>
                <button type="submit" disabled={submitting} className="btn-primary" style={{ marginTop: 0 }}>
                  {submitting ? '...' : '✅ Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}