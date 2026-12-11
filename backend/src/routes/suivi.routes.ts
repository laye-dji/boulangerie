import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();
router.use(authenticate, authorize('super_admin'));

// ═══════════════════════════════════════════════════════════
// Liste des boutiques suivies avec résumé enrichi
// ═══════════════════════════════════════════════════════════
router.get('/boutiques', async (_req, res) => {
  const [rows]: any = await pool.query(
    `SELECT t.id, t.nom, t.adresse, t.latitude, t.longitude,
       -- CA du jour
       (SELECT COALESCE(SUM(v.prix_total),0) FROM ventes v
        WHERE v.tenant_id = t.id AND v.date_vente = CURDATE()) AS ca_jour,
       -- CA 7 derniers jours
       (SELECT COALESCE(SUM(v.prix_total),0) FROM ventes v
        WHERE v.tenant_id = t.id AND v.date_vente >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) AS ca_semaine,
       -- CA du mois
       (SELECT COALESCE(SUM(v.prix_total),0) FROM ventes v
        WHERE v.tenant_id = t.id AND v.date_vente >= DATE_FORMAT(CURDATE(), '%Y-%m-01')) AS ca_mois,
       -- Productions du jour
       (SELECT COALESCE(SUM(p.quantite),0) FROM productions p
        WHERE p.tenant_id = t.id AND p.date_production = CURDATE()) AS production_jour,
       -- Invendus du jour
       (SELECT COALESCE(SUM(i.quantite),0) FROM invendus i
        WHERE i.tenant_id = t.id AND i.date_invendu = CURDATE()) AS invendus_jour,
       -- Nb de recettes
       (SELECT COUNT(*) FROM recettes r WHERE r.tenant_id = t.id) AS nb_recettes,
       -- Nb de produits
       (SELECT COUNT(*) FROM produits pr WHERE pr.tenant_id = t.id) AS nb_produits
     FROM tenants t
     WHERE t.suivi = TRUE AND t.actif = TRUE
     ORDER BY ca_jour DESC`
  );
   res.json(
    rows.map((b: any) => ({
      ...b,
      ca_jour: Number(b.ca_jour) || 0,
      ca_semaine: Number(b.ca_semaine) || 0,
      ca_mois: Number(b.ca_mois) || 0,
      production_jour: Number(b.production_jour) || 0,
      invendus_jour: Number(b.invendus_jour) || 0,
      nb_recettes: Number(b.nb_recettes) || 0,
      nb_produits: Number(b.nb_produits) || 0,
    }))
  );
});

// ═══════════════════════════════════════════════════════════
// Détail complet d'une boutique suivie
// ═══════════════════════════════════════════════════════════
router.get('/boutiques/:id', async (req, res) => {
  const tenantId = req.params.id;
  const { date } = req.query;
  const targetDate = (date as string) || new Date().toISOString().slice(0, 10);

  // 1. Vérifier que la boutique est bien suivie
  const [tenants]: any = await pool.query(
    'SELECT * FROM tenants WHERE id=? AND suivi=TRUE AND actif=TRUE',
    [tenantId]
  );
  if (tenants.length === 0) {
    return res.status(404).json({ message: 'Boutique non suivie ou introuvable' });
  }

  // 2. KPIs du jour
  const [kpisJour]: any = await pool.query(
    `SELECT
       (SELECT COALESCE(SUM(v.prix_total),0) FROM ventes v
        WHERE v.tenant_id=? AND v.date_vente=?) AS ca_jour,
       (SELECT COALESCE(SUM(v.quantite),0) FROM ventes v
        WHERE v.tenant_id=? AND v.date_vente=?) AS articles_vendus,
       (SELECT COALESCE(SUM(p.quantite),0) FROM productions p
        WHERE p.tenant_id=? AND p.date_production=?) AS production_totale,
       (SELECT COALESCE(SUM(i.quantite),0) FROM invendus i
        WHERE i.tenant_id=? AND i.date_invendu=?) AS invendus_totaux,
       (SELECT COUNT(*) FROM ventes v
        WHERE v.tenant_id=? AND v.date_vente=?) AS nb_ventes`,
    [
      tenantId, targetDate,
      tenantId, targetDate,
      tenantId, targetDate,
      tenantId, targetDate,
      tenantId, targetDate,
    ]
  );

  // 3. CA sur périodes
  const [kpisPeriodes]: any = await pool.query(
    `SELECT
       (SELECT COALESCE(SUM(prix_total),0) FROM ventes
        WHERE tenant_id=? AND date_vente >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)) AS ca_semaine,
       (SELECT COALESCE(SUM(prix_total),0) FROM ventes
        WHERE tenant_id=? AND date_vente >= DATE_FORMAT(CURDATE(), '%Y-%m-01')) AS ca_mois,
       (SELECT COALESCE(SUM(prix_total),0) FROM ventes
        WHERE tenant_id=?) AS ca_total`,
    [tenantId, tenantId, tenantId]
  );

  // 4. Charges du jour (pour calcul marge)
  const [charges]: any = await pool.query(
    'SELECT * FROM charges WHERE tenant_id = ? ORDER BY id',
    [tenantId]
  );
  const chargesJour = charges.reduce(
    (s: number, c: any) => s + Number(c.montant_jour), 0
  );

  // 5. Détail par produit (production, ventes, invendus, marge)
  const [produitsDetail]: any = await pool.query(
    `SELECT
       p.id, p.nom, p.poids_paton_g, p.prix_vente, p.prix_homologue,
       r.nom AS recette_nom,
       -- Coût matière (via recette + ingrédients)
       (SELECT COALESCE(
         (SELECT SUM(ri.quantite * s.prix_unitaire / NULLIF(s.poids_unite_g,0))
          FROM recette_ingredients ri
          JOIN stocks s ON s.id = ri.stock_id
          WHERE ri.recette_id = p.recette_id) * p.poids_paton_g /
         NULLIF((SELECT SUM(ri2.quantite) FROM recette_ingredients ri2
                 WHERE ri2.recette_id = p.recette_id), 0)
       ,0)) AS cout_matiere,
       -- Production du jour
       (SELECT COALESCE(SUM(pr.quantite),0) FROM productions pr
        WHERE pr.produit_id = p.id AND pr.tenant_id = p.tenant_id
        AND pr.date_production = ?) AS production_jour,
       -- Ventes du jour
       (SELECT COALESCE(SUM(v.quantite),0) FROM ventes v
        WHERE v.produit_id = p.id AND v.tenant_id = p.tenant_id
        AND v.date_vente = ?) AS ventes_jour,
       -- CA du jour
       (SELECT COALESCE(SUM(v.prix_total),0) FROM ventes v
        WHERE v.produit_id = p.id AND v.tenant_id = p.tenant_id
        AND v.date_vente = ?) AS ca_jour,
       -- Invendus du jour
       (SELECT COALESCE(SUM(i.quantite),0) FROM invendus i
        WHERE i.produit_id = p.id AND i.tenant_id = p.tenant_id
        AND i.date_invendu = ?) AS invendus_jour
     FROM produits p
     JOIN recettes r ON r.id = p.recette_id
     WHERE p.tenant_id = ?
     ORDER BY p.nom`,
    [targetDate, targetDate, targetDate, targetDate, tenantId]
  );

  // 6. Enrichir avec marge par produit
  const produitsEnrichis = produitsDetail.map((p: any) => {
    const cout = Number(p.cout_matiere) || 0;
    const prix = Number(p.prix_vente) || 0;
    const margeUnitaire = prix - cout;
    const ventesJour = Number(p.ventes_jour) || 0;
    const margeJour = margeUnitaire * ventesJour;

    return {
      ...p,
      cout_matiere: cout,
      marge_unitaire: margeUnitaire,
      marge_jour: margeJour,
    };
  });

  // 7. Historique productions 30 jours
  const [historique]: any = await pool.query(
    `SELECT
       p.date_production AS date,
       COALESCE(SUM(p.quantite),0) AS production,
       COALESCE((SELECT SUM(v.quantite) FROM ventes v
                 WHERE v.tenant_id=p.tenant_id AND v.date_vente=p.date_production), 0) AS ventes,
       COALESCE((SELECT SUM(i.quantite) FROM invendus i
                 WHERE i.tenant_id=p.tenant_id AND i.date_invendu=p.date_production), 0) AS invendus
     FROM productions p
     WHERE p.tenant_id = ? AND p.date_production >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
     GROUP BY p.date_production
     ORDER BY p.date_production DESC`,
    [tenantId]
  );

  // 8. Totaux
  const caJour = Number(kpisJour[0].ca_jour);
  const productionTotale = Number(kpisJour[0].production_totale);
  const invendusTotaux = Number(kpisJour[0].invendus_totaux);
  const margeJour = produitsEnrichis.reduce(
    (s: number, p: any) => s + Number(p.marge_jour), 0
  );
  const margeApresCharges = margeJour - chargesJour;
  const tauxInvendus = productionTotale > 0
    ? (invendusTotaux / productionTotale) * 100
    : 0;
  const panierMoyen = Number(kpisJour[0].nb_ventes) > 0
    ? caJour / Number(kpisJour[0].nb_ventes)
    : 0;

    // 9. Bilans déclarés pour la date
  const [bilans]: any = await pool.query(
    `SELECT b.*, p.nom AS produit_nom, p.prix_vente
     FROM bilans b
     JOIN produits p ON p.id = b.produit_id
     WHERE b.tenant_id = ? AND b.date_bilan = ?
     ORDER BY p.nom`,
    [tenantId, targetDate]
  );

   // ✅ Normalisation défensive : tous les KPIs sont des nombres
  const kpis = {
    ca_jour: Number(kpisJour[0].ca_jour) || 0,
    articles_vendus: Number(kpisJour[0].articles_vendus) || 0,
    production_jour: Number(productionTotale) || 0,
    invendus_jour: Number(invendusTotaux) || 0,
    taux_invendus: Number(tauxInvendus) || 0,
    nb_ventes: Number(kpisJour[0].nb_ventes) || 0,
    panier_moyen: Number(panierMoyen) || 0,
    charges_jour: Number(chargesJour) || 0,
    marge_brute: Number(margeJour) || 0,
    marge_nette: Number(margeApresCharges) || 0,
    ca_semaine: Number(kpisPeriodes[0].ca_semaine) || 0,
    ca_mois: Number(kpisPeriodes[0].ca_mois) || 0,
    ca_total: Number(kpisPeriodes[0].ca_total) || 0,
  };

  res.json({
    tenant: tenants[0],
    date: targetDate,
    kpis,
    produits: produitsEnrichis,
    bilans,
    charges,
    historique: (historique || []).map((h: any) => ({
      date: h.date,
      production: Number(h.production) || 0,
      ventes: Number(h.ventes) || 0,
      invendus: Number(h.invendus) || 0,
    })),
  });
});



export default router;