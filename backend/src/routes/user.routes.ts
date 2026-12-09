import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();
router.use(authenticate, authorize('super_admin'));

// Liste de tous les utilisateurs
router.get('/', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id, u.email, u.nom, u.role, u.tenant_id, u.actif, u.created_at,
            t.nom AS tenant_nom
     FROM users u
     LEFT JOIN tenants t ON t.id = u.tenant_id
     ORDER BY u.created_at DESC`
  );
  res.json(rows);
});

// Créer un utilisateur
router.post('/', async (req, res) => {
  const { email, password, nom, role, tenant_id } = req.body;

  if (!email || !password || !nom || !role) {
    return res.status(400).json({ message: 'Email, password, nom et role requis' });
  }
  if (role !== 'super_admin' && !tenant_id) {
    return res.status(400).json({ message: 'tenant_id requis pour admin/employe' });
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    const [result]: any = await pool.query(
      `INSERT INTO users (tenant_id, email, password_hash, nom, role)
       VALUES (?, ?, ?, ?, ?)`,
      [role === 'super_admin' ? null : tenant_id, email, hash, nom, role]
    );
    res.status(201).json({ id: result.insertId, message: 'Utilisateur créé' });
  } catch (err: any) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Cet email existe déjà' });
    }
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Mettre à jour (nom, role, tenant, actif — pas le password ici)
router.put('/:id', async (req, res) => {
  const { nom, role, tenant_id, actif } = req.body;
  const [r]: any = await pool.query(
    `UPDATE users SET nom=?, role=?, tenant_id=?, actif=? WHERE id=?`,
    [nom, role, role === 'super_admin' ? null : tenant_id, actif ?? true, req.params.id]
  );
  if (r.affectedRows === 0) return res.status(404).json({ message: 'Non trouvé' });
  res.json({ message: 'Mise à jour OK' });
});

// Réinitialiser le mot de passe
router.put('/:id/password', async (req, res) => {
  const { password } = req.body;
  if (!password || password.length < 6) {
    return res.status(400).json({ message: 'Mot de passe min 6 caractères' });
  }
  const hash = await bcrypt.hash(password, 10);
  const [r]: any = await pool.query(
    'UPDATE users SET password_hash=? WHERE id=?',
    [hash, req.params.id]
  );
  if (r.affectedRows === 0) return res.status(404).json({ message: 'Non trouvé' });
  res.json({ message: 'Mot de passe réinitialisé' });
});

// Désactiver (soft delete)
router.delete('/:id', async (req, res) => {
  const [r]: any = await pool.query(
    'UPDATE users SET actif = FALSE WHERE id = ?',
    [req.params.id]
  );
  if (r.affectedRows === 0) return res.status(404).json({ message: 'Non trouvé' });
  res.json({ message: 'Utilisateur désactivé' });
});

export default router;