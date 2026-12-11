import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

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

  let cout = 0;
  for (const ing of ingredients) {
    const [s]: any = await pool.query(
      'SELECT prix_unitaire FROM stocks WHERE id=? AND tenant_id=?',
      [ing.stock_id, tenantId]
    );
    if (s.length === 0) return res.status(400).json({ message: 'Ingrédient invalide' });
    cout += Number(s[0].prix_unitaire) * Number(ing.quantite);
  }

  const [result]: any = await pool.query(
    `INSERT INTO recettes
       (tenant_id, nom, description, cout_production, prix_vente, quantite_produite)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [tenantId, nom, description ?? null, cout, prix_vente ?? 0, quantite_produite ?? 0]
  );

  for (const ing of ingredients) {
    await pool.query(
      'INSERT INTO recette_ingredients (recette_id, stock_id, quantite) VALUES (?, ?, ?)',
      [result.insertId, ing.stock_id, ing.quantite]
    );
  }

  res.status(201).json({
    message: 'Recette créée',
    id: result.insertId,
    cout_production: cout,
    quantite_produite: quantite_produite ?? 0,
  });
});

export default router;