/**
 * Formate un montant en FCFA (XOF/XAF).
 * - Arrondi à l'entier (pas de centimes en FCFA)
 * - Séparateur de milliers espace
 * - Ex : 12500.5 → "12 501 FCFA"
 */
export function formatFCFA(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === '') return '0 FCFA';
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return '0 FCFA';
  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 0,
    useGrouping: true,
  }).format(Math.round(num)) + ' FCFA';
}

/** Version courte sans suffixe (pour graphiques, stats) */
export function formatNumber(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === '') return '0';
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return '0';
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(num));
}