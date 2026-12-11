import React, { useEffect, useState, useMemo } from 'react';
import { bilanApi, produitApi } from '../api';
import { formatFCFA } from '../utils/currency';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import EmptyState from '../components/ui/EmptyState';

interface LigneBilan {
  produit_id: number;
  produit_nom: string;
  prix_vente: number;
  quantite_produite: number;
  quantite_vendue: number;
  quantite_invendue: number;
  ca_jour: number;
}

export default function Bilan() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [produits, setProduits] = useState<any[]>([]);
  const [lignes, setLignes] = useState<Record<number, LigneBilan>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const [p, b] = await Promise.all([
        produitApi.list(),
        bilanApi.list(date),
      ]);
      setProduits(p.data);

      // Construire la map : pour chaque produit, soit les données du bilan, soit vide
      const map: Record<number, LigneBilan> = {};
      for (const prod of p.data) {
        const existant = b.data.find((x: any) => x.produit_id === prod.id);
        map[prod.id] = {
          produit_id: prod.id,
          produit_nom: prod.nom,
          prix_vente: Number(prod.prix_vente) || 0,
          quantite_produite: existant ? Number(existant.quantite_produite) : 0,
          quantite_vendue: existant ? Number(existant.quantite_vendue) : 0,
          quantite_invendue: existant ? Number(existant.quantite_invendue) : 0,
          ca_jour: existant ? Number(existant.ca_jour) : 0,
        };
      }
      setLignes(map);
    } catch {
      setError('Impossible de charger les données');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [date]);

  // Mise à jour d'une ligne
  const updateLigne = (produitId: number, champ: keyof LigneBilan, valeur: number) => {
    setLignes(prev => {
      const ligne = { ...prev[produitId] };
      (ligne as any)[champ] = Math.max(0, Math.round(valeur));

      // Auto-calculs intelligents
      if (champ === 'quantite_produite') {
        // Invendus = produite - vendue (jamais négatif)
        ligne.quantite_invendue = Math.max(0, ligne.quantite_produite - ligne.quantite_vendue);
      }
      if (champ === 'quantite_vendue') {
        ligne.quantite_invendue = Math.max(0, ligne.quantite_produite - ligne.quantite_vendue);
        ligne.ca_jour = ligne.quantite_vendue * ligne.prix_vente;
      }
      if (champ === 'quantite_invendue') {
        // Optionnel : si l'utilisateur ajuste manuellement les invendus
        // on ne touche pas à la production ni aux ventes
      }

      return { ...prev, [produitId]: ligne };
    });
  };

  // Totaux calculés en temps réel
  const totaux = useMemo(() => {
    const all = Object.values(lignes);
    return {
      produits: all.reduce((s, l) => s + l.quantite_produite, 0),
      vendus: all.reduce((s, l) => s + l.quantite_vendue, 0),
      invendus: all.reduce((s, l) => s + l.quantite_invendue, 0),
      ca: all.reduce((s, l) => s + l.ca_jour, 0),
    };
  }, [lignes]);

  const tauxInvendus = totaux.produits > 0
    ? (totaux.invendus / totaux.produits) * 100
    : 0;

  const save = async () => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const items = Object.values(lignes)
        .filter(l => l.quantite_produite > 0 || l.quantite_vendue > 0 || l.quantite_invendue > 0)
        .map(l => ({
          produit_id: l.produit_id,
          quantite_produite: l.quantite_produite,
          quantite_vendue: l.quantite_vendue,
          quantite_invendue: l.quantite_invendue,
          ca_jour: l.ca_jour,
        }));

      if (items.length === 0) {
        setError('Aucune donnée à enregistrer');
        return;
      }

      await bilanApi.saveBulk(date, items);
      setMessage('✅ Bilan enregistré avec succès');
      setTimeout(() => setMessage(''), 3000);
    } catch {
      setError('Erreur lors de l\'enregistrement');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="page-container">Chargement...</div>;

  if (produits.length === 0) {
    return (
      <div className="page-container">
        <PageHeader
          title="📊 Bilan du jour"
          subtitle="Déclarez vos productions, ventes et invendus"
        />
        <EmptyState
          icon="🥖"
          title="Aucun produit configuré"
          description="Créez d'abord vos produits dans le module Production avant de saisir un bilan."
        />
      </div>
    );
  }

  return (
    <div className="page-container">
      <PageHeader
        title="📊 Bilan du jour"
        subtitle="Déclarez vos productions, ventes et invendus pour chaque produit"
        actions={
          <div>
            <label className="form-label" style={{ marginTop: 0, marginBottom: 4 }}>Date</label>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="form-input"
              style={{ width: 'auto' }}
            />
          </div>
        }
      />

      {error && <div className="error-box">{error}</div>}
      {message && (
        <div style={{
          padding: '12px 16px',
          background: 'var(--success-soft)',
          color: 'var(--success)',
          borderRadius: 'var(--r-md)',
          borderLeft: '3px solid var(--success)',
          marginBottom: 16,
          fontWeight: 500,
        }}>
          {message}
        </div>
      )}

      {/* KPIs calculés en temps réel */}
      <div className="stats-grid" style={{ marginBottom: 24 }}>
        <StatCard
          label="Total produit"
          value={`${totaux.produits} u.`}
          color="default"
        />
        <StatCard
          label="Total vendu"
          value={`${totaux.vendus} u.`}
          color="success"
        />
        <StatCard
          label="Total invendu"
          value={`${totaux.invendus} u.`}
          color={totaux.invendus > 0 ? 'danger' : 'success'}
          hint={
            totaux.invendus > 0
              ? `${tauxInvendus.toFixed(1)}% de la production`
              : undefined
          }
        />
        <StatCard
          label="CA du jour"
          value={formatFCFA(totaux.ca)}
          color="default"
        />
      </div>

      {/* Tableau de saisie */}
      <div className="table-wrap" style={{ marginBottom: 20 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Prix unitaire</th>
              <th>Produit</th>
              <th>Vendu</th>
              <th>Invendu</th>
              <th>CA du jour</th>
            </tr>
          </thead>
          <tbody>
            {produits.map((p: any) => {
              const l = lignes[p.id];
              if (!l) return null;
              const invColor = l.quantite_invendue > 0 ? 'var(--danger)' : 'var(--text)';

              return (
                <tr key={p.id}>
                  <td data-label="Produit">
                    <strong>{p.nom}</strong>
                  </td>
                  <td data-label="Prix">{formatFCFA(p.prix_vente)}</td>
                  <td data-label="Produit">
                    <input
                      type="number"
                      min="0"
                      value={l.quantite_produite || ''}
                      onChange={e => updateLigne(p.id, 'quantite_produite', +e.target.value)}
                      placeholder="0"
                      className="form-input"
                      style={{ width: 90, padding: '6px 10px', fontSize: 14 }}
                    />
                  </td>
                  <td data-label="Vendu">
                    <input
                      type="number"
                      min="0"
                      value={l.quantite_vendue || ''}
                      onChange={e => updateLigne(p.id, 'quantite_vendue', +e.target.value)}
                      placeholder="0"
                      className="form-input"
                      style={{ width: 90, padding: '6px 10px', fontSize: 14 }}
                    />
                  </td>
                  <td data-label="Invendu">
                    <input
                      type="number"
                      min="0"
                      value={l.quantite_invendue || ''}
                      onChange={e => updateLigne(p.id, 'quantite_invendue', +e.target.value)}
                      placeholder="0"
                      className="form-input"
                      style={{
                        width: 90,
                        padding: '6px 10px',
                        fontSize: 14,
                        color: invColor,
                        fontWeight: l.quantite_invendue > 0 ? 600 : 400,
                      }}
                    />
                  </td>
                  <td data-label="CA du jour">
                    <strong style={{ color: 'var(--primary)' }}>
                      {formatFCFA(l.ca_jour)}
                    </strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr style={{ background: 'var(--surface-2)', fontWeight: 700 }}>
              <td data-label="Total" colSpan={2}>
                <strong>TOTAL</strong>
              </td>
              <td data-label="Produit">{totaux.produits} u.</td>
              <td data-label="Vendu">{totaux.vendus} u.</td>
              <td data-label="Invendu" style={{
                color: totaux.invendus > 0 ? 'var(--danger)' : 'var(--text)',
              }}>
                {totaux.invendus} u.
              </td>
              <td data-label="CA">
                <strong style={{ color: 'var(--primary)', fontSize: 16 }}>
                  {formatFCFA(totaux.ca)}
                </strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Info + bouton */}
      <div style={{
        padding: 16,
        background: 'var(--surface-2)',
        borderRadius: 'var(--r-md)',
        marginBottom: 20,
        fontSize: 14,
        color: 'var(--text-mid)',
      }}>
        💡 <strong>Astuce :</strong> quand tu saisis la quantité produite et vendue,
        les <strong>invendus</strong> se calculent automatiquement (Produit − Vendu).
        Tu peux aussi les ajuster manuellement si besoin.
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          onClick={save}
          disabled={saving}
          className="btn-primary"
          style={{ width: 'auto', marginTop: 0 }}
        >
          {saving ? 'Enregistrement...' : '💾 Enregistrer le bilan'}
        </button>
        <button onClick={load} className="btn-secondary">
          🔄 Actualiser
        </button>
      </div>
    </div>
  );
}