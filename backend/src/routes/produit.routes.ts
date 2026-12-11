import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const [rows] = await pool.query(
    `SELECT p.*, r.nom AS recette_nom
     FROM produits p
     JOIN recettes r ON r.id = p.recette_id
     WHERE p.tenant_id = ?
     ORDER BY p.nom`,
    [tenantId]
  );
  res.json(rows);
});

router.post('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const {
    recette_id, nom, poids_paton_g, perte_cuisson_pct,
    prix_vente, poids_homologue_g, prix_homologue,
  } = req.body;
  if (!recette_id || !nom) {
    return res.status(400).json({ message: 'recette_id et nom requis' });
  }
  const [result]: any = await pool.query(
    `INSERT INTO produits
       (tenant_id, recette_id, nom, poids_paton_g, perte_cuisson_pct,
        prix_vente, poids_homologue_g, prix_homologue)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      tenantId, recette_id, nom.trim(),
      poids_paton_g ?? 100, perte_cuisson_pct ?? 12,
      prix_vente ?? 0, poids_homologue_g ?? 0, prix_homologue ?? 0,
    ]
  );
  res.status(201).json({ id: result.insertId, message: 'Produit créé' });
});

router.put('/:id', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const {
    recette_id, nom, poids_paton_g, perte_cuisson_pct,
    prix_vente, poids_homologue_g, prix_homologue,
  } = req.body;
  const [r]: any = await pool.query(
    `UPDATE produits SET
       recette_id=?, nom=?, poids_paton_g=?, perte_cuisson_pct=?,
       prix_vente=?, poids_homologue_g=?, prix_homologue=?
     WHERE id=? AND tenant_id=?`,
    [
      recette_id, nom, poids_paton_g, perte_cuisson_pct,
      prix_vente, poids_homologue_g, prix_homologue,
      req.params.id, tenantId,
    ]
  );
  if (r.affectedRows === 0) return res.status(404).json({ message: 'Non trouvé' });
  res.json({ message: 'Mis à jour' });
});

router.delete('/:id', async (req, res) => {
  const tenantId = (req as any).tenantId;
  await pool.query(
    'DELETE FROM produits WHERE id=? AND tenant_id=?',
    [req.params.id, tenantId]
  );
  res.json({ message: 'Supprimé' });
});

export default router;