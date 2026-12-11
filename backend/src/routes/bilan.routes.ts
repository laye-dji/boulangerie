import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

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
  try {
    await conn.beginTransaction();

    for (const item of items) {
      if (!item.produit_id) continue;

      const [p]: any = await conn.query(
        'SELECT prix_vente FROM produits WHERE id=? AND tenant_id=?',
        [item.produit_id, tenantId]
      );
      if (p.length === 0) continue;

      const prix = Number(p[0].prix_vente) || 0;
      const vendue = Math.max(0, Math.round(item.quantite_vendue || 0));
      const ca = item.ca_jour !== undefined ? Number(item.ca_jour) : vendue * prix;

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
          tenantId,
          item.produit_id,
          date_bilan,
          Math.max(0, Math.round(item.quantite_produite || 0)),
          vendue,
          Math.max(0, Math.round(item.quantite_invendue || 0)),
          ca,
        ]
      );
    }

    await conn.commit();
    res.json({ message: 'Bilans enregistrés' });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

export default router;