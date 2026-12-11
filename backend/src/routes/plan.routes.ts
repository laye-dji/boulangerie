import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

// GET /api/plan?date=YYYY-MM-DD
router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);
  const [rows] = await pool.query(
    `SELECT pp.*, p.nom AS produit_nom, p.prix_vente
     FROM plan_production pp
     JOIN produits p ON p.id = pp.produit_id
     WHERE pp.tenant_id = ? AND pp.date_production = ?`,
    [tenantId, date]
  );
  res.json(rows);
});

// POST upsert des quantités du jour
router.post('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { date_production, items } = req.body;
  if (!date_production || !Array.isArray(items)) {
    return res.status(400).json({ message: 'date_production et items requis' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const item of items) {
      if (!item.produit_id) continue;
      await conn.query(
        `INSERT INTO plan_production (tenant_id, produit_id, quantite, date_production)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE quantite = VALUES(quantite)`,
        [tenantId, item.produit_id, Math.max(0, Math.round(item.quantite || 0)), date_production]
      );
    }
    await conn.commit();
    res.json({ message: 'Plan enregistré' });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

export default router;