-- ============================================
-- BASE DE DONNÉES MULTI-TENANT BOULANGERIE
-- ============================================

CREATE DATABASE IF NOT EXISTS boulangerie_db CHARACTER SET utf8mb4;
USE boulangerie_db;

-- Table des tenants (boulangeries)
CREATE TABLE tenants (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(150) NOT NULL,
  adresse VARCHAR(255),
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Utilisateurs (admins + employés)
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NULL,                    -- NULL = admin global
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  nom VARCHAR(100) NOT NULL,
  role ENUM('super_admin','admin','employe') NOT NULL DEFAULT 'employe',
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
);

-- Stocks (filtré par tenant)
CREATE TABLE stocks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  nom_produit VARCHAR(150) NOT NULL,
  unite VARCHAR(30) NOT NULL,
  quantite DECIMAL(10,2) DEFAULT 0,
  seuil_alerte DECIMAL(10,2) DEFAULT 0,
  prix_unitaire DECIMAL(10,2) DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  INDEX idx_tenant (tenant_id)
);

-- Recettes (filtré par tenant)
CREATE TABLE recettes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  nom VARCHAR(150) NOT NULL,
  description TEXT,
  cout_production DECIMAL(10,2) DEFAULT 0,
  prix_vente DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  INDEX idx_tenant (tenant_id)
);

-- Ingrédients d'une recette
CREATE TABLE recette_ingredients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recette_id INT NOT NULL,
  stock_id INT NOT NULL,
  quantite DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (recette_id) REFERENCES recettes(id) ON DELETE CASCADE,
  FOREIGN KEY (stock_id) REFERENCES stocks(id) ON DELETE CASCADE
);

-- Ventes journalières (filtré par tenant)
CREATE TABLE ventes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  recette_id INT NOT NULL,
  quantite INT NOT NULL,
  prix_total DECIMAL(10,2) NOT NULL,
  date_vente DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (recette_id) REFERENCES recettes(id) ON DELETE CASCADE,
  INDEX idx_tenant_date (tenant_id, date_vente)
);