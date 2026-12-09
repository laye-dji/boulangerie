import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import type { SignOptions } from 'jsonwebtoken';
dotenv.config();

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
});

// ✅ Vérification stricte : crash au démarrage si le secret manque
export const JWT_SECRET: string = process.env.JWT_SECRET ?? (() => {
  throw new Error('❌ JWT_SECRET manquant dans .env');
})();

// ✅ Cast typé pour expiresIn
export const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN ?? '8h') as SignOptions['expiresIn'];

export interface JwtPayload {
  userId: number;
  tenantId: number | null;
  role: 'super_admin' | 'admin' | 'employe';
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}