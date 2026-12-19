-- ============================================
-- v6 — Demandes de changement de suivi
-- ============================================

-- 1. Table des demandes de changement
CREATE TABLE IF NOT EXISTS demandes_suivi (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  user_id INT NOT NULL,
  action ENUM('activer','desactiver') NOT NULL,
  statut ENUM('en_attente','approuvee','refusee') NOT NULL DEFAULT 'en_attente',
  motif TEXT NULL,
  traite_par INT NULL,
  traite_le TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_tenant_statut (tenant_id, statut)
);

-- 2. Log historique du consentement (audit)
CREATE TABLE IF NOT EXISTS consentement_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id INT NOT NULL,
  action ENUM('active','desactive') NOT NULL,
  source ENUM('inscription','demande_user','admin') NOT NULL,
  user_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
);