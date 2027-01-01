
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import type { SignOptions } from 'jsonwebtoken';

dotenv.config();

// ==========================================
// 🔍 DEBUG CONFIGURATION DATABASE
// ==========================================

console.log('======================================');
console.log('🔧 [DB] Initialisation de TiDB Cloud');

console.log('🌐 Host:', process.env.DB_HOST || '❌ MANQUANT');
console.log('🔌 Port:', process.env.DB_PORT || '4000 (défaut)');
console.log('👤 User:', process.env.DB_USER || '❌ MANQUANT');
console.log('🗄️ Database:', process.env.DB_NAME || '❌ MANQUANT');
console.log('🔐 Password configuré:', !!process.env.DB_PASSWORD);

console.log('======================================');

// ==========================================
// CONNECTION POOL
// ==========================================

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 4000),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,

  ssl: {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true
  },

  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
});

// ==========================================
// TEST DATABASE CONNECTION
// ==========================================


export const testDatabaseConnection = async () => {
  let connection;

  try {
    console.log('');
    console.log('======================================');
    console.log('🔄 [DB] TEST DE CONNEXION TIDB CLOUD');
    console.log('======================================');

    connection = await pool.getConnection();

    console.log('✅ [DB] CONNEXION MYSQL ÉTABLIE');

    const [rows] = await connection.query(
      'SELECT 1 AS connected, VERSION() AS version'
    );

    console.log('');
    console.log('🟢 ==================================');
    console.log('🟢 CONNEXION À TIDB CLOUD RÉUSSIE !');
    console.log('🟢 ==================================');
    console.log('✅ Serveur MySQL : Accessible');
    console.log('✅ Authentification : Réussie');
    console.log('✅ Requête SQL : Fonctionnelle');
    console.log('📊 Résultat SQL :', rows);
    console.log('🕒 Date :', new Date().toISOString());
    console.log('🟢 ==================================');
    console.log('');

    return {
      success: true,
      status: 'CONNECTED',
      message: '🎉 Connexion à TiDB Cloud établie avec succès !',
      database: process.env.DB_NAME,
      result: rows,
      timestamp: new Date().toISOString()
    };

  } catch (error: any) {
    console.error('');
    console.error('🔴 ==================================');
    console.error('🔴 CONNEXION À TIDB CLOUD ÉCHOUÉE');
    console.error('🔴 ==================================');
    console.error('❌ Message:', error.message);
    console.error('❌ Code:', error.code);
    console.error('❌ SQL State:', error.sqlState);
    console.error('🔴 ==================================');

    return {
      success: false,
      status: 'DISCONNECTED',
      message: 'Connexion à TiDB Cloud impossible',
      error: error.message,
      code: error.code,
      timestamp: new Date().toISOString()
    };

  } finally {
    if (connection) {
      connection.release();
      console.log('🔓 [DB] Connexion libérée');
    }
  }
};


// ==========================================
// JWT CONFIGURATION
// ==========================================

export const JWT_SECRET: string = process.env.JWT_SECRET ?? (() => {
  throw new Error('❌ JWT_SECRET manquant dans .env');
})();

export const JWT_EXPIRES_IN =
  (process.env.JWT_EXPIRES_IN ?? '8h') as SignOptions['expiresIn'];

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
