import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { date } = req.query;
  let sql = `SELECT v.*, r.nom AS recette FROM ventes v
             JOIN recettes r ON r.id = v.recette_id
             WHERE v.tenant_id = ?`;
  const params: any[] = [tenantId];
  if (date) { sql += ' AND v.date_vente = ?'; params.push(date); }
  sql += ' ORDER BY v.date_vente DESC';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

router.post('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { recette_id, quantite, date_vente } = req.body;

  const [r]: any = await pool.query(
    'SELECT prix_vente FROM recettes WHERE id=? AND tenant_id=?',
    [recette_id, tenantId]
  );
  if (r.length === 0) return res.status(400).json({ message: 'Recette invalide' });

  const prixTotal = Number(r[0].prix_vente) * Number(quantite);
  await pool.query(
    'INSERT INTO ventes (tenant_id, recette_id, quantite, prix_total, date_vente) VALUES (?, ?, ?, ?, ?)',
    [tenantId, recette_id, quantite, prixTotal, date_vente ?? new Date()]
  );
  res.status(201).json({ message: 'Vente enregistrée', prix_total: prixTotal });
});

export default router;