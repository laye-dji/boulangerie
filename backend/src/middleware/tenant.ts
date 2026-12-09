import { Request, Response, NextFunction } from 'express';

/**
 * Injecte automatiquement le tenant_id dans req.
 * Le super_admin peut choisir via ?tenant_id=X
 * Les autres sont forcés sur leur propre tenant.
 */
export const injectTenant = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) return res.status(401).json({ message: 'Non authentifié' });

  if (req.user.role === 'super_admin') {
    const q = req.query.tenant_id as string | undefined;
    (req as any).tenantId = q ? parseInt(q) : null; // null = vue globale
  } else {
    if (!req.user.tenantId) {
      return res.status(403).json({ message: 'Aucun tenant associé' });
    }
    (req as any).tenantId = req.user.tenantId;
  }
  next();
};