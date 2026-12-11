/**
 * Logique de calcul portée depuis le module "Production du jour" vanilla.
 * Toutes les données proviennent du backend (MySQL).
 */

export interface Matiere {
  id: number;
  nom_produit: string;
  unite: string;
  poids_unite_g: number;
  prix_unitaire: number;
  est_farine: boolean;
  quantite: number;
  seuil_alerte: number;
}

export interface IngredientRecette {
  stock_id: number;
  quantite: number; // grammes
}

export interface Recette {
  id: number;
  nom: string;
  ingredients?: IngredientRecette[];
  quantite_produite?: number;
}

export interface Produit {
  id: number;
  recette_id: number;
  nom: string;
  poids_paton_g: number;
  perte_cuisson_pct: number;
  prix_vente: number;
  poids_homologue_g: number;
  prix_homologue: number;
}

export interface Charge {
  id: number;
  libelle: string;
  montant_jour: number;
}

export interface PlanRow {
  produit_id: number;
  quantite: number;
}

export interface CalcRow {
  produit: Produit;
  recette: Recette | undefined;
  quantite: number;
  poids_paton_g: number;
  poids_cuit_g: number;
  cout_matiere: number;
  cout_charge: number;
  cout_revient: number;
  marge_unitaire: number;
  marge_totale: number;
  ca: number;
  conforme: boolean | null;
  poids_min_paton: number;
  pieces_par_sac: number;
}

export interface CalcResult {
  rows: CalcRow[];
  total_ca: number;
  total_matiere: number;
  total_charges: number;
  total_cout: number;
  total_marge: number;
  couverture_charges: number;
  besoins: Array<{ matiere: Matiere; grammes: number; cout: number }>;
  farine_kg: number;
  poids_total_pate: number;
}

export function calculerProduction(
  produits: Produit[],
  recettes: Recette[],
  matieres: Matiere[],
  charges: Charge[],
  plan: PlanRow[]
): CalcResult {
  const mpById = new Map<number, Matiere>(matieres.map(m => [m.id, m]));
  const recById = new Map<number, Recette>(recettes.map(r => [r.id, r]));
  const qteByProduit = new Map<number, number>(plan.map(p => [p.produit_id, p.quantite]));

  // 1. Ratios par recette : total grammes, grammes de farine, coût matière
  const recettesRatio = new Map<
    number,
    { total_g: number; farine_g: number; cout_total: number }
  >();

  for (const r of recettes) {
    let total_g = 0;
    let farine_g = 0;
    let cout = 0;
    for (const ing of r.ingredients ?? []) {
      const m = mpById.get(ing.stock_id);
      if (!m) continue;
      total_g += ing.quantite;
      if (m.est_farine) farine_g += ing.quantite;
      cout += (ing.quantite * Number(m.prix_unitaire)) / (Number(m.poids_unite_g) || 1);
    }
    recettesRatio.set(r.id, { total_g, farine_g, cout_total: cout });
  }

  const farineM = matieres.find(m => m.est_farine);

  // 2. Construire les lignes produits
  const rows: CalcRow[] = produits.map(p => {
    const rec = recById.get(p.recette_id);
    const ratio = recettesRatio.get(p.recette_id);
    const n = qteByProduit.get(p.id) || 0;
    const cuit = p.poids_paton_g * (1 - p.perte_cuisson_pct / 100);

    const cout_matiere =
      ratio && ratio.total_g > 0
        ? (p.poids_paton_g * ratio.cout_total) / ratio.total_g
        : 0;

    const conforme =
      p.poids_homologue_g > 0
        ? cuit >= p.poids_homologue_g - 0.5 && p.prix_vente <= p.prix_homologue
        : null;

    const poids_min_paton =
      p.poids_homologue_g > 0
        ? Math.ceil(p.poids_homologue_g / (1 - p.perte_cuisson_pct / 100))
        : 0;

    const pieces_par_sac =
      ratio && ratio.farine_g > 0 && farineM
        ? Number(farineM.poids_unite_g) /
          (p.poids_paton_g * (ratio.farine_g / ratio.total_g))
        : 0;

    return {
      produit: p,
      recette: rec,
      quantite: n,
      poids_paton_g: p.poids_paton_g,
      poids_cuit_g: cuit,
      cout_matiere,
      cout_charge: 0,
      cout_revient: 0,
      marge_unitaire: 0,
      marge_totale: 0,
      ca: n * p.prix_vente,
      conforme,
      poids_min_paton,
      pieces_par_sac,
    };
  });

  // 3. Répartition des charges au prorata du poids de pâte
  const poids_total_pate = rows.reduce((s, r) => s + r.quantite * r.poids_paton_g, 0);
  const total_charges = charges.reduce((s, c) => s + Number(c.montant_jour), 0);
  const charge_par_g = poids_total_pate > 0 ? total_charges / poids_total_pate : 0;

  for (const r of rows) {
    r.cout_charge = r.poids_paton_g * charge_par_g;
    r.cout_revient = r.cout_matiere + r.cout_charge;
    r.marge_unitaire = r.produit.prix_vente - r.cout_revient;
    r.marge_totale = r.quantite * r.marge_unitaire;
  }

  // 4. Besoins en matières premières
  const besoinMap = new Map<number, number>();
  for (const r of rows) {
    if (!r.quantite || !r.recette) continue;
    const ratio = recettesRatio.get(r.recette.id);
    if (!ratio || ratio.total_g === 0) continue;
    const total_pate = r.quantite * r.poids_paton_g;
    for (const ing of r.recette.ingredients ?? []) {
      const grammes = (total_pate * ing.quantite) / ratio.total_g;
      besoinMap.set(ing.stock_id, (besoinMap.get(ing.stock_id) || 0) + grammes);
    }
  }

  const besoins = Array.from(besoinMap.entries())
    .map(([id, grammes]) => {
      const m = mpById.get(id);
      if (!m) return null;
      const cout = (grammes * Number(m.prix_unitaire)) / (Number(m.poids_unite_g) || 1);
      return { matiere: m, grammes, cout };
    })
    .filter((b): b is { matiere: Matiere; grammes: number; cout: number } => b !== null);

  const farine_kg = farineM ? (besoinMap.get(farineM.id) || 0) / 1000 : 0;

  const total_ca = rows.reduce((s, r) => s + r.ca, 0);
  const total_matiere = rows.reduce((s, r) => s + r.quantite * r.cout_matiere, 0);
  const total_cout = total_matiere + total_charges;
  const total_marge = total_ca - total_cout;
  const couverture_charges =
    total_charges > 0 ? (total_ca - total_matiere) / total_charges : 0;

  return {
    rows,
    total_ca,
    total_matiere,
    total_charges,
    total_cout,
    total_marge,
    couverture_charges,
    besoins,
    farine_kg,
    poids_total_pate,
  };
}