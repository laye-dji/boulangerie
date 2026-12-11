import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// Toutes les routes : super_admin uniquement
router.use(authenticate, authorize('super_admin'));

// Liste des boutiques avec stats
router.get('/', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT t.*,
       (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id) AS nb_users,
       (SELECT COUNT(*) FROM stocks s WHERE s.tenant_id = t.id) AS nb_stocks
     FROM tenants t ORDER BY t.nom`
  );
  res.json(rows);
});

// Créer une boutique
router.post('/', async (req, res) => {
  const { nom, adresse } = req.body;
  if (!nom) return res.status(400).json({ message: 'Nom requis' });
  const [result]: any = await pool.query(
    'INSERT INTO tenants (nom, adresse) VALUES (?, ?)',
    [nom, adresse ?? null]
  );
  res.status(201).json({ id: result.insertId, message: 'Boutique créée' });
});

// Mettre à jour
router.put('/:id', async (req, res) => {
  const { nom, adresse, actif, suivi, latitude, longitude } = req.body;
  const [r]: any = await pool.query(
    `UPDATE tenants
     SET nom=?, adresse=?, actif=?, suivi=?, latitude=?, longitude=?
     WHERE id=?`,
    [
      nom, adresse, actif ?? true, suivi ?? false,
      latitude ?? null, longitude ?? null,
      req.params.id,
    ]
  );
  if (r.affectedRows === 0) return res.status(404).json({ message: 'Non trouvée' });
  res.json({ message: 'Mise à jour OK' });
});

// Désactiver (soft delete)
router.delete('/:id', async (req, res) => {
  const [r]: any = await pool.query(
    'UPDATE tenants SET actif = FALSE WHERE id = ?',
    [req.params.id]
  );
  if (r.affectedRows === 0) return res.status(404).json({ message: 'Non trouvée' });
  res.json({ message: 'Boutique désactivée' });
});

export default router;