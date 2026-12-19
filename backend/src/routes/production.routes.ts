import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate, authorize } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

import { calculerBesoinsPourProduction, deduireStock } from '../services/stock.service';

// import {
//   calculerBesoinsPourProduction,
//   deduireStock,
// } from '../services/stock.service';

const router = Router();
router.use(authenticate, injectTenant);

// ═══════════════════════════════════════════════════════════
// GET /api/productions?date=YYYY-MM-DD
// Historique des productions validées
// ═══════════════════════════════════════════════════════════
router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { date } = req.query;

  let sql = `SELECT p.*, pr.nom AS produit_nom, r.nom AS recette_nom
             FROM productions p
             LEFT JOIN produits pr ON pr.id = p.produit_id
             LEFT JOIN recettes r ON r.id = p.recette_id
             WHERE p.tenant_id = ?`;
  const params: any[] = [tenantId];
  if (date) {
    sql += ' AND p.date_production = ?';
    params.push(date);
  }
  sql += ' ORDER BY p.date_production DESC, p.id DESC LIMIT 200';

  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

router.post('/valider', authorize('admin', 'super_admin'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { items, date_production } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Aucun produit à valider' });
  }
  if (!date_production) {
    return res.status(400).json({ message: 'date_production requis' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const item of items) {
      if (!item.produit_id || !item.quantite || item.quantite <= 0) continue;

      const [produits]: any = await conn.query(
        'SELECT id, nom, recette_id FROM produits WHERE id=? AND tenant_id=?',
        [item.produit_id, tenantId]
      );
      if (produits.length === 0) continue;

      const produit = produits[0];

      const [existing]: any = await conn.query(
        `SELECT id FROM productions
         WHERE tenant_id=? AND produit_id=? AND date_production=?`,
        [tenantId, produit.id, date_production]
      );

      if (existing.length > 0) {
        await conn.query(
          'UPDATE productions SET quantite=? WHERE id=?',
          [Number(item.quantite), existing[0].id]
        );
      } else {
        await conn.query(
          `INSERT INTO productions (tenant_id, recette_id, produit_id, quantite, date_production)
           VALUES (?, ?, ?, ?, ?)`,
          [tenantId, produit.recette_id, produit.id, Number(item.quantite), date_production]
        );
      }
    }

    await conn.commit();

    res.json({
      message: 'Production enregistrée',
      deductions: [],
      alertes_stock: [],
      deja_valides: [],
    });
  } catch (err) {
    await conn.rollback();
    console.error('[PRODUCTION VALIDER]', err);
    throw err;
  } finally {
    conn.release();
  }
});


// POST /api/bilans/preview-stock — voir ce qui sera déduit AVANT d'enregistrer
router.post('/preview-stock', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { items } = req.body;

  if (!Array.isArray(items)) {
    return res.status(400).json({ message: 'items requis' });
  }

  const besoinsMap = new Map<number, number>();

  for (const item of items) {
    if (!item.produit_id || !item.quantite_produite) continue;
    const [p]: any = await pool.query(
      'SELECT recette_id FROM produits WHERE id=? AND tenant_id=?',
      [item.produit_id, tenantId]
    );
    if (p.length === 0 || !p[0].recette_id) continue;

    const besoins = await calculerBesoinsPourProduction(
      tenantId, p[0].recette_id, item.quantite_produite
    );
    for (const b of besoins) {
      besoinsMap.set(b.stock_id, (besoinsMap.get(b.stock_id) || 0) + b.quantite_g);
    }
  }

  // Récupérer les infos stock actuelles
  const [stocks]: any = await pool.query(
    'SELECT id, nom_produit, unite, poids_unite_g, quantite, seuil_alerte FROM stocks WHERE tenant_id=?',
    [tenantId]
  );

  const detail = Array.from(besoinsMap.entries()).map(([stockId, grammes]) => {
    const stock = stocks.find((s: any) => s.id === stockId);
    if (!stock) return null;
    const poids = Number(stock.poids_unite_g) || 1;
    const quantiteNecessaire = grammes / poids;
    const stockActuel = Number(stock.quantite);
    const stockApres = stockActuel - quantiteNecessaire;
    const alerte = stockApres < Number(stock.seuil_alerte);

    return {
      stock_id: stock.id,
      nom_produit: stock.nom_produit,
      unite: stock.unite,
      besoin_g: grammes,
      besoin_unite: quantiteNecessaire,
      stock_actuel: stockActuel,
      stock_apres: stockApres,
      seuil_alerte: Number(stock.seuil_alerte),
      insuffisant: stockApres < 0,
      alerte,
    };
  }).filter(Boolean);

  res.json({
    detail,
    insuffisances: detail.filter((d: any) => d.insuffisant),
    alertes: detail.filter((d: any) => d.alerte && !d.insuffisant),
  });
});


export default router;