import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate, authorize } from '../middleware/auth';
import { injectTenant } from '../middleware/tenant';

const router = Router();
router.use(authenticate, injectTenant);

// Dashboard boutique (filtré par tenant)
router.get('/boutique', async (req, res) => {
  const tenantId = (req as any).tenantId;

  const [ventesJour]: any = await pool.query(
    `SELECT COALESCE(SUM(prix_total),0) AS ca, COALESCE(SUM(quantite),0) AS articles
     FROM ventes WHERE tenant_id=? AND date_vente = CURDATE()`,
    [tenantId]
  );

  const [alertes]: any = await pool.query(
    'SELECT COUNT(*) AS nb FROM stocks WHERE tenant_id=? AND quantite <= seuil_alerte',
    [tenantId]
  );

  const [topProduits]: any = await pool.query(
    `SELECT r.nom, SUM(v.quantite) AS total
     FROM ventes v JOIN recettes r ON r.id = v.recette_id
     WHERE v.tenant_id=? AND v.date_vente >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
     GROUP BY r.id ORDER BY total DESC LIMIT 5`,
    [tenantId]
  );

  res.json({
    ca_jour: ventesJour[0].ca,
    articles_jour: ventesJour[0].articles,
    alertes_stock: alertes[0].nb,
    top_produits: topProduits,
  });
});

// Dashboard global (super_admin uniquement)
router.get('/global', authorize('super_admin'), async (req, res) => {
  const [tenants]: any = await pool.query(
    'SELECT id, nom FROM tenants WHERE actif = 1'
  );

  const statsParTenant = await Promise.all(
    tenants.map(async (t: any) => {
      const [ca]: any = await pool.query(
        `SELECT COALESCE(SUM(prix_total),0) AS ca_jour
         FROM ventes WHERE tenant_id=? AND date_vente = CURDATE()`,
        [t.id]
      );
      const [alertes]: any = await pool.query(
        'SELECT COUNT(*) AS nb FROM stocks WHERE tenant_id=? AND quantite <= seuil_alerte',
        [t.id]
      );
      return {
        tenant_id: t.id,
        nom: t.nom,
        ca_jour: ca[0].ca_jour,
        alertes: alertes[0].nb,
      };
    })
  );

  const [globalCa]: any = await pool.query(
    'SELECT COALESCE(SUM(prix_total),0) AS total FROM ventes WHERE date_vente = CURDATE()'
  );

  res.json({
    ca_global_jour: globalCa[0].total,
    nb_boutiques: tenants.length,
    boutiques: statsParTenant,
  });
});

export default router;