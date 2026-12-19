import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

// Dossier d'upload
const uploadDir = path.join(__dirname, '..', '..', 'uploads', 'logos');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Config multer
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const tenantId = (req as any).tenantId;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `tenant-${tenantId}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 Mo max
  fileFilter: (_req, file, cb) => {
    const allowed = ['.png', '.jpg', '.jpeg', '.svg', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Format non supporté (PNG, JPG, SVG, WEBP)'));
  },
});

// POST /api/logo — uploader un logo
router.post('/', upload.single('logo'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });
  if (!req.file) return res.status(400).json({ message: 'Aucun fichier' });

  const logoUrl = `/uploads/logos/${req.file.filename}`;

  // Supprimer l'ancien logo si existant
  const [old]: any = await pool.query(
    'SELECT logo_url FROM tenants WHERE id = ?',
    [tenantId]
  );
  if (old[0]?.logo_url) {
    const oldPath = path.join(__dirname, '..', '..', old[0].logo_url);
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }

  await pool.query(
    'UPDATE tenants SET logo_url = ? WHERE id = ?',
    [logoUrl, tenantId]
  );

  res.json({ logo_url: logoUrl, message: 'Logo mis à jour' });
});

// DELETE /api/logo — supprimer
router.delete('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  if (!tenantId) return res.status(403).json({ message: 'Aucun tenant' });

  const [old]: any = await pool.query(
    'SELECT logo_url FROM tenants WHERE id = ?',
    [tenantId]
  );
  if (old[0]?.logo_url) {
    const oldPath = path.join(__dirname, '..', '..', old[0].logo_url);
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }

  await pool.query('UPDATE tenants SET logo_url = NULL WHERE id = ?', [tenantId]);
  res.json({ message: 'Logo supprimé' });
});

export default router;