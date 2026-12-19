-- ============================================
-- v9 — Stock matières premières (seuils personnalisés)
-- ============================================

-- 1. Ajouter un champ "catégorie" pour distinguer les matières
-- (utile pour filtrer : farines, liquides, additifs, etc.)
ALTER TABLE stocks ADD COLUMN categorie VARCHAR(50) DEFAULT 'divers';

-- 2. S'assurer que tous les stocks existants ont un seuil d'alerte défini
UPDATE stocks SET seuil_alerte = 0 WHERE seuil_alerte IS NULL;

-- 3. S'assurer que poids_unite_g et est_farine ont des valeurs par défaut
UPDATE stocks SET poids_unite_g = 1000 WHERE poids_unite_g IS NULL OR poids_unite_g = 0;
UPDATE stocks SET est_farine = FALSE WHERE est_farine IS NULL;