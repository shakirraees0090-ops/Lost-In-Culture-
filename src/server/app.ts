import express from 'express';
import { adminRouter } from './adminRoutes.ts';
import { publicRouter } from './publicRoutes.ts';

export function createApiApp() {
  const app = express();

  app.set('trust proxy', true);
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Normalize Netlify Function path prefix if invoked directly or via rewrite
  app.use((req, _res, next) => {
    if (req.url.startsWith('/.netlify/functions/api')) {
      const rest = req.url.slice('/.netlify/functions/api'.length);
      req.url = `/api${rest.startsWith('/') || rest === '' ? rest || '/' : `/${rest}`}`;
    }
    next();
  });

  app.use('/api/admin', adminRouter);
  app.use('/api', publicRouter);

  return app;
}
