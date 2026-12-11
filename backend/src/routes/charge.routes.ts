import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const [rows] = await pool.query(
    'SELECT * FROM charges WHERE tenant_id = ? ORDER BY id',
    [tenantId]
  );
  res.json(rows);
});

router.post('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { libelle, montant_jour } = req.body;
  if (!libelle) return res.status(400).json({ message: 'Libellé requis' });
  const [result]: any = await pool.query(
    'INSERT INTO charges (tenant_id, libelle, montant_jour) VALUES (?, ?, ?)',
    [tenantId, libelle.trim(), montant_jour ?? 0]
  );
  res.status(201).json({ id: result.insertId, message: 'Charge créée' });
});

router.put('/:id', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { libelle, montant_jour } = req.body;
  const [r]: any = await pool.query(
    'UPDATE charges SET libelle=?, montant_jour=? WHERE id=? AND tenant_id=?',
    [libelle, montant_jour, req.params.id, tenantId]
  );
  if (r.affectedRows === 0) return res.status(404).json({ message: 'Non trouvé' });
  res.json({ message: 'Mis à jour' });
});

router.delete('/:id', async (req, res) => {
  const tenantId = (req as any).tenantId;
  await pool.query(
    'DELETE FROM charges WHERE id=? AND tenant_id=?',
    [req.params.id, tenantId]
  );
  res.json({ message: 'Supprimé' });
});

export default router;