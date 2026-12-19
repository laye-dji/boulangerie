import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';
// import { calculerBesoinsPourProduction, deduireStock } from '../services/stock.service';

import { sendBilanEmail } from '../config/mailer';

const router = Router();
router.use(authenticate, injectTenant);

// GET /api/bilans?date=YYYY-MM-DD
router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);

  const [rows] = await pool.query(
    `SELECT b.*, p.nom AS produit_nom, p.prix_vente
     FROM bilans b
     JOIN produits p ON p.id = b.produit_id
     WHERE b.tenant_id = ? AND b.date_bilan = ?
     ORDER BY p.nom`,
    [tenantId, date]
  );
  res.json(rows);
});

// POST /api/bilans — upsert d'une ligne
router.post('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const {
    produit_id,
    date_bilan,
    quantite_produite,
    quantite_vendue,
    quantite_invendue,
    ca_jour,
  } = req.body;

  if (!produit_id || !date_bilan) {
    return res.status(400).json({ message: 'produit_id et date_bilan requis' });
  }

  // Vérifier que le produit appartient bien au tenant
  const [p]: any = await pool.query(
    'SELECT id, prix_vente FROM produits WHERE id=? AND tenant_id=?',
    [produit_id, tenantId]
  );
  if (p.length === 0) return res.status(400).json({ message: 'Produit invalide' });

  // Si ca_jour non fourni, on le calcule (vendue × prix_vente)
  const prix = Number(p[0].prix_vente) || 0;
  const caFinal = ca_jour !== undefined
    ? Number(ca_jour)
    : Number(quantite_vendue || 0) * prix;

  await pool.query(
    `INSERT INTO bilans
       (tenant_id, produit_id, date_bilan,
        quantite_produite, quantite_vendue, quantite_invendue, ca_jour)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       quantite_produite = VALUES(quantite_produite),
       quantite_vendue   = VALUES(quantite_vendue),
       quantite_invendue = VALUES(quantite_invendue),
       ca_jour           = VALUES(ca_jour)`,
    [
      tenantId,
      produit_id,
      date_bilan,
      Math.max(0, Math.round(quantite_produite || 0)),
      Math.max(0, Math.round(quantite_vendue || 0)),
      Math.max(0, Math.round(quantite_invendue || 0)),
      caFinal,
    ]
  );

  res.json({ message: 'Bilan enregistré' });
});

// POST /api/bilans/bulk — enregistrer plusieurs lignes en une fois
router.post('/bulk', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { date_bilan, items } = req.body;

  if (!date_bilan || !Array.isArray(items)) {
    return res.status(400).json({ message: 'date_bilan et items requis' });
  }

  const conn = await pool.getConnection();
  const alertesGlobales: any[] = [];
  const deductionsGlobales: any[] = [];

  try {
    await conn.beginTransaction();

    for (const item of items) {
      if (!item.produit_id) continue;

      const [p]: any = await conn.query(
        'SELECT id, prix_vente, recette_id FROM produits WHERE id=? AND tenant_id=?',
        [item.produit_id, tenantId]
      );
      if (p.length === 0) continue;

      const produit = p[0];
      const prix = Number(produit.prix_vente) || 0;
      const vendue = Math.max(0, Math.round(item.quantite_vendue || 0));
      const produite = Math.max(0, Math.round(item.quantite_produite || 0));
      const ca = item.ca_jour !== undefined ? Number(item.ca_jour) : vendue * prix;

      // Vérifier si un bilan existe déjà pour ce produit ce jour
      const [existing]: any = await conn.query(
        `SELECT id, quantite_produite FROM bilans
         WHERE tenant_id=? AND produit_id=? AND date_bilan=?`,
        [tenantId, item.produit_id, date_bilan]
      );

      const ancienneQuantiteProduite = existing.length > 0
        ? Number(existing[0].quantite_produite)
        : 0;

      // Différence = ce qu'on doit déduire du stock
      const deltaProduction = produite - ancienneQuantiteProduite;

      await conn.query(
        `INSERT INTO bilans
           (tenant_id, produit_id, date_bilan,
            quantite_produite, quantite_vendue, quantite_invendue, ca_jour)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           quantite_produite = VALUES(quantite_produite),
           quantite_vendue   = VALUES(quantite_vendue),
           quantite_invendue = VALUES(quantite_invendue),
           ca_jour           = VALUES(ca_jour)`,
        [
          tenantId, item.produit_id, date_bilan,
          produite, vendue,
          Math.max(0, Math.round(item.quantite_invendue || 0)),
          ca,
        ]
      );

      // ✅ Déduction stock uniquement si delta positif (nouvelle production)
    //   if (deltaProduction > 0 && produit.recette_id) {
    //     const besoins = await calculerBesoinsPourProduction(
    //       tenantId, produit.recette_id, deltaProduction
    //     );
    //     const { deductions, alertes } = await deduireStock(
    //       tenantId, besoins, item.produit_id,
    //       `Production ${date_bilan}`
    //     );
    //     deductionsGlobales.push(...deductions);
    //     alertesGlobales.push(...alertes);
    //   }
    // }
    }

    await conn.commit();

    res.json({
      message: 'Bilans enregistrés',
      deductions: deductionsGlobales,
      alertes_stock: alertesGlobales,
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

// // POST /api/bilans/preview-stock — voir ce qui sera déduit AVANT d'enregistrer
// router.post('/preview-stock', async (req, res) => {
//   const tenantId = (req as any).tenantId;
//   const { items } = req.body;

//   if (!Array.isArray(items)) {
//     return res.status(400).json({ message: 'items requis' });
//   }

//   const besoinsMap = new Map<number, number>();

//   for (const item of items) {
//     if (!item.produit_id || !item.quantite_produite) continue;
//     const [p]: any = await pool.query(
//       'SELECT recette_id FROM produits WHERE id=? AND tenant_id=?',
//       [item.produit_id, tenantId]
//     );
//     if (p.length === 0 || !p[0].recette_id) continue;

//     const besoins = await calculerBesoinsPourProduction(
//       tenantId, p[0].recette_id, item.quantite_produite
//     );
//     for (const b of besoins) {
//       besoinsMap.set(b.stock_id, (besoinsMap.get(b.stock_id) || 0) + b.quantite_g);
//     }
//   }

//   // Récupérer les infos stock actuelles
//   const [stocks]: any = await pool.query(
//     'SELECT id, nom_produit, unite, poids_unite_g, quantite, seuil_alerte FROM stocks WHERE tenant_id=?',
//     [tenantId]
//   );

//   const detail = Array.from(besoinsMap.entries()).map(([stockId, grammes]) => {
//     const stock = stocks.find((s: any) => s.id === stockId);
//     if (!stock) return null;
//     const poids = Number(stock.poids_unite_g) || 1;
//     const quantiteNecessaire = grammes / poids;
//     const stockActuel = Number(stock.quantite);
//     const stockApres = stockActuel - quantiteNecessaire;
//     const alerte = stockApres < Number(stock.seuil_alerte);

//     return {
//       stock_id: stock.id,
//       nom_produit: stock.nom_produit,
//       unite: stock.unite,
//       besoin_g: grammes,
//       besoin_unite: quantiteNecessaire,
//       stock_actuel: stockActuel,
//       stock_apres: stockApres,
//       seuil_alerte: Number(stock.seuil_alerte),
//       insuffisant: stockApres < 0,
//       alerte,
//     };
//   }).filter(Boolean);

//   res.json({
//     detail,
//     insuffisances: detail.filter((d: any) => d.insuffisant),
//     alertes: detail.filter((d: any) => d.alerte && !d.insuffisant),
//   });
// });

// GET /api/bilans/rendements?days=30
router.get('/rendements', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const days = Math.min(90, Math.max(7, parseInt(req.query.days as string) || 30));

  // 1. Agrégats par jour
  const [parJour]: any = await pool.query(
    `SELECT
       date_bilan AS date,
       SUM(quantite_produite) AS production,
       SUM(quantite_vendue) AS ventes,
       SUM(quantite_invendue) AS invendus,
       SUM(ca_jour) AS ca
     FROM bilans
     WHERE tenant_id = ? AND date_bilan >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
     GROUP BY date_bilan
     ORDER BY date_bilan ASC`,
    [tenantId, days]
  );

  // 2. Agrégats par produit (sur la période)
  const [parProduit]: any = await pool.query(
    `SELECT
       p.id, p.nom, p.prix_vente,
       SUM(b.quantite_produite) AS production,
       SUM(b.quantite_vendue) AS ventes,
       SUM(b.quantite_invendue) AS invendus,
       SUM(b.ca_jour) AS ca
     FROM bilans b
     JOIN produits p ON p.id = b.produit_id
     WHERE b.tenant_id = ? AND b.date_bilan >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
     GROUP BY p.id
     ORDER BY ca DESC`,
    [tenantId, days]
  );

  // 3. Totaux de la période
  const totalProduction = parJour.reduce((s: number, j: any) => s + Number(j.production), 0);
  const totalVentes = parJour.reduce((s: number, j: any) => s + Number(j.ventes), 0);
  const totalInvendus = parJour.reduce((s: number, j: any) => s + Number(j.invendus), 0);
  const totalCA = parJour.reduce((s: number, j: any) => s + Number(j.ca), 0);

  res.json({
    jours: parJour.map((j: any) => ({
      date: j.date,
      production: Number(j.production) || 0,
      ventes: Number(j.ventes) || 0,
      invendus: Number(j.invendus) || 0,
      ca: Number(j.ca) || 0,
    })),
    produits: parProduit.map((p: any) => ({
      id: p.id,
      nom: p.nom,
      prix_vente: Number(p.prix_vente) || 0,
      production: Number(p.production) || 0,
      ventes: Number(p.ventes) || 0,
      invendus: Number(p.invendus) || 0,
      ca: Number(p.ca) || 0,
      taux_invendus: Number(p.production) > 0
        ? (Number(p.invendus) / Number(p.production)) * 100
        : 0,
    })),
    totaux: {
      production: totalProduction,
      ventes: totalVentes,
      invendus: totalInvendus,
      ca: totalCA,
      taux_invendus: totalProduction > 0 ? (totalInvendus / totalProduction) * 100 : 0,
    },
  });
});

// ═══════════════════════════════════════════════════════════
// POST /api/bilans/envoyer-email
// Envoie le bilan par email (jour / semaine / mois)
// ═══════════════════════════════════════════════════════════
router.post('/envoyer-email', async (req, res) => {
  const tenantId = (req as any).tenantId;
  if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });

  const { mode, date, email } = req.body;
  if (!['jour', 'semaine', 'mois'].includes(mode)) {
    return res.status(400).json({ message: 'Mode invalide (jour/semaine/mois)' });
  }

  // Récupérer l'email de l'utilisateur courant si non fourni
  let targetEmail = email;
  if (!targetEmail) {
    const [u]: any = await pool.query(
      'SELECT email FROM users WHERE id = ?',
      [req.user!.userId]
    );
    targetEmail = u[0]?.email;
  }
  if (!targetEmail) {
    return res.status(400).json({ message: 'Email destinataire requis' });
  }

  // Récupérer les données
  try {
    let data: any;

    if (mode === 'jour') {
      const targetDate = date || new Date().toISOString().slice(0, 10);
      const [bilans]: any = await pool.query(
        `SELECT b.*, p.nom AS produit_nom
         FROM bilans b
         JOIN produits p ON p.id = b.produit_id
         WHERE b.tenant_id = ? AND b.date_bilan = ?
         ORDER BY p.nom`,
        [tenantId, targetDate]
      );

      const totaux = {
        production: bilans.reduce((s: number, b: any) => s + Number(b.quantite_produite), 0),
        ventes: bilans.reduce((s: number, b: any) => s + Number(b.quantite_vendue), 0),
        invendus: bilans.reduce((s: number, b: any) => s + Number(b.quantite_invendue), 0),
        ca: bilans.reduce((s: number, b: any) => s + Number(b.ca_jour), 0),
      };

      data = {
        mode: 'jour',
        date: targetDate,
        lignes: bilans,
        totaux,
        taux_invendus: totaux.production > 0
          ? (totaux.invendus / totaux.production) * 100
          : 0,
      };
    } else {
      const days = mode === 'semaine' ? 7 : 30;
      const [jours]: any = await pool.query(
        `SELECT date_bilan AS date,
                SUM(quantite_produite) AS production,
                SUM(quantite_vendue) AS ventes,
                SUM(quantite_invendue) AS invendus,
                SUM(ca_jour) AS ca
         FROM bilans
         WHERE tenant_id = ? AND date_bilan >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
         GROUP BY date_bilan
         ORDER BY date_bilan ASC`,
        [tenantId, days]
      );

      const [parProduit]: any = await pool.query(
        `SELECT p.nom, p.prix_vente,
                SUM(b.quantite_produite) AS production,
                SUM(b.quantite_vendue) AS ventes,
                SUM(b.quantite_invendue) AS invendus,
                SUM(b.ca_jour) AS ca
         FROM bilans b
         JOIN produits p ON p.id = b.produit_id
         WHERE b.tenant_id = ? AND b.date_bilan >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
         GROUP BY p.id
         ORDER BY ca DESC`,
        [tenantId, days]
      );

      const totaux = {
        production: jours.reduce((s: number, j: any) => s + Number(j.production), 0),
        ventes: jours.reduce((s: number, j: any) => s + Number(j.ventes), 0),
        invendus: jours.reduce((s: number, j: any) => s + Number(j.invendus), 0),
        ca: jours.reduce((s: number, j: any) => s + Number(j.ca), 0),
      };

      data = {
        mode,
        days,
        jours,
        produits: parProduit.map((p: any) => ({
          ...p,
          taux_invendus: Number(p.production) > 0
            ? (Number(p.invendus) / Number(p.production)) * 100
            : 0,
        })),
        totaux,
        taux_invendus: totaux.production > 0
          ? (totaux.invendus / totaux.production) * 100
          : 0,
      };
    }

    // Nom de la boulangerie
    const [t]: any = await pool.query(
      'SELECT nom FROM tenants WHERE id = ?',
      [tenantId]
    );
    const tenantNom = t[0]?.nom || 'Boulangerie';

    await sendBilanEmail(targetEmail, tenantNom, data);

    res.json({ message: `Bilan envoyé à ${targetEmail}` });
  } catch (err) {
    console.error('[BILAN EMAIL]', err);
    res.status(500).json({ message: 'Erreur lors de l\'envoi' });
  }
});

export default router;