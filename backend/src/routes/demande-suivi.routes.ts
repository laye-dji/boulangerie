import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate, authorize } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

// ═══════════════════════════════════════════════════════════
// CÔTÉ USER — Créer une demande (activer ou désactiver)
// ═══════════════════════════════════════════════════════════
router.post('/', authorize('admin'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  const userId = req.user!.userId;
  const { action, motif } = req.body;

  if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });
  if (!['activer', 'desactiver'].includes(action)) {
    return res.status(400).json({ message: 'Action invalide' });
  }

  // Vérifier le statut actuel du suivi
  const [t]: any = await pool.query(
    'SELECT suivi FROM tenants WHERE id = ?',
    [tenantId]
  );
  if (t.length === 0) return res.status(404).json({ message: 'Tenant introuvable' });

  const suiviActuel = !!t[0].suivi;

  if (action === 'activer' && suiviActuel) {
    return res.status(400).json({ message: 'Le suivi est déjà activé' });
  }
  if (action === 'desactiver' && !suiviActuel) {
    return res.status(400).json({ message: 'Le suivi est déjà désactivé' });
  }

  // Vérifier qu'il n'y a pas déjà une demande en attente
  const [existing]: any = await pool.query(
    `SELECT id FROM demandes_suivi
     WHERE tenant_id = ? AND statut = 'en_attente'`,
    [tenantId]
  );
  if (existing.length > 0) {
    return res.status(409).json({
      message: 'Une demande est déjà en attente de traitement',
    });
  }

  await pool.query(
    `INSERT INTO demandes_suivi (tenant_id, user_id, action, motif)
     VALUES (?, ?, ?, ?)`,
    [tenantId, userId, action, motif?.trim() || null]
  );

  res.status(201).json({ message: 'Demande envoyée à l\'administrateur' });
});

// Historique de mes demandes
router.get('/mes-demandes', async (req, res) => {
  const tenantId = (req as any).tenantId;
  if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });

  const [rows] = await pool.query(
    `SELECT d.*, u.nom AS traite_par_nom
     FROM demandes_suivi d
     LEFT JOIN users u ON u.id = d.traite_par
     WHERE d.tenant_id = ?
     ORDER BY d.created_at DESC
     LIMIT 20`,
    [tenantId]
  );
  res.json(rows);
});

// Statut actuel du suivi pour ma boutique
router.get('/statut', async (req, res) => {
  const tenantId = (req as any).tenantId;
  if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });

  const [t]: any = await pool.query(
    'SELECT suivi FROM tenants WHERE id = ?',
    [tenantId]
  );
  if (t.length === 0) return res.status(404).json({ message: 'Introuvable' });

  const [pending]: any = await pool.query(
    `SELECT * FROM demandes_suivi
     WHERE tenant_id = ? AND statut = 'en_attente'
     ORDER BY created_at DESC LIMIT 1`,
    [tenantId]
  );

  res.json({
    suivi: !!t[0].suivi,
    demande_en_attente: pending.length > 0 ? pending[0] : null,
  });
});

// ═══════════════════════════════════════════════════════════
// CÔTÉ ADMIN — Voir et traiter les demandes
// ═══════════════════════════════════════════════════════════
router.get('/admin/toutes', authorize('super_admin'), async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT d.*, t.nom AS tenant_nom, t.suivi AS tenant_suivi,
            u.nom AS demandeur_nom, u.email AS demandeur_email
     FROM demandes_suivi d
     JOIN tenants t ON t.id = d.tenant_id
     JOIN users u ON u.id = d.user_id
     ORDER BY
       CASE d.statut WHEN 'en_attente' THEN 0 ELSE 1 END,
       d.created_at DESC
     LIMIT 100`
  );
  res.json(rows);
});

router.post('/admin/:id/traiter', authorize('super_admin'), async (req, res) => {
  const { id } = req.params;
  const { decision } = req.body; // 'approuvee' ou 'refusee'
  const adminId = req.user!.userId;

  if (!['approuvee', 'refusee'].includes(decision)) {
    return res.status(400).json({ message: 'Décision invalide' });
  }

  const [rows]: any = await pool.query(
    'SELECT * FROM demandes_suivi WHERE id = ? AND statut = ?',
    [id, 'en_attente']
  );
  if (rows.length === 0) {
    return res.status(404).json({ message: 'Demande introuvable ou déjà traitée' });
  }

  const demande = rows[0];

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      `UPDATE demandes_suivi
       SET statut = ?, traite_par = ?, traite_le = NOW()
       WHERE id = ?`,
      [decision, adminId, id]
    );

    if (decision === 'approuvee') {
      const newSuivi = demande.action === 'activer';
      await conn.query(
        'UPDATE tenants SET suivi = ? WHERE id = ?',
        [newSuivi, demande.tenant_id]
      );
      await conn.query(
        `INSERT INTO consentement_log (tenant_id, action, source, user_id)
         VALUES (?, ?, 'demande_user', ?)`,
        [
          demande.tenant_id,
          newSuivi ? 'active' : 'desactive',
          demande.user_id,
        ]
      );
    }

    await conn.commit();
    res.json({
      message: decision === 'approuvee' ? 'Demande approuvée' : 'Demande refusée',
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

// Admin : activer / désactiver directement une boutique
router.post('/admin/tenant/:id', authorize('super_admin'), async (req, res) => {
  const tenantId = req.params.id;
  const { suivi } = req.body;
  const adminId = req.user!.userId;

  if (typeof suivi !== 'boolean') {
    return res.status(400).json({ message: 'suivi (booléen) requis' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      'UPDATE tenants SET suivi = ? WHERE id = ?',
      [suivi, tenantId]
    );

    await conn.query(
      `INSERT INTO consentement_log (tenant_id, action, source, user_id)
       VALUES (?, ?, 'admin', ?)`,
      [tenantId, suivi ? 'active' : 'desactive', adminId]
    );

    await conn.commit();
    res.json({ message: `Suivi ${suivi ? 'activé' : 'désactivé'}` });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

export default router;