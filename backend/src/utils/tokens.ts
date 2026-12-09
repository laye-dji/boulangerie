import crypto from 'crypto';

/** Génère un token aléatoire + sa version hashée (à stocker en DB) */
export function generateResetToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  const hash = hashToken(raw);
  return { raw, hash };
}

/** SHA-256 : on ne stocke JAMAIS le token brut en DB */
export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}