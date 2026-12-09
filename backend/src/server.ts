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

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/stocks', stockRoutes);
app.use('/api/recettes', recetteRoutes);
app.use('/api/ventes', venteRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/users', userRoutes);

app.get('/', (_req, res) => res.json({ status: 'API OK' }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 API sur http://localhost:${PORT}`));