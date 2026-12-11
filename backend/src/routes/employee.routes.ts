import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db';
import { authenticate, authorize } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

// Lister les employés de ma boutique
router.get('/', authorize('admin', 'employe'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });

  const [rows] = await pool.query(
    `SELECT id, email, nom, role, actif, created_at
     FROM users WHERE tenant_id = ? AND role != 'super_admin'
     ORDER BY created_at DESC`,
    [tenantId]
  );
  res.json(rows);
});

// Créer un employé (admin seulement)
router.post('/', authorize('admin'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });

  const { email, password, nom } = req.body;
  if (!email || !password || !nom) {
    return res.status(400).json({ message: 'Email, mot de passe et nom requis' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Mot de passe : minimum 6 caractères' });
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      `INSERT INTO users (tenant_id, email, password_hash, nom, role)
       VALUES (?, ?, ?, ?, 'employe')`,
      [tenantId, email.trim().toLowerCase(), hash, nom.trim()]
    );
    res.status(201).json({ message: 'Employé créé' });
  } catch (err: any) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Cet email existe déjà' });
    }
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Désactiver (admin seulement)
router.delete('/:id', authorize('admin'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  const [r]: any = await pool.query(
    `UPDATE users SET actif = FALSE
     WHERE id = ? AND tenant_id = ? AND role = 'employe'`,
    [req.params.id, tenantId]
  );
  if (r.affectedRows === 0) return res.status(404).json({ message: 'Introuvable' });
  res.json({ message: 'Désactivé' });
});

export default router;