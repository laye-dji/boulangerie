import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate, authorize } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';
import { deduireStock } from '../services/stock.service';

const router = Router();
router.use(authenticate, injectTenant);

router.get('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const [rows] = await pool.query(
    'SELECT * FROM recettes WHERE tenant_id = ? ORDER BY nom',
    [tenantId]
  );
  res.json(rows);
});

// Détail avec ingrédients + calcul coût
router.get('/:id', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const [recettes]: any = await pool.query(
    'SELECT * FROM recettes WHERE id=? AND tenant_id=?',
    [req.params.id, tenantId]
  );
  if (recettes.length === 0) return res.status(404).json({ message: 'Non trouvée' });

  const [ingredients]: any = await pool.query(
    `SELECT ri.quantite, s.nom_produit, s.unite, s.prix_unitaire,
            (ri.quantite * s.prix_unitaire) AS cout
     FROM recette_ingredients ri
     JOIN stocks s ON s.id = ri.stock_id
     WHERE ri.recette_id = ?`,
    [req.params.id]
  );

  const coutProduction = ingredients.reduce((sum: number, i: any) => sum + Number(i.cout), 0);
  res.json({ ...recettes[0], ingredients, cout_production_calcule: coutProduction });
});

// Créer une recette + calcul auto du coût
router.post('/', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const { nom, description, prix_vente, quantite_produite, ingredients } = req.body;

  if (!nom) return res.status(400).json({ message: 'Nom requis' });
  if (!Array.isArray(ingredients) || ingredients.length === 0) {
    return res.status(400).json({ message: 'Au moins un ingrédient requis' });
  }

  // Calcul coût correct + validation
  let cout = 0;
  const besoins: Array<{ stock_id: number; quantite_g: number }> = [];

  for (const ing of ingredients) {
    if (!ing.stock_id || !ing.quantite || ing.quantite <= 0) continue;
    const [s]: any = await pool.query(
      'SELECT prix_unitaire, poids_unite_g FROM stocks WHERE id=? AND tenant_id=?',
      [ing.stock_id, tenantId]
    );
    if (s.length === 0) {
      return res.status(400).json({ message: 'Ingrédient invalide' });
    }
    const poids = Number(s[0].poids_unite_g) || 1;
    cout += (Number(ing.quantite) * Number(s[0].prix_unitaire)) / poids;
    besoins.push({ stock_id: ing.stock_id, quantite_g: Number(ing.quantite) });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Créer la recette
    const [result]: any = await conn.query(
      `INSERT INTO recettes
         (tenant_id, nom, description, cout_production, prix_vente, quantite_produite)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [tenantId, nom, description ?? null, cout, prix_vente ?? 0, quantite_produite ?? 0]
    );

    // 2. Ajouter les ingrédients
    for (const ing of ingredients) {
      if (!ing.stock_id || !ing.quantite) continue;
      await conn.query(
        'INSERT INTO recette_ingredients (recette_id, stock_id, quantite) VALUES (?, ?, ?)',
        [result.insertId, ing.stock_id, ing.quantite]
      );
    }

    // 3. ✅ Déduire du stock (même transaction)
    const { deductions, alertes } = await deduireStock(
      tenantId,
      besoins,
      result.insertId,
      `Création recette "${nom}"`,
      conn  // ← même connexion, même transaction
    );

    await conn.commit();

    res.status(201).json({
      message: 'Recette créée — stock mis à jour',
      id: result.insertId,
      cout_production: cout,
      deductions,
      alertes_stock: alertes,
    });
  } catch (err) {
    await conn.rollback();
    console.error('[RECETTE CREATE]', err);
    throw err;
  } finally {
    conn.release();
  }
});

// ═══════════════════════════════════════════════════════════
// DELETE /api/recettes/:id
// Supprime la recette + ses ingrédients + les produits liés
// ═══════════════════════════════════════════════════════════
router.delete('/:id', authorize('admin', 'super_admin'), async (req, res) => {
  const tenantId = (req as any).tenantId;
  const recetteId = req.params.id;

  // 1. Vérifier que la recette appartient au tenant
  const [r]: any = await pool.query(
    'SELECT id, nom FROM recettes WHERE id=? AND tenant_id=?',
    [recetteId, tenantId]
  );
  if (r.length === 0) {
    return res.status(404).json({ message: 'Recette introuvable' });
  }

  const recette = r[0];

  // 2. Récupérer les produits liés
  const [produits]: any = await pool.query(
    `SELECT id, nom FROM produits
     WHERE recette_id=? AND tenant_id=?`,
    [recetteId, tenantId]
  );

  // 3. Supprimer en cascade (recette + produits + ingrédients)
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Supprimer d'abord les produits liés
    let produitsSupprimes: any[] = [];
    if (produits.length > 0) {
      await conn.query(
        'DELETE FROM produits WHERE recette_id=? AND tenant_id=?',
        [recetteId, tenantId]
      );
      produitsSupprimes = produits;
    }

    // Supprimer la recette (les ingrédients partent en CASCADE)
    await conn.query(
      'DELETE FROM recettes WHERE id=? AND tenant_id=?',
      [recetteId, tenantId]
    );

    await conn.commit();

    res.json({
      message: 'Recette supprimée',
      produits_supprimes: produitsSupprimes.length,
      produits: produitsSupprimes,
      recette_nom: recette.nom,
      avertissement: produitsSupprimes.length > 0
        ? `La recette "${recette.nom}" et ${produitsSupprimes.length} produit(s) lié(s) ont été supprimés : ${produitsSupprimes.map((p: any) => p.nom).join(', ')}.`
        : `La recette "${recette.nom}" a été supprimée.`,
    });
  } catch (err) {
    await conn.rollback();
    console.error('[DELETE RECETTE]', err);
    throw err;
  } finally {
    conn.release();
  }
});

// ═══════════════════════════════════════════════════════════
// GET /api/recettes/:id/consommation
// Montre ce que cette recette consomme pour 1 kg de farine
// (utilisé pour la popup de détail)
// ═══════════════════════════════════════════════════════════
router.get('/:id/consommation', async (req, res) => {
  const tenantId = (req as any).tenantId;
  const recetteId = req.params.id;

  const [ingredients]: any = await pool.query(
    `SELECT
       ri.quantite AS grammes,
       s.id AS stock_id,
       s.nom_produit,
       s.unite,
       s.poids_unite_g,
       s.quantite AS stock_actuel,
       s.seuil_alerte,
       s.prix_unitaire,
       s.est_farine
     FROM recette_ingredients ri
     JOIN stocks s ON s.id = ri.stock_id
     WHERE ri.recette_id = ? AND s.tenant_id = ?`,
    [recetteId, tenantId]
  );

  if (ingredients.length === 0) {
    return res.json({ recette_id: recetteId, ingredients: [], total_g: 0 });
  }

  const totalG = ingredients.reduce(
    (s: number, i: any) => s + Number(i.grammes), 0
  );

  const enriched = ingredients.map((i: any) => {
    const poids = Number(i.poids_unite_g) || 1;
    const grammes = Number(i.grammes);
    const quantiteUnite = grammes / poids;
    const coutMatiere = (grammes * Number(i.prix_unitaire)) / poids;

    return {
      stock_id: i.stock_id,
      nom_produit: i.nom_produit,
      unite: i.unite,
      grammes,
      quantite_unite: quantiteUnite,
      ratio: totalG > 0 ? (grammes / totalG) * 100 : 0,
      cout_matiere: coutMatiere,
      stock_actuel: Number(i.stock_actuel),
      seuil_alerte: Number(i.seuil_alerte),
      est_farine: !!i.est_farine,
    };
  });

  res.json({
    recette_id: recetteId,
    total_g: totalG,
    ingredients: enriched,
  });
});
export default router;