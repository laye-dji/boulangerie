import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { date } = req.query;
  let sql = `SELECT i.*, p.nom AS produit_nom
             FROM invendus i
             JOIN produits p ON p.id = i.produit_id
             WHERE i.tenant_id = ?`;
  const params: any[] = [tenantId];
  if (date) { sql += ' AND i.date_invendu = ?'; params.push(date); }
  sql += ' ORDER BY i.date_invendu DESC';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

router.post('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { produit_id, quantite, date_invendu } = req.body;

  if (!produit_id || quantite === undefined) {
    return res.status(400).json({ message: 'produit_id et quantite requis' });
  }

  const [p]: any = await pool.query(
    'SELECT id FROM produits WHERE id=? AND tenant_id=?',
    [produit_id, tenantId]
  );
  if (p.length === 0) return res.status(400).json({ message: 'Produit invalide' });

  await pool.query(
    `INSERT INTO invendus (tenant_id, produit_id, quantite, date_invendu)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE quantite = VALUES(quantite)`,
    [tenantId, produit_id, Math.max(0, Math.round(quantite)), date_invendu ?? new Date()]
  );
  res.json({ message: 'Invendus enregistrés' });
});

export default router;