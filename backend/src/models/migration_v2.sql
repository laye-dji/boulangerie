-- Ajout suivi + position aux boutiques
ALTER TABLE tenants ADD COLUMN suivi BOOLEAN DEFAULT FALSE;
ALTER TABLE tenants ADD COLUMN latitude DECIMAL(10, 7) NULL;
ALTER TABLE tenants ADD COLUMN longitude DECIMAL(10, 7) NULL;

-- Quantité produite par batch dans une recette
ALTER TABLE recettes ADD COLUMN quantite_produite INT DEFAULT 0;

-- Journal de production quotidien
CREATE TABLE IF NOT EXISTS productions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  recette_id INT NOT NULL,
  quantite INT NOT NULL,
  date_production DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (recette_id) REFERENCES recettes(id) ON DELETE CASCADE,
  INDEX idx_tenant_date (tenant_id, date_production)
);