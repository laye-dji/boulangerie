import dotenv from 'dotenv';
import path from 'path';

// Chemins basés sur __dirname : fonctionne quel que soit le dossier de lancement,
// depuis src/ (ts-node-dev) comme depuis dist/ (node).
// Une variable déjà définie n'est pas écrasée : backend/.env est prioritaire.
const backendRoot = path.resolve(__dirname, '..', '..');
const candidates = [
  path.join(backendRoot, '.env'),
  path.join(backendRoot, 'src', '.env'),
];

const loaded = candidates.filter(file => !dotenv.config({ path: file }).error);

console.log(
  loaded.length
    ? `🔧 [ENV] Chargé : ${loaded.join(', ')}`
    : "⚠️ [ENV] Aucun fichier .env trouvé (variables système uniquement)"
);
