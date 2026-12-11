import React, { useEffect, useState } from 'react';
import { suiviApi } from '../api';
import { formatFCFA } from '../utils/currency';

function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 24 }}>
      <div>
        <h1 style={{ margin: 0 }}>{title}</h1>
        {subtitle && <p style={{ margin: '6px 0 0', color: 'var(--text-muted)' }}>{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

function StatCard({ label, value, color = 'default', hint }: {
  label: string;
  value: string;
  color?: 'default' | 'success' | 'warning' | 'danger';
  hint?: string;
}) {
  const colorValue = color === 'default' ? 'var(--text)' : `var(--${color})`;
  return (
    <div className="card" style={{ minWidth: 0 }}>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6, color: colorValue }}>
        {value}
      </div>
      {hint && (
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{hint}</div>
      )}
    </div>
  );
}

function EmptyState({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: 32 }}>
      <div style={{ fontSize: 32, marginBottom: 8 }}>{icon}</div>
      <h3 style={{ margin: '0 0 6px' }}>{title}</h3>
      <p style={{ margin: 0, color: 'var(--text-muted)' }}>{description}</p>
    </div>
  );
}

// ✅ Helper : force une valeur numérique sûre
const num = (v: any): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export default function Suivi() {
  const [boutiques, setBoutiques] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [detail, setDetail] = useState<any>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    suiviApi.boutiques()
      .then(r => { setBoutiques(r.data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const openDetail = async (b: any) => {
    setSelected(b);
    setDetail(null);
    setLoadingDetail(true);
    try {
      const { data } = await suiviApi.detail(b.id, date);
      setDetail(data);
    } catch {
      alert('Erreur lors du chargement');
    } finally {
      setLoadingDetail(false);
    }
  };

  const reloadDetail = async () => {
    if (!selected) return;
    setLoadingDetail(true);
    try {
      const { data } = await suiviApi.detail(selected.id, date);
      setDetail(data);
    } catch {
      alert('Erreur');
    } finally {
      setLoadingDetail(false);
    }
  };

  const changeDate = async (newDate: string) => {
    setDate(newDate);
    if (selected) {
      setLoadingDetail(true);
      try {
        const { data } = await suiviApi.detail(selected.id, newDate);
        setDetail(data);
      } catch {
        alert('Erreur');
      } finally {
        setLoadingDetail(false);
      }
    }
  };

  if (loading) return <div className="page-container">Chargement...</div>;

  return (
    <div className="page-container">
      <PageHeader
        title="📊 Suivi des boutiques"
        subtitle="Seules les boutiques ayant accepté le suivi apparaissent ici"
        actions={
          <div>
            <label className="form-label" style={{ marginTop: 0, marginBottom: 4 }}>Date</label>
            <input type="date" value={date}
              onChange={e => changeDate(e.target.value)}
              className="form-input" style={{ width: 'auto' }} />
          </div>
        }
      />

      {boutiques.length === 0 ? (
        <EmptyState
          icon="📭"
          title="Aucune boutique suivie"
          description="Aucune boulangerie n'a encore accepté le suivi pour le moment."
        />
      ) : (
        <>
          {/* ═══ Cartes boutiques ═══ */}
          <div className="grid-cards" style={{ marginBottom: 28 }}>
            {boutiques.map(b => {
              const prodJ = num(b.production_jour);
              const invJ = num(b.invendus_jour);
              const tauxInv = prodJ > 0 ? (invJ / prodJ) * 100 : 0;

              return (
                <div
                  key={b.id}
                  className="card"
                  style={{
                    cursor: 'pointer',
                    border: selected?.id === b.id ? '2px solid var(--primary)' : '1px solid var(--border)',
                    transition: 'all 0.15s',
                  }}
                  onClick={() => openDetail(b)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                    <h3 style={{ margin: 0, fontSize: 17 }}>{b.nom}</h3>
                    {selected?.id === b.id && (
                      <span style={{
                        width: 8, height: 8, borderRadius: '50%',
                        background: 'var(--primary)', flexShrink: 0,
                      }} />
                    )}
                  </div>
                  {b.adresse && (
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '4px 0 14px' }}>
                      📍 {b.adresse}
                    </p>
                  )}

                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 12,
                    marginTop: 14,
                    paddingTop: 14,
                    borderTop: '1px solid var(--border)',
                  }}>
                    <div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        CA du jour
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2, color: 'var(--primary)' }}>
                        {formatFCFA(b.ca_jour)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        Production
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
                        {prodJ} u.
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        Invendus
                      </div>
                      <div style={{
                        fontSize: 18, fontWeight: 700, marginTop: 2,
                        color: invJ > 0 ? 'var(--danger)' : 'var(--success)',
                      }}>
                        {invJ} u.
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        Taux inv.
                      </div>
                      <div style={{
                        fontSize: 18, fontWeight: 700, marginTop: 2,
                        color: tauxInv > 15 ? 'var(--danger)' : tauxInv > 8 ? 'var(--warning)' : 'var(--success)',
                      }}>
                        {tauxInv.toFixed(0)}%
                      </div>
                    </div>
                  </div>

                  <div style={{
                    display: 'flex',
                    gap: 16,
                    marginTop: 12,
                    paddingTop: 12,
                    borderTop: '1px dashed var(--border)',
                    fontSize: 12,
                    color: 'var(--text-muted)',
                  }}>
                    <span><strong style={{ color: 'var(--text)' }}>{formatFCFA(b.ca_semaine)}</strong> / 7j</span>
                    <span><strong style={{ color: 'var(--text)' }}>{formatFCFA(b.ca_mois)}</strong> / mois</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ═══ Détail ═══ */}
          {selected && (
            <div className="card" style={{ marginTop: 8 }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 24,
                flexWrap: 'wrap',
                gap: 12,
              }}>
                <div>
                  <h2 style={{ fontSize: 22, margin: 0 }}>🏪 {selected.nom}</h2>
                  <p style={{ color: 'var(--text-muted)', margin: '4px 0 0', fontSize: 14 }}>
                    Détail du {new Date(date).toLocaleDateString('fr-FR', {
                      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                    })}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={reloadDetail} className="btn-secondary"
                    style={{ padding: '8px 14px', fontSize: 13 }}>
                    🔄 Actualiser
                  </button>
                  <button onClick={() => { setSelected(null); setDetail(null); }} className="btn-secondary"
                    style={{ padding: '8px 14px', fontSize: 13 }}>
                    ✕ Fermer
                  </button>
                </div>
              </div>

              {loadingDetail ? (
                <p style={{ color: 'var(--text-muted)' }}>Chargement...</p>
              ) : !detail ? (
                <p style={{ color: 'var(--text-muted)' }}>Aucune donnée</p>
              ) : (() => {
                // ✅ Extraction sécurisée de TOUS les KPIs
                const k = detail.kpis || {};
                const caJour = num(k.ca_jour);
                const margeBrute = num(k.marge_brute);
                const margeNette = num(k.marge_nette);
                const chargesJour = num(k.charges_jour);
                const panierMoyen = num(k.panier_moyen);
                const nbVentes = num(k.nb_ventes);
                const productionJour = num(k.production_jour);
                const articlesVendus = num(k.articles_vendus);
                const invendusJour = num(k.invendus_jour);
                const tauxInvendus = num(k.taux_invendus);
                const caSemaine = num(k.ca_semaine);
                const caMois = num(k.ca_mois);
                const caTotal = num(k.ca_total);

                return (
                  <>
                    {/* KPIs principaux */}
                    <div className="stats-grid" style={{ marginBottom: 24 }}>
                      <StatCard label="CA du jour" value={formatFCFA(caJour)} />
                      <StatCard
                        label="Marge brute"
                        value={formatFCFA(margeBrute)}
                        color={margeBrute < 0 ? 'danger' : 'success'}
                        hint={`Charges : ${formatFCFA(chargesJour)}`}
                      />
                      <StatCard
                        label="Marge nette"
                        value={formatFCFA(margeNette)}
                        color={margeNette < 0 ? 'danger' : 'success'}
                        hint="Après charges"
                      />
                      <StatCard
                        label="Panier moyen"
                        value={formatFCFA(panierMoyen)}
                        hint={`${nbVentes} transactions`}
                      />
                    </div>

                    {/* Production / Invendus */}
                    <div className="stats-grid" style={{ marginBottom: 24 }}>
                      <StatCard label="Production du jour" value={`${productionJour} u.`} />
                      <StatCard label="Articles vendus" value={`${articlesVendus} u.`} />
                      <StatCard
                        label="Invendus"
                        value={`${invendusJour} u.`}
                        color={invendusJour > 0 ? 'danger' : 'success'}
                      />
                      <StatCard
                        label="Taux d'invendus"
                        value={`${tauxInvendus.toFixed(1)}%`}
                        color={tauxInvendus > 15 ? 'danger' : tauxInvendus > 8 ? 'warning' : 'success'}
                        hint={tauxInvendus > 10 ? '⚠️ Trop élevé' : '✓ Bon'}
                      />
                    </div>

                    {/* CA périodes */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                      gap: 12,
                      marginBottom: 28,
                      padding: 18,
                      background: 'var(--surface-2)',
                      borderRadius: 'var(--r-md)',
                    }}>
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                          CA 7 derniers jours
                        </div>
                        <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>
                          {formatFCFA(caSemaine)}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                          CA du mois
                        </div>
                        <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>
                          {formatFCFA(caMois)}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                          CA total
                        </div>
                        <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>
                          {formatFCFA(caTotal)}
                        </div>
                      </div>
                    </div>

                    {/* Bilans déclarés par la boutique */}
                    <h3 style={{ fontSize: 17, marginBottom: 12 }}>
                      📝 Bilan déclaré par la boutique ({date})
                    </h3>
                    {(!detail.bilans || detail.bilans.length === 0) ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 28 }}>
                        La boutique n'a pas encore saisi de bilan pour cette date.
                      </p>
                    ) : (
                      <div className="table-wrap" style={{ marginBottom: 28 }}>
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Produit</th>
                              <th>Produit</th>
                              <th>Vendu</th>
                              <th>Invendu</th>
                              <th>CA du jour</th>
                              <th>Taux inv.</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.bilans.map((b: any) => {
                              const prod = num(b.quantite_produite);
                              const vend = num(b.quantite_vendue);
                              const inv = num(b.quantite_invendue);
                              const taux = prod > 0 ? (inv / prod) * 100 : 0;
                              return (
                                <tr key={b.id}>
                                  <td data-label="Produit"><strong>{b.produit_nom}</strong></td>
                                  <td data-label="Produit">{prod} u.</td>
                                  <td data-label="Vendu" style={{ color: 'var(--success)', fontWeight: 600 }}>
                                    {vend} u.
                                  </td>
                                  <td data-label="Invendu">
                                    {inv > 0 ? (
                                      <span className="badge badge-danger">{inv} u.</span>
                                    ) : (
                                      <span className="badge badge-success">0</span>
                                    )}
                                  </td>
                                  <td data-label="CA">{formatFCFA(b.ca_jour)}</td>
                                  <td data-label="Taux" style={{
                                    color: taux > 15 ? 'var(--danger)' : taux > 8 ? 'var(--warning)' : 'var(--success)',
                                    fontWeight: 600,
                                  }}>
                                    {taux.toFixed(1)}%
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Tableau par produit */}
                    <h3 style={{ fontSize: 17, marginBottom: 12 }}>
                      📖 Détail par produit ({date})
                    </h3>
                    {(!detail.produits || detail.produits.length === 0) ? (
                      <EmptyState icon="🥖" title="Aucun produit" description="Cette boutique n'a pas encore de produit." />
                    ) : (
                      <div className="table-wrap" style={{ marginBottom: 28 }}>
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Produit</th>
                              <th>Recette</th>
                              <th>Prix vente</th>
                              <th>Coût mat.</th>
                              <th>Marge/u.</th>
                              <th>Production</th>
                              <th>Vendus</th>
                              <th>Invendus</th>
                              <th>CA jour</th>
                              <th>Marge jour</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.produits.map((p: any) => {
                              const marge = num(p.marge_unitaire);
                              const prod = num(p.production_jour);
                              const vend = num(p.ventes_jour);
                              const inv = num(p.invendus_jour);
                              const margeJour = num(p.marge_jour);
                              return (
                                <tr key={p.id}>
                                  <td data-label="Produit"><strong>{p.nom}</strong></td>
                                  <td data-label="Recette">{p.recette_nom}</td>
                                  <td data-label="Prix">{formatFCFA(p.prix_vente)}</td>
                                  <td data-label="Coût mat.">{formatFCFA(p.cout_matiere)}</td>
                                  <td data-label="Marge/u." style={{
                                    color: marge < 0 ? 'var(--danger)' : 'var(--success)',
                                    fontWeight: 600,
                                  }}>
                                    {formatFCFA(marge)}
                                  </td>
                                  <td data-label="Production">{prod} u.</td>
                                  <td data-label="Vendus">{vend} u.</td>
                                  <td data-label="Invendus">
                                    {inv > 0 ? (
                                      <span className="badge badge-danger">{inv} u.</span>
                                    ) : (
                                      <span className="badge badge-success">0</span>
                                    )}
                                  </td>
                                  <td data-label="CA jour" style={{ fontWeight: 600 }}>
                                    {formatFCFA(p.ca_jour)}
                                  </td>
                                  <td data-label="Marge jour" style={{
                                    color: margeJour < 0 ? 'var(--danger)' : 'var(--text)',
                                    fontWeight: 700,
                                  }}>
                                    {formatFCFA(margeJour)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Charges */}
                    <h3 style={{ fontSize: 17, marginBottom: 12 }}>
                      💸 Charges ({formatFCFA(chargesJour)} / jour)
                    </h3>
                    {(!detail.charges || detail.charges.length === 0) ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Aucune charge configurée</p>
                    ) : (
                      <div className="table-wrap" style={{ marginBottom: 28 }}>
                        <table className="data-table">
                          <thead>
                            <tr><th>Charge</th><th>Montant/jour</th></tr>
                          </thead>
                          <tbody>
                            {detail.charges.map((c: any) => (
                              <tr key={c.id}>
                                <td data-label="Charge">{c.libelle}</td>
                                <td data-label="Montant">{formatFCFA(c.montant_jour)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Historique 30 jours */}
                    <h3 style={{ fontSize: 17, marginBottom: 12 }}>
                      📈 Historique (30 derniers jours)
                    </h3>
                    {(!detail.historique || detail.historique.length === 0) ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Aucun historique</p>
                    ) : (
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Production</th>
                              <th>Ventes</th>
                              <th>Invendus</th>
                              <th>Taux inv.</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.historique.map((h: any, i: number) => {
                              const prodH = num(h.production);
                              const invH = num(h.invendus);
                              const taux = prodH > 0 ? (invH / prodH) * 100 : 0;
                              return (
                                <tr key={i}>
                                  <td data-label="Date">
                                    {new Date(h.date).toLocaleDateString('fr-FR', {
                                      weekday: 'short', day: '2-digit', month: 'short',
                                    })}
                                  </td>
                                  <td data-label="Production">{prodH} u.</td>
                                  <td data-label="Ventes">{num(h.ventes)} u.</td>
                                  <td data-label="Invendus">
                                    {invH > 0 ? (
                                      <span className="badge badge-danger">{invH}</span>
                                    ) : (
                                      <span className="badge badge-success">0</span>
                                    )}
                                  </td>
                                  <td data-label="Taux" style={{
                                    color: taux > 15 ? 'var(--danger)' : taux > 8 ? 'var(--warning)' : 'var(--success)',
                                    fontWeight: 600,
                                  }}>
                                    {taux.toFixed(1)}%
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </>
      )}
    </div>
  );
}