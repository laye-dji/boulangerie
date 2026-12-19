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

// ═══════════════════════════════════════════════════════════
// Update position (accessible à l'admin de la boutique)
// ═══════════════════════════════════════════════════════════
// router.put('/me/position', async (req, res) => {
//   const tenantId = (req as any).tenantId;
//   if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });

//   const { latitude, longitude, adresse } = req.body;

//   if (latitude === null || longitude === null) {
//     // Permet de supprimer la position
//     await pool.query(
//       `UPDATE tenants SET latitude = NULL, longitude = NULL
//        ${adresse !== undefined ? ', adresse = ?' : ''}
//        WHERE id = ?`,
//       adresse !== undefined ? [adresse, tenantId] : [tenantId]
//     );
//     return res.json({ message: 'Position supprimée' });
//   }

//   if (typeof latitude !== 'number' || typeof longitude !== 'number') {
//     return res.status(400).json({ message: 'latitude et longitude requis' });
//   }
//   if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
//     return res.status(400).json({ message: 'Coordonnées invalides' });
//   }

//   await pool.query(
//     `UPDATE tenants
//      SET latitude = ?, longitude = ?, adresse = COALESCE(?, adresse)
//      WHERE id = ?`,
//     [latitude, longitude, adresse ?? null, tenantId]
//   );

//   res.json({ message: 'Position mise à jour' });
// });

// // GET ma position actuelle
// router.get('/me/position', async (req, res) => {
//   const tenantId = (req as any).tenantId;
//   if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });

//   const [rows]: any = await pool.query(
//     'SELECT id, nom, adresse, latitude, longitude FROM tenants WHERE id = ?',
//     [tenantId]
//   );
//   if (rows.length === 0) return res.status(404).json({ message: 'Introuvable' });
//   res.json(rows[0]);
// });
export default router;