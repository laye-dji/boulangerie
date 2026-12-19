import { pool } from '../config/db';

export interface BesoinMatiere {
  stock_id: number;
  quantite_g: number;
}

/**
 * Calcule les besoins matières pour une production donnée.
 * Retourne un tableau de { stock_id, quantite_g }.
 */
export async function calculerBesoinsPourProduction(
  tenantId: number,
  recetteId: number,
  quantiteProduite: number
): Promise<BesoinMatiere[]> {
  // 1. Récupérer les ingrédients de la recette
  const [ingredients]: any = await pool.query(
    `SELECT ri.stock_id, ri.quantite AS grammes_par_kg_farine
     FROM recette_ingredients ri
     WHERE ri.recette_id = ?`,
    [recetteId]
  );

  if (ingredients.length === 0) return [];

  // 2. Récupérer le produit pour connaître le poids du pâton
  const [produits]: any = await pool.query(
    `SELECT poids_paton_g
     FROM produits
     WHERE tenant_id = ? AND recette_id = ?
     LIMIT 1`,
    [tenantId, recetteId]
  );

  if (produits.length === 0) return [];

  const poidsPatonG = Number(produits[0].poids_paton_g) || 0;

  // 3. Ratio farine de la recette
  const [ratio]: any = await pool.query(
    `SELECT
       COALESCE(SUM(ri.quantite), 0) AS total_g,
       COALESCE(SUM(CASE WHEN s.est_farine THEN ri.quantite ELSE 0 END), 0) AS farine_g
     FROM recette_ingredients ri
     JOIN stocks s ON s.id = ri.stock_id
     WHERE ri.recette_id = ?`,
    [recetteId]
  );

  const totalG = Number(ratio[0].total_g) || 0;
  if (totalG === 0) return [];

  // 4. Calculer les grammes nécessaires par ingrédient
  const totalPate = quantiteProduite * poidsPatonG;

  return ingredients.map((i: any) => ({
    stock_id: i.stock_id,
    quantite_g: (totalPate * Number(i.grammes_par_kg_farine)) / totalG,
  }));
}

/**
 * Déduit les besoins du stock et log les mouvements.
 * Accepte une connexion externe pour participer à une transaction.
 */
export async function deduireStock(
  tenantId: number,
  besoins: BesoinMatiere[],
  referenceId: number | null,
  note?: string,
  externalConn?: any
): Promise<{ deductions: any[]; alertes: any[] }> {
  const conn = externalConn || (await pool.getConnection());
  const manageTransaction = !externalConn;
  const deductions: any[] = [];
  const alertes: any[] = [];

  try {
    if (manageTransaction) await conn.beginTransaction();

    for (const besoin of besoins) {
      const [rows]: any = await conn.query(
        `SELECT id, nom_produit, unite, poids_unite_g, quantite, seuil_alerte
         FROM stocks
         WHERE id = ? AND tenant_id = ?`,
        [besoin.stock_id, tenantId]
      );
      if (rows.length === 0) continue;

      const stock = rows[0];
      const poidsUnite = Number(stock.poids_unite_g) || 1;
      const quantiteActuelleG = Number(stock.quantite) * poidsUnite;
      const nouvelleQuantiteG = quantiteActuelleG - besoin.quantite_g;
      const nouvelleQuantite = nouvelleQuantiteG / poidsUnite;

      await conn.query(
        'UPDATE stocks SET quantite = ? WHERE id = ?',
        [nouvelleQuantite, stock.id]
      );

      await conn.query(
        `INSERT INTO stock_mouvements
           (tenant_id, stock_id, quantite_g, source, reference_id, note)
         VALUES (?, ?, ?, 'production', ?, ?)`,
        [tenantId, stock.id, besoin.quantite_g, referenceId, note || null]
      );

      const seuilG = Number(stock.seuil_alerte) * poidsUnite;
      const alerte = nouvelleQuantiteG < seuilG;

      deductions.push({
        stock_id: stock.id,
        nom: stock.nom_produit,
        quantite_deduite_g: besoin.quantite_g,
        quantite_deduite_unite: besoin.quantite_g / poidsUnite,
        unite: stock.unite,
        stock_avant: Number(stock.quantite),
        stock_apres: nouvelleQuantite,
        seuil_alerte: Number(stock.seuil_alerte),
        alerte,
      });

      if (alerte) {
        alertes.push({
          stock_id: stock.id,
          nom: stock.nom_produit,
          stock_apres: nouvelleQuantite,
          seuil_alerte: Number(stock.seuil_alerte),
          unite: stock.unite,
        });
      }
    }

    if (manageTransaction) await conn.commit();
    return { deductions, alertes };
  } catch (err) {
    if (manageTransaction) await conn.rollback();
    throw err;
  } finally {
    if (manageTransaction) conn.release();
  }
}