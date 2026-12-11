-- ============================================
-- v4 — Suivi Admin enrichi
-- ============================================

-- 1. Lier les ventes aux produits (formats de pain)
-- On garde recette_id pour compatibilité, on ajoute produit_id
ALTER TABLE ventes ADD COLUMN produit_id INT NULL;
ALTER TABLE ventes ADD CONSTRAINT fk_vente_produit
  FOREIGN KEY (produit_id) REFERENCES produits(id) ON DELETE SET NULL;

-- 2. Table invendus (déclarés en fin de journée)
CREATE TABLE IF NOT EXISTS invendus (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  produit_id INT NOT NULL,
  quantite INT NOT NULL DEFAULT 0,
  date_invendu DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_tenant_produit_date (tenant_id, produit_id, date_invendu),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (produit_id) REFERENCES produits(id) ON DELETE CASCADE,
  INDEX idx_tenant_date (tenant_id, date_invendu)
);