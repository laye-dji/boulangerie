import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

// Liste des stocks (filtré par tenant)
router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const [rows] = await pool.query(
    'SELECT * FROM stocks WHERE tenant_id = ? ORDER BY nom_produit',
    [tenantId]
  );
  res.json(rows);
});

// Créer un stock
router.post('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { nom_produit, unite, quantite, seuil_alerte, prix_unitaire } = req.body;
  await pool.query(
    `INSERT INTO stocks (tenant_id, nom_produit, unite, quantite, seuil_alerte, prix_unitaire)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [tenantId, nom_produit, unite, quantite, seuil_alerte, prix_unitaire]
  );
  res.status(201).json({ message: 'Stock créé' });
});

// Mise à jour
router.put('/:id', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { quantite, seuil_alerte, prix_unitaire } = req.body;
  const [r]: any = await pool.query(
    'UPDATE stocks SET quantite=?, seuil_alerte=?, prix_unitaire=? WHERE id=? AND tenant_id=?',
    [quantite, seuil_alerte, prix_unitaire, req.params.id, tenantId]
  );
  if (r.affectedRows === 0) return res.status(404).json({ message: 'Non trouvé' });
  res.json({ message: 'Mis à jour' });
});

// Suppression
router.delete('/:id', async (req, res) => {
  const tenantId = (req as any).tenantId;
  await pool.query('DELETE FROM stocks WHERE id=? AND tenant_id=?', [req.params.id, tenantId]);
  res.json({ message: 'Supprimé' });
});

export default router;