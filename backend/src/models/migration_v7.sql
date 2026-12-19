-- ============================================
-- v7 — Déduction stock + historique production
-- ============================================

-- 1. Table de l'historique des consommations de stock
CREATE TABLE IF NOT EXISTS stock_mouvements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  stock_id INT NOT NULL,
  quantite_g DECIMAL(12,2) NOT NULL,      -- en grammes (unité canonique)
  source ENUM('production','manuel','ajustement','vente') NOT NULL DEFAULT 'production',
  reference_id INT NULL,                   -- id de la production / vente
  note VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (stock_id) REFERENCES stocks(id) ON DELETE CASCADE,
  INDEX idx_tenant_date (tenant_id, created_at),
  INDEX idx_stock (stock_id)
);

-- 2. Ajouter un champ "unité canonique" aux stocks pour conversion fiable
-- poids_unite_g existe déjà, on s'en sert pour convertir grammes → unité d'achat
-- Ex: 1 sac 50 kg = 50000 g → 25000 g consommés = 0.5 sac