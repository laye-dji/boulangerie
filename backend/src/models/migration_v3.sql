-- ============================================
-- v3 — Module Production avancée
-- ============================================

-- 1. Enrichir stocks avec poids d'unité d'achat + flag farine
ALTER TABLE stocks ADD COLUMN poids_unite_g DECIMAL(10,2) DEFAULT 1000;
ALTER TABLE stocks ADD COLUMN est_farine BOOLEAN DEFAULT FALSE;

-- 2. Enrichir recettes : lier à un ratio farine (grammes d'ingrédients pour 1 kg de farine)
-- Les recettes existantes restent compatibles (quantite_produite reste utilisée)
ALTER TABLE recettes ADD COLUMN base_farine BOOLEAN DEFAULT TRUE;

-- 3. Table produits (formats de pain finis, avec homologation)
CREATE TABLE IF NOT EXISTS produits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  recette_id INT NOT NULL,
  nom VARCHAR(150) NOT NULL,
  poids_paton_g DECIMAL(8,2) NOT NULL DEFAULT 100,
  perte_cuisson_pct DECIMAL(5,2) NOT NULL DEFAULT 12,
  prix_vente DECIMAL(10,2) NOT NULL DEFAULT 0,
  poids_homologue_g DECIMAL(8,2) DEFAULT 0,
  prix_homologue DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (recette_id) REFERENCES recettes(id) ON DELETE CASCADE,
  INDEX idx_tenant (tenant_id)
);

-- 4. Table charges journalières
CREATE TABLE IF NOT EXISTS charges (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  libelle VARCHAR(150) NOT NULL,
  montant_jour DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  INDEX idx_tenant (tenant_id)
);

-- 5. Enrichir productions avec produit_id (au lieu de recette_id uniquement)
-- On garde recette_id pour compatibilité mais on ajoute produit_id
ALTER TABLE productions ADD COLUMN produit_id INT NULL;
ALTER TABLE productions ADD CONSTRAINT fk_prod_produit
  FOREIGN KEY (produit_id) REFERENCES produits(id) ON DELETE SET NULL;

-- 6. Quantités planifiées du jour (ce que le boulanger prévoit de produire)
CREATE TABLE IF NOT EXISTS plan_production (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  produit_id INT NOT NULL,
  quantite INT NOT NULL DEFAULT 0,
  date_production DATE NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_tenant_produit_date (tenant_id, produit_id, date_production),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (produit_id) REFERENCES produits(id) ON DELETE CASCADE
);

-- 7. Charger les charges par défaut pour les tenants existants
INSERT INTO charges (tenant_id, libelle, montant_jour)
SELECT t.id, 'Gaz / bois du four', 20000 FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM charges c WHERE c.tenant_id = t.id);

INSERT INTO charges (tenant_id, libelle, montant_jour)
SELECT t.id, 'Électricité', 12000 FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM charges c WHERE c.tenant_id = t.id AND c.libelle = 'Électricité');

INSERT INTO charges (tenant_id, libelle, montant_jour)
SELECT t.id, 'Main-d’œuvre', 35000 FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM charges c WHERE c.tenant_id = t.id AND c.libelle = 'Main-d’œuvre');

INSERT INTO charges (tenant_id, libelle, montant_jour)
SELECT t.id, 'Emballages', 3000 FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM charges c WHERE c.tenant_id = t.id AND c.libelle = 'Emballages');

INSERT INTO charges (tenant_id, libelle, montant_jour)
SELECT t.id, 'Loyer et divers', 10000 FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM charges c WHERE c.tenant_id = t.id AND c.libelle = 'Loyer et divers');
