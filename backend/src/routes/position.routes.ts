import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

// ═══════════════════════════════════════════════════════════
// GET ma position (admin de boutique)
// ═══════════════════════════════════════════════════════════
router.get('/me', async (req, res) => {
  const tenantId = (req as any).tenantId;
  if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });

 const [rows]: any = await pool.query(
  'SELECT id, nom, adresse, latitude, longitude, logo_url FROM tenants WHERE id = ?',
  [tenantId]
);

  if (rows.length === 0) return res.status(404).json({ message: 'Introuvable' });
  res.json(rows[0]);
});


// ═══════════════════════════════════════════════════════════
// PUT ma position
// ═══════════════════════════════════════════════════════════
router.put('/me', async (req, res) => {
  const tenantId = (req as any).tenantId;
  if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });

  const { latitude, longitude, adresse } = req.body;

  // Cas "supprimer la position"
  if (latitude === null && longitude === null) {
    await pool.query(
      `UPDATE tenants SET latitude = NULL, longitude = NULL
       ${adresse !== undefined ? ', adresse = ?' : ''}
       WHERE id = ?`,
      adresse !== undefined ? [adresse, tenantId] : [tenantId]
    );
    return res.json({ message: 'Position supprimée' });
  }

  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    return res.status(400).json({ message: 'latitude et longitude requis' });
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return res.status(400).json({ message: 'Coordonnées invalides' });
  }

  await pool.query(
    `UPDATE tenants
     SET latitude = ?, longitude = ?, adresse = COALESCE(?, adresse)
     WHERE id = ?`,
    [latitude, longitude, adresse ?? null, tenantId]
  );

  res.json({ message: 'Position mise à jour' });
});

export default router;