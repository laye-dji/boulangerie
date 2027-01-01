import { Request, Response, NextFunction } from 'express';

// Trace chaque requête. Ne journalise ni le corps, ni les paramètres d'URL,
// ni le token, pour ne pas exposer de données sensibles.
export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  const url = req.originalUrl.split('?')[0];
  const origin = req.headers.origin ?? 'aucune origine';
  let finished = false;

  res.on('finish', () => {
    finished = true;
    const icon = res.statusCode >= 500 ? '🔴' : res.statusCode >= 400 ? '🟠' : '🟢';
    console.log(`${icon} [API] ${req.method} ${url} → ${res.statusCode} (${Date.now() - start} ms) [${origin}]`);
  });
  res.on('close', () => {
    if (!finished) console.warn(`⚠️ [API] ${req.method} ${url} interrompue sans réponse (${Date.now() - start} ms)`);
  });
  next();
};
