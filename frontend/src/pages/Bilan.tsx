import React, { useEffect, useState, useMemo } from 'react';
import { bilanApi, produitApi } from '../api';
import { formatFCFA } from '../utils/currency';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import PrintLayout from '../components/ui/PrintLayout';
import { useToast } from '../components/ui/Toast';

interface LigneBilan {
  produit_id: number;
  produit_nom: string;
  prix_vente: number;
  quantite_produite: number;
  quantite_vendue: number;
  quantite_invendue: number;
  ca_jour: number;
}

type PrintMode = 'jour' | 'semaine' | 'mois';

export default function Bilan() {
  const toast = useToast();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [produits, setProduits] = useState<any[]>([]);
  const [lignes, setLignes] = useState<Record<number, LigneBilan>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
   const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [previewStock, setPreviewStock] = useState<any>(null);

  const [confirmSave, setConfirmSave] = useState(false);
  const [confirmPrint, setConfirmPrint] = useState<PrintMode | null>(null);
  const [printData, setPrintData] = useState<any>(null);
  const [printLoading, setPrintLoading] = useState(false);

const [emailLoading, setEmailLoading] = useState(false);
const [logoUrl, setLogoUrl] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const [p, b] = await Promise.all([produitApi.list(), bilanApi.list(date)]);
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
useEffect(() => {
  import('../api').then(({ positionApi }) => {
    positionApi.get().then(r => {
      if (r.data.logo_url) setLogoUrl(r.data.logo_url);
    }).catch(() => {});
  });
}, []);
  function updateLigne(produitId: number, champ: keyof LigneBilan, valeur: number) {
    setLignes(prev => {
      const ligne = { ...prev[produitId] };
      (ligne as any)[champ] = Math.max(0, Math.round(valeur));
      if (champ === 'quantite_produite' || champ === 'quantite_vendue') {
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
  }

  // Preview stock
  useEffect(() => {
    const items = Object.values(lignes)
      .filter(l => l.quantite_produite > 0)
      .map(l => ({ produit_id: l.produit_id, quantite_produite: l.quantite_produite }));
    if (items.length === 0) { setPreviewStock(null); return; }
    const timeout = setTimeout(() => {
      bilanApi.previewStock(items).then(r => setPreviewStock(r.data)).catch(() => {});
    }, 500);
    return () => clearTimeout(timeout);
  }, [lignes]);

  const totaux = useMemo(() => {
    const all = Object.values(lignes);
    return {
      produits: all.reduce((s, l) => s + l.quantite_produite, 0),
      vendus: all.reduce((s, l) => s + l.quantite_vendue, 0),
      invendus: all.reduce((s, l) => s + l.quantite_invendue, 0),
      ca: all.reduce((s, l) => s + l.ca_jour, 0),
    };
  }, [lignes]);

  const tauxInvendus = totaux.produits > 0 ? (totaux.invendus / totaux.produits) * 100 : 0;

  const doSave = async () => {
    setConfirmSave(false);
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

      const { data } = await bilanApi.saveBulk(date, items);

      if (data.alertes_stock?.length > 0) {
        toast.show('warning', `${data.alertes_stock.length} matière(s) sous le seuil`);
      } else {
        toast.show('success', 'Bilan enregistré avec succès');
      }
    } catch {
      toast.show('error', 'Erreur lors de l\'enregistrement');
    } finally {
      setSaving(false);
    }
  };

  // Charger les données pour l'impression
  const openPrint = async (mode: PrintMode) => {
    setConfirmPrint(null);
    setPrintLoading(true);
    try {
      if (mode === 'jour') {
        // Utilise les lignes actuelles (même non enregistrées)
        setPrintData({
          mode: 'jour',
          date,
          lignes: Object.values(lignes).filter(l => l.quantite_produite > 0 || l.quantite_vendue > 0),
          totaux,
          tauxInvendus,
        });
      } else {
        // Récupère l'historique
        const days = mode === 'semaine' ? 7 : 30;
        const { data } = await bilanApi.rendements(days);
        setPrintData({ mode, days, ...data });
      }
    } catch {
      toast.show('error', 'Erreur lors de la préparation');
    } finally {
      setPrintLoading(false);
    }
  };

  if (loading) return <div className="page-container">Chargement...</div>;

  if (produits.length === 0) {
    return (
      <div className="page-container">
        <PageHeader title="📊 Bilan du jour" subtitle="Déclarez vos productions, ventes et invendus" />
        <EmptyState
          icon="🥖"
          title="Aucun produit configuré"
          description="Créez d'abord vos produits dans le module Production."
        />
      </div>
    );
  }

  const sendByEmail = async () => {
  if (!printData) return;
  setEmailLoading(true);
  try {
    const mode = printData.mode;
    const dateToSend = mode === 'jour' ? printData.date : undefined;
    await bilanApi.envoyerEmail(mode, dateToSend);
    toast.show('success', 'Bilan envoyé par email ✓');
  } catch (err: any) {
    toast.show('error', err.response?.data?.message || 'Erreur lors de l\'envoi');
  } finally {
    setEmailLoading(false);
  }
};

  return (
    <>
      <div className="page-container">
        <PageHeader
          title="📊 Bilan du jour"
          subtitle="Déclarez productions, ventes et invendus"
          actions={
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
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
              <button
                onClick={() => setConfirmPrint('jour')}
                className="btn-secondary"
                style={{ padding: '11px 16px' }}
              >
                🖨️ Imprimer
              </button>
            </div>
          }
        />

        {error && <div className="error-box">{error}</div>}

        {/* KPIs */}
        <div className="stats-grid" style={{ marginBottom: 24 }}>
          <StatCard label="Total produit" value={`${totaux.produits} u.`} />
          <StatCard label="Total vendu" value={`${totaux.vendus} u.`} color="success" />
          <StatCard
            label="Total invendu"
            value={`${totaux.invendus} u.`}
            color={totaux.invendus > 0 ? 'danger' : 'success'}
            hint={totaux.invendus > 0 ? `${tauxInvendus.toFixed(1)}%` : undefined}
          />
          <StatCard label="CA du jour" value={formatFCFA(totaux.ca)} />
        </div>

        {/* Tableau de saisie */}
        <div className="table-wrap" style={{ marginBottom: 20 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Produit</th>
                <th>Prix</th>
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
                return (
                  <tr key={p.id}>
                    <td data-label="Produit"><strong>{p.nom}</strong></td>
                    <td data-label="Prix">{formatFCFA(p.prix_vente)}</td>
                    <td data-label="Produit">
                      <input type="number" min="0"
                        value={l.quantite_produite || ''}
                        onChange={e => updateLigne(p.id, 'quantite_produite', +e.target.value)}
                        placeholder="0" className="form-input"
                        style={{ width: 90, padding: '6px 10px', fontSize: 14 }} />
                    </td>
                    <td data-label="Vendu">
                      <input type="number" min="0"
                        value={l.quantite_vendue || ''}
                        onChange={e => updateLigne(p.id, 'quantite_vendue', +e.target.value)}
                        placeholder="0" className="form-input"
                        style={{ width: 90, padding: '6px 10px', fontSize: 14 }} />
                    </td>
                    <td data-label="Invendu">
                      <input type="number" min="0"
                        value={l.quantite_invendue || ''}
                        onChange={e => updateLigne(p.id, 'quantite_invendue', +e.target.value)}
                        placeholder="0" className="form-input"
                        style={{
                          width: 90, padding: '6px 10px', fontSize: 14,
                          color: l.quantite_invendue > 0 ? 'var(--danger)' : 'var(--text)',
                          fontWeight: l.quantite_invendue > 0 ? 600 : 400,
                        }} />
                    </td>
                    <td data-label="CA">
                      <strong style={{ color: 'var(--primary)' }}>{formatFCFA(l.ca_jour)}</strong>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ background: 'var(--surface-2)', fontWeight: 700 }}>
                <td colSpan={2}><strong>TOTAL</strong></td>
                <td>{totaux.produits} u.</td>
                <td>{totaux.vendus} u.</td>
                <td style={{ color: totaux.invendus > 0 ? 'var(--danger)' : 'var(--text)' }}>
                  {totaux.invendus} u.
                </td>
                <td><strong style={{ color: 'var(--primary)', fontSize: 16 }}>{formatFCFA(totaux.ca)}</strong></td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Aperçu impact stock */}
        {/* {previewStock && previewStock.detail.length > 0 && (
          <div className="card" style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 16, marginTop: 0, marginBottom: 12 }}>
              📦 Impact sur le stock (aperçu)
            </h2>
            {previewStock.insuffisances.length > 0 && (
              <div style={{
                padding: 12, background: 'var(--danger-soft)',
                borderLeft: '3px solid var(--danger)',
                borderRadius: 'var(--r-md)', marginBottom: 12, fontSize: 13,
              }}>
                <strong style={{ color: 'var(--danger)' }}>⛔ Stock insuffisant :</strong>{' '}
                {previewStock.insuffisances.map((i: any) => i.nom_produit).join(', ')}
              </div>
            )}
            {previewStock.alertes.length > 0 && previewStock.insuffisances.length === 0 && (
              <div style={{
                padding: 12, background: 'var(--warning-soft)',
                borderLeft: '3px solid var(--warning)',
                borderRadius: 'var(--r-md)', marginBottom: 12, fontSize: 13,
              }}>
                <strong style={{ color: 'var(--warning)' }}>⚠️ Attention :</strong>{' '}
                {previewStock.alertes.map((a: any) => a.nom_produit).join(', ')} passeront sous le seuil
              </div>
            )}
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Matière</th><th>Besoin</th><th>Actuel</th><th>Après</th><th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {previewStock.detail.map((d: any) => (
                    <tr key={d.stock_id}>
                      <td data-label="Matière"><strong>{d.nom_produit}</strong></td>
                      <td data-label="Besoin">{d.besoin_unite.toFixed(2)} {d.unite}</td>
                      <td data-label="Actuel">{Number(d.stock_actuel).toFixed(2)} {d.unite}</td>
                      <td data-label="Après" style={{
                        color: d.insuffisant ? 'var(--danger)' : d.alerte ? 'var(--warning)' : 'var(--success)',
                        fontWeight: 700,
                      }}>
                        {Number(d.stock_apres).toFixed(2)} {d.unite}
                      </td>
                      <td data-label="Statut">
                        {d.insuffisant ? <span className="badge badge-danger">⛔</span>
                          : d.alerte ? <span className="badge badge-warning">⚠️</span>
                          : <span className="badge badge-success">✓</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )} */}

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            onClick={() => setConfirmSave(true)}
            disabled={saving}
            className="btn-primary"
            style={{ width: 'auto', marginTop: 0 }}
          >
            {saving ? 'Enregistrement...' : '💾 Enregistrer le bilan'}
          </button>
          <button onClick={load} className="btn-secondary">🔄 Actualiser</button>
       
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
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

    <div style={{ display: 'flex', gap: 6 }}>
      <button
        onClick={() => setConfirmPrint('jour')}
        className="btn-secondary"
        style={{ padding: '11px 14px', fontSize: 13 }}
        title="Imprimer le bilan du jour"
      >
        🖨️ Jour
      </button>
      <button
        onClick={() => setConfirmPrint('semaine')}
        className="btn-secondary"
        style={{ padding: '11px 14px', fontSize: 13 }}
        title="Imprimer les 7 derniers jours"
      >
        🖨️ 7j
      </button>
      <button
        onClick={() => setConfirmPrint('mois')}
        className="btn-secondary"
        style={{ padding: '11px 14px', fontSize: 13 }}
        title="Imprimer les 30 derniers jours"
      >
        🖨️ 30j
      </button>
    </div>
  </div>
        </div> 
      </div>


      {/* ═══ Confirmations ═══ */}

      <ConfirmDialog
        open={confirmSave}
        title="Enregistrer le bilan ?"
        message={`${totaux.produits} unités produites, ${totaux.vendus} vendues, ${totaux.invendus} invendues pour un CA de ${formatFCFA(totaux.ca)}. Le stock sera automatiquement mis à jour.`}
        confirmLabel="💾 Enregistrer"
        variant="primary"
        icon="💾"
        onConfirm={doSave}
        onCancel={() => setConfirmSave(false)}
        loading={saving}
      />

      <ConfirmDialog
        open={confirmPrint === 'jour'}
        title="Imprimer le bilan journalier ?"
        message={`Générer une version imprimable du bilan du ${new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.`}
        confirmLabel="🖨️ Imprimer"
        variant="primary"
        icon="📄"
        onConfirm={() => openPrint('jour')}
        onCancel={() => setConfirmPrint(null)}
      />

<ConfirmDialog
  open={confirmPrint === 'semaine'}
  title="Imprimer le bilan hebdomadaire ?"
  message="Générer une version imprimable des 7 derniers jours : totaux, rendement par produit et détail journalier."
  confirmLabel="🖨️ Imprimer"
  variant="primary"
  icon="📄"
  onConfirm={() => openPrint('semaine')}
  onCancel={() => setConfirmPrint(null)}
/>

<ConfirmDialog
  open={confirmPrint === 'mois'}
  title="Imprimer le bilan mensuel ?"
  message="Générer une version imprimable des 30 derniers jours : totaux, rendement par produit et détail journalier."
  confirmLabel="🖨️ Imprimer"
  variant="primary"
  icon="📄"
  onConfirm={() => openPrint('mois')}
  onCancel={() => setConfirmPrint(null)}
/>

      {printData && (
        <PrintLayout
          title={printData.mode === 'jour' ? 'Bilan Journalier' : printData.mode === 'semaine' ? 'Bilan Hebdomadaire' : 'Bilan Mensuel'}
          subtitle={
            printData.mode === 'jour'
              ? new Date(printData.date).toLocaleDateString('fr-FR', {
                  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
                })
              : `Période : ${printData.days} derniers jours`
          }
          meta={
            printData.mode === 'jour'
              ? [
                  { label: 'Production', value: `${printData.totaux.produits} u.` },
                  { label: 'Vendus', value: `${printData.totaux.vendus} u.` },
                  { label: 'Invendus', value: `${printData.totaux.invendus} u.` },
                  { label: 'CA', value: formatFCFA(printData.totaux.ca) },
                ]
              : [
                  { label: 'CA période', value: formatFCFA(printData.totaux.ca) },
                  { label: 'Production', value: `${printData.totaux.production} u.` },
                  { label: 'Ventes', value: `${printData.totaux.ventes} u.` },
                  { label: 'Taux inv.', value: `${printData.totaux.taux_invendus.toFixed(1)}%` },
                ]
          }
          onClose={() => setPrintData(null)}
          onEmail={sendByEmail}
          emailLoading={emailLoading}
          logoUrl={logoUrl}
        >
          {printData.mode === 'jour' ? (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr>
                  <th style={printTh}>Produit</th>
                  <th style={printTh}>Prix</th>
                  <th style={printTh}>Production</th>
                  <th style={printTh}>Vendu</th>
                  <th style={printTh}>Invendu</th>
                  <th style={printTh}>CA</th>
                </tr>
              </thead>
              <tbody>
                {printData.lignes.map((l: any) => (
                  <tr key={l.produit_id}>
                    <td style={printTd}><strong>{l.produit_nom}</strong></td>
                    <td style={printTd}>{formatFCFA(l.prix_vente)}</td>
                    <td style={printTd}>{l.quantite_produite}</td>
                    <td style={printTd}>{l.quantite_vendue}</td>
                    <td style={printTd}>{l.quantite_invendue}</td>
                    <td style={printTd}><strong>{formatFCFA(l.ca_jour)}</strong></td>
                  </tr>
                ))}
                <tr style={{ background: '#f4ede5', fontWeight: 700 }}>
                  <td style={printTd} colSpan={2}>TOTAL</td>
                  <td style={printTd}>{printData.totaux.produits}</td>
                  <td style={printTd}>{printData.totaux.vendus}</td>
                  <td style={printTd}>{printData.totaux.invendus}</td>
                  <td style={printTd}><strong>{formatFCFA(printData.totaux.ca)}</strong></td>
                </tr>
              </tbody>
            </table>
          ) : (
            <>
              <h3 style={{ color: '#B8461E', fontSize: 16, marginBottom: 12 }}>Par produit</h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, marginBottom: 24 }}>
                <thead>
                  <tr>
                    <th style={printTh}>Produit</th>
                    <th style={printTh}>Production</th>
                    <th style={printTh}>Vendus</th>
                    <th style={printTh}>Invendus</th>
                    <th style={printTh}>Taux</th>
                    <th style={printTh}>CA</th>
                  </tr>
                </thead>
                <tbody>
                  {printData.produits.map((p: any) => (
                    <tr key={p.id}>
                      <td style={printTd}><strong>{p.nom}</strong></td>
                      <td style={printTd}>{p.production}</td>
                      <td style={printTd}>{p.ventes}</td>
                      <td style={printTd}>{p.invendus}</td>
                      <td style={printTd}>{p.taux_invendus.toFixed(1)}%</td>
                      <td style={printTd}><strong>{formatFCFA(p.ca)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h3 style={{ color: '#B8461E', fontSize: 16, marginBottom: 12 }}>Par jour</h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr>
                    <th style={printTh}>Date</th>
                    <th style={printTh}>Production</th>
                    <th style={printTh}>Ventes</th>
                    <th style={printTh}>Invendus</th>
                    <th style={printTh}>CA</th>
                  </tr>
                </thead>
                <tbody>
                  {[...printData.jours].reverse().map((j: any, i: number) => (
                    <tr key={i}>
                      <td style={printTd}>{new Date(j.date).toLocaleDateString('fr-FR')}</td>
                      <td style={printTd}>{j.production}</td>
                      <td style={printTd}>{j.ventes}</td>
                      <td style={printTd}>{j.invendus}</td>
                      <td style={printTd}><strong>{formatFCFA(j.ca)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </PrintLayout>
      )}
    </>
  );
}

const printTh: React.CSSProperties = {
  padding: '10px 12px',
  textAlign: 'left',
  borderBottom: '2px solid #B8461E',
  fontSize: 11,
  textTransform: 'uppercase',
  letterSpacing: 0.4,
  background: '#FBF6EF',
  color: '#333',
};

const printTd: React.CSSProperties = {
  padding: '10px 12px',
  borderBottom: '1px solid #eee',
};



