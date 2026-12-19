import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate, authorize } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

// ═══════════════════════════════════════════════════════════
// GET /api/stocks — Liste des matières premières avec statut
// ═══════════════════════════════════════════════════════════
router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;

  const [rows]: any = await pool.query(
    `SELECT
       s.*,
       -- Statut calculé
       CASE
         WHEN s.quantite <= 0 THEN 'rupture'
         WHEN s.quantite <= s.seuil_alerte THEN 'alerte'
         ELSE 'ok'
       END AS statut,
       -- Valeur du stock
       (s.quantite * s.prix_unitaire) AS valeur_stock,
       -- Prix au kg
       CASE WHEN s.poids_unite_g > 0
         THEN (s.prix_unitaire / s.poids_unite_g) * 1000
         ELSE 0
       END AS prix_kg
     FROM stocks s
     WHERE s.tenant_id = ?
     ORDER BY
       CASE
         WHEN s.quantite <= 0 THEN 0
         WHEN s.quantite <= s.seuil_alerte THEN 1
         ELSE 2
       END,
       s.nom_produit`,
    [tenantId]
  );

  res.json(rows);
});

// ═══════════════════════════════════════════════════════════
// GET /api/stocks/alertes — Uniquement les matières en alerte/rupture
// ═══════════════════════════════════════════════════════════
router.get('/alertes', async (req, res) => {
  const tenantId = (req as any).tenantId;

  const [rows]: any = await pool.query(
    `SELECT id, nom_produit, unite, quantite, seuil_alerte,
            CASE
              WHEN quantite <= 0 THEN 'rupture'
              WHEN quantite <= seuil_alerte THEN 'alerte'
              ELSE 'ok'
            END AS statut
     FROM stocks
     WHERE tenant_id = ?
       AND quantite <= seuil_alerte
     ORDER BY quantite ASC`,
    [tenantId]
  );

  res.json(rows);
});

// ═══════════════════════════════════════════════════════════
// GET /api/stocks/mouvements — Historique des déductions
// ═══════════════════════════════════════════════════════════
router.get('/mouvements', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const limit = Math.min(200, parseInt(req.query.limit as string) || 100);

  const [rows]: any = await pool.query(
    `SELECT
       m.id, m.stock_id, s.nom_produit, s.unite, s.poids_unite_g,
       m.quantite_g, m.source, m.reference_id, m.note, m.created_at,
       (m.quantite_g / s.poids_unite_g) AS quantite_unite
     FROM stock_mouvements m
     JOIN stocks s ON s.id = m.stock_id
     WHERE m.tenant_id = ?
     ORDER BY m.created_at DESC
     LIMIT ?`,
    [tenantId, limit]
  );

  res.json(rows);
});

// ═══════════════════════════════════════════════════════════
// POST /api/stocks — Créer une matière première
// ═══════════════════════════════════════════════════════════
router.post('/', authorize('admin', 'super_admin'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  const {
    nom_produit, unite, poids_unite_g, prix_unitaire,
    est_farine, seuil_alerte, quantite, categorie,
  } = req.body;

  if (!nom_produit) {
    return res.status(400).json({ message: 'Nom requis' });
  }
  if (poids_unite_g !== undefined && Number(poids_unite_g) <= 0) {
    return res.status(400).json({ message: 'Le poids de l\'unité doit être > 0' });
  }

  const [result]: any = await pool.query(
    `INSERT INTO stocks
       (tenant_id, nom_produit, unite, poids_unite_g, prix_unitaire,
        est_farine, seuil_alerte, quantite, categorie)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      tenantId,
      nom_produit.trim(),
      unite || 'kg',
      poids_unite_g ?? 1000,
      prix_unitaire ?? 0,
      est_farine ? 1 : 0,
      seuil_alerte ?? 0,
      quantite ?? 0,
      categorie || 'divers',
    ]
  );

  res.status(201).json({
    id: result.insertId,
    message: 'Matière première créée',
  });
});

// ═══════════════════════════════════════════════════════════
// PUT /api/stocks/:id — Modifier (dont le seuil d'alerte)
// ═══════════════════════════════════════════════════════════
router.put('/:id', authorize('admin', 'super_admin'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  const {
    nom_produit, unite, poids_unite_g, prix_unitaire,
    est_farine, seuil_alerte, quantite, categorie,
  } = req.body;

  const [r]: any = await pool.query(
    `UPDATE stocks SET
       nom_produit=?, unite=?, poids_unite_g=?, prix_unitaire=?,
       est_farine=?, seuil_alerte=?, quantite=?, categorie=?
     WHERE id=? AND tenant_id=?`,
    [
      nom_produit, unite, poids_unite_g, prix_unitaire,
      est_farine ? 1 : 0, seuil_alerte, quantite,
      categorie || 'divers',
      req.params.id, tenantId,
    ]
  );

  if (r.affectedRows === 0) return res.status(404).json({ message: 'Non trouvée' });
  res.json({ message: 'Mise à jour OK' });
});

// ═══════════════════════════════════════════════════════════
// PATCH /api/stocks/:id/ajuster — Ajouter/retirer manuellement
// ═══════════════════════════════════════════════════════════
router.patch('/:id/ajuster', authorize('admin', 'super_admin'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { delta, note } = req.body;

  if (typeof delta !== 'number' || delta === 0) {
    return res.status(400).json({ message: 'delta (nombre non nul) requis' });
  }

  const [rows]: any = await pool.query(
    'SELECT * FROM stocks WHERE id=? AND tenant_id=?',
    [req.params.id, tenantId]
  );
  if (rows.length === 0) return res.status(404).json({ message: 'Non trouvée' });

  const stock = rows[0];
  const poidsUnite = Number(stock.poids_unite_g) || 1;
  const nouvelleQuantite = Number(stock.quantite) + delta;

  if (nouvelleQuantite < 0) {
    return res.status(400).json({ message: 'Stock ne peut pas être négatif' });
  }

  await pool.query(
    'UPDATE stocks SET quantite = ? WHERE id = ?',
    [nouvelleQuantite, stock.id]
  );

  // Log dans stock_mouvements
  const source = delta > 0 ? 'manuel' : 'ajustement';
  await pool.query(
    `INSERT INTO stock_mouvements
       (tenant_id, stock_id, quantite_g, source, note)
     VALUES (?, ?, ?, ?, ?)`,
    [
      tenantId,
      stock.id,
      Math.abs(delta) * poidsUnite,
      source,
      note || `${delta > 0 ? 'Ajout' : 'Retrait'} manuel de ${Math.abs(delta)} ${stock.unite}`,
    ]
  );

  res.json({
    message: 'Stock ajusté',
    quantite: nouvelleQuantite,
    statut: nouvelleQuantite <= 0
      ? 'rupture'
      : nouvelleQuantite <= Number(stock.seuil_alerte)
      ? 'alerte'
      : 'ok',
  });
});

// ═══════════════════════════════════════════════════════════
// DELETE /api/stocks/:id
// ═══════════════════════════════════════════════════════════
router.delete('/:id', authorize('admin', 'super_admin'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  await pool.query(
    'DELETE FROM stocks WHERE id=? AND tenant_id=?',
    [req.params.id, tenantId]
  );
  res.json({ message: 'Supprimée' });
});

export default router;