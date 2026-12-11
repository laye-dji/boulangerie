-- ============================================
-- v5 — Bilan quotidien par produit
-- ============================================

CREATE TABLE IF NOT EXISTS bilans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  produit_id INT NOT NULL,
  date_bilan DATE NOT NULL,
  quantite_produite INT NOT NULL DEFAULT 0,
  quantite_vendue INT NOT NULL DEFAULT 0,
  quantite_invendue INT NOT NULL DEFAULT 0,
  ca_jour DECIMAL(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_tenant_produit_date (tenant_id, produit_id, date_bilan),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (produit_id) REFERENCES produits(id) ON DELETE CASCADE,
  INDEX idx_tenant_date (tenant_id, date_bilan)
);