import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

// Liste des productions (avec filtre date optionnel)
router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { date } = req.query;
  let sql = `SELECT p.*, r.nom AS recette, r.unite AS unite
             FROM productions p
             JOIN recettes r ON r.id = p.recette_id
             WHERE p.tenant_id = ?`;
  const params: any[] = [tenantId];
  if (date) { sql += ' AND p.date_production = ?'; params.push(date); }
  sql += ' ORDER BY p.date_production DESC, p.id DESC';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

// Créer une production
router.post('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { recette_id, quantite, date_production } = req.body;

  if (!recette_id || !quantite || quantite <= 0) {
    return res.status(400).json({ message: 'Recette et quantité requises' });
  }

  const [r]: any = await pool.query(
    'SELECT id FROM recettes WHERE id=? AND tenant_id=?',
    [recette_id, tenantId]
  );
  if (r.length === 0) return res.status(400).json({ message: 'Recette invalide' });

  const [result]: any = await pool.query(
    `INSERT INTO productions (tenant_id, recette_id, quantite, date_production)
     VALUES (?, ?, ?, ?)`,
    [tenantId, recette_id, quantite, date_production ?? new Date()]
  );
  res.status(201).json({ id: result.insertId, message: 'Production enregistrée' });
});

// Supprimer
router.delete('/:id', async (req, res) => {
  const tenantId = (req as any).tenantId;
  await pool.query(
    'DELETE FROM productions WHERE id=? AND tenant_id=?',
    [req.params.id, tenantId]
  );
  res.json({ message: 'Supprimée' });
});

export default router;