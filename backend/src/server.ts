import './config/env'; // doit rester en premier
import express from 'express';
import cors from 'cors';
import { testDatabaseConnection } from './config/db';
import { requestLogger } from './middleware/request-logger';
import authRoutes from './routes/auth.routes';
import stockRoutes from './routes/stock.routes';
import recetteRoutes from './routes/recette.routes';
import venteRoutes from './routes/vente.routes';
import dashboardRoutes from './routes/dashboard.routes';
import tenantRoutes from './routes/tenant.routes';
import userRoutes from './routes/user.routes';

import productionRoutes from './routes/production.routes';
import suiviRoutes from './routes/suivi.routes';
import employeeRoutes from './routes/employee.routes';

import produitRoutes from './routes/produit.routes';
import chargeRoutes from './routes/charge.routes';
import planRoutes from './routes/plan.routes';

import demandeSuiviRoutes from './routes/demande-suivi.routes';

import positionRoutes from './routes/position.routes';

import bilanRoutes from './routes/bilan.routes';

import logoRoutes from './routes/logo.routes';
import path from 'path';

import invenduRoutes from './routes/invendu.routes';
const app = express();

// Origines autorisées : FRONTEND_URL, séparées par des virgules
const allowedOrigins = (process.env.FRONTEND_URL ?? '')
  .split(',')
  .map(o => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);
console.log('🌍 [CORS] Origines autorisées :', allowedOrigins.join(', ') || 'toutes');

app.use(requestLogger);
app.use(cors({
  origin: (origin, callback) => {
    // Pas d'en-tête Origin : curl, proxy, même origine
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    console.warn(`🚫 [CORS] Origine refusée : ${origin} (à ajouter dans FRONTEND_URL)`);
    callback(null, false);
  },
  credentials: true,
}));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/stocks', stockRoutes);
app.use('/api/recettes', recetteRoutes);
app.use('/api/ventes', venteRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/users', userRoutes);

// ... dans la section app.use
app.use('/api/productions', productionRoutes);
app.use('/api/suivi', suiviRoutes);
app.use('/api/employees', employeeRoutes);

// ...
app.use('/api/produits', produitRoutes);
app.use('/api/charges', chargeRoutes);
app.use('/api/plan', planRoutes);

app.use('/api/invendus', invenduRoutes);

// ...
app.use('/api/bilans', bilanRoutes);

app.use('/api/demandes-suivi', demandeSuiviRoutes);

app.use('/api/ma-position', positionRoutes);  // ✅ nouvelle URL

// Servir les fichiers statiques
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Monter la route
app.use('/api/logo', logoRoutes);

app.get('/', (_req, res) => res.json({ status: 'API OK' }));

// Diagnostic : l'API répond-elle, et la base est-elle joignable ?
app.get('/api/health', async (_req, res) => {
  const db = await testDatabaseConnection();
  res.status(db.success ? 200 : 503).json({ api: 'OK', database: db.status });
});

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`🚀 API sur http://localhost:${PORT}`);
  void testDatabaseConnection();
});
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') console.error(`🔴 [API] Le port ${PORT} est déjà utilisé`);
  else console.error('🔴 [API] Démarrage impossible :', err.message);
  process.exit(1);
});

// Plusieurs routes async n'ont pas de try/catch : sans ceci, une seule erreur SQL
// arrêterait tout le serveur.
process.on('unhandledRejection', (reason) => {
  console.error('🔴 [API] Erreur non gérée dans une route :', reason);
});

