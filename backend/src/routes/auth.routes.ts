import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool, JWT_SECRET, JWT_EXPIRES_IN } from '../config/db';
import { authenticate, authorize } from '../middleware/auth';
import { sendPasswordResetEmail } from '../config/mailer';
import { generateResetToken, hashToken } from '../utils/tokens';

const router = Router();

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows]: any = await pool.query(
      'SELECT * FROM users WHERE email = ? AND actif = 1',
      [email]
    );
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }

    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }

    // ✅ Utilisation des constantes typées
    const token = jwt.sign(
      {
        userId: user.id,
        tenantId: user.tenant_id,
        role: user.role,
        email: user.email,
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({
      token,
      user: {
        id: user.id,
        nom: user.nom,
        email: user.email,
        role: user.role,
        tenantId: user.tenant_id,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

router.post('/users', authenticate, authorize('super_admin'), async (req, res) => {
  const { email, password, nom, role, tenant_id } = req.body;
  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    'INSERT INTO users (tenant_id, email, password_hash, nom, role) VALUES (?, ?, ?, ?, ?)',
    [tenant_id ?? null, email, hash, nom, role]
  );
  res.status(201).json({ message: 'Utilisateur créé' });
});

// ✅ Inscription : crée une boutique + un admin en une transaction
router.post('/register', async (req, res) => {
  try {
    const {
      email, password, nom, boulangerie_nom, boulangerie_adresse,
      suivi, latitude, longitude,
    } = req.body;

    if (!email || !password || !nom || !boulangerie_nom) {
      return res.status(400).json({ message: 'Tous les champs obligatoires sont requis' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Mot de passe : minimum 6 caractères' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Adresse email invalide' });
    }

    const [existing]: any = await pool.query(
      'SELECT id FROM users WHERE email = ?', [email]
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Cet email est déjà utilisé' });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [tenantResult]: any = await conn.query(
        `INSERT INTO tenants (nom, adresse, suivi, latitude, longitude)
         VALUES (?, ?, ?, ?, ?)`,
        [
          boulangerie_nom.trim(),
          boulangerie_adresse?.trim() || null,
          suivi === true,
          latitude ?? null,
          longitude ?? null,
        ]
      );
      const tenantId = tenantResult.insertId;

      const hash = await bcrypt.hash(password, 10);
      const [userResult]: any = await conn.query(
        `INSERT INTO users (tenant_id, email, password_hash, nom, role)
         VALUES (?, ?, ?, ?, ?)`,
        [tenantId, email.trim().toLowerCase(), hash, nom.trim(), 'admin']
      );

      await conn.commit();

      const token = jwt.sign(
        { userId: userResult.insertId, tenantId, role: 'admin', email },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
      );

      res.status(201).json({
        token,
        user: {
          id: userResult.insertId,
          nom: nom.trim(),
          email: email.trim().toLowerCase(),
          role: 'admin',
          tenantId,
        },
        tenant: { id: tenantId, nom: boulangerie_nom.trim(), suivi: suivi === true },
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err: any) {
    console.error('[REGISTER]', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ✅ Demande de réinitialisation
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email requis' });

    // Réponse identique même si l'email n'existe pas (anti-énumération)
    const genericMessage = 'Si cet email existe, un lien de réinitialisation a été envoyé.';

    const [rows]: any = await pool.query(
      'SELECT id, email FROM users WHERE email = ? AND actif = 1',
      [email.trim().toLowerCase()]
    );

    if (rows.length === 0) {
      return res.json({ message: genericMessage });
    }

    const user = rows[0];

    // Invalider les anciens tokens non utilisés de cet utilisateur
    await pool.query(
      'UPDATE password_reset_tokens SET used = TRUE WHERE user_id = ? AND used = FALSE',
      [user.id]
    );

    const { raw, hash } = generateResetToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // +1h

    await pool.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES (?, ?, ?)`,
      [user.id, hash, expiresAt]
    );

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetUrl = `${frontendUrl}/reset-password?token=${raw}`;

    // Envoi asynchrone (on ne bloque pas la réponse)
    sendPasswordResetEmail(user.email, resetUrl).catch(err =>
      console.error('[EMAIL] Erreur envoi:', err)
    );

    res.json({ message: genericMessage });
  } catch (err) {
    console.error('[FORGOT]', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// ✅ Application du nouveau mot de passe
router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({ message: 'Token et mot de passe requis' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Mot de passe : minimum 6 caractères' });
    }

    const tokenHash = hashToken(token);

    const [rows]: any = await pool.query(
      `SELECT prt.id, prt.user_id, prt.expires_at, prt.used
       FROM password_reset_tokens prt
       WHERE prt.token_hash = ?`,
      [tokenHash]
    );

    if (rows.length === 0) {
      return res.status(400).json({ message: 'Lien invalide ou expiré' });
    }

    const reset = rows[0];

    if (reset.used) {
      return res.status(400).json({ message: 'Ce lien a déjà été utilisé' });
    }
    if (new Date(reset.expires_at) < new Date()) {
      return res.status(400).json({ message: 'Ce lien a expiré, refaites une demande' });
    }

    // Hash + update
    const newHash = await bcrypt.hash(password, 10);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      await conn.query(
        'UPDATE users SET password_hash = ? WHERE id = ?',
        [newHash, reset.user_id]
      );
      await conn.query(
        'UPDATE password_reset_tokens SET used = TRUE WHERE id = ?',
        [reset.id]
      );

      await conn.commit();
      res.json({ message: 'Mot de passe réinitialisé avec succès' });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error('[RESET]', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

export default router;