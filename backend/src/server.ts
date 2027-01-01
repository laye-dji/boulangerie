import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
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
dotenv.config();

import demandeSuiviRoutes from './routes/demande-suivi.routes';

import positionRoutes from './routes/position.routes';

import bilanRoutes from './routes/bilan.routes';

import logoRoutes from './routes/logo.routes';
import path from 'path';

import invenduRoutes from './routes/invendu.routes';
const app = express();
// app.use(cors());
app.use(cors({
  origin: process.env.FRONTEND_URL?.split(',') || '*',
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

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 API sur http://localhost:${PORT}`));

