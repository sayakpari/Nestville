import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { sanitizeInput } from './middleware/sanitize.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { meRouter } from './routes/me.js';
import { propertiesRouter } from './routes/properties.js';
import { institutionsRouter } from './routes/institutions.js';
import { contactRouter } from './routes/contact.js';
import { enquiriesRouter, propertyEnquiriesRouter } from './routes/enquiries.js';
import { agreementsRouter, propertyAgreementsRouter } from './routes/agreements.js';
import { propertyReportsRouter, propertyReviewsRouter } from './routes/reviews.js';
import { adminRouter } from './routes/admin.js';
import { ownerRouter } from './routes/owner.js';
import swaggerUi from 'swagger-ui-express';
import { buildOpenApi } from './docs/openapi.js';
import path from 'node:path';
import { authenticate } from './middleware/auth.js';

export function createApp() {
  const app = express();

  // Behind Render's load balancer (and Vercel's rewrite): needed for secure cookies and so rate
  // limits see the visitor's IP rather than a proxy's. See TRUST_PROXY in config/env.ts.
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  // Images are served same-origin via the proxy; allow cross-origin reads for direct API use.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.CLIENT_URL.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeInput);

  // LocalStorage uploads (Cloudinary URLs are absolute and never hit this).
  app.use(
    '/uploads',
    express.static(path.resolve(env.UPLOAD_DIR), {
      maxAge: '30d',
      immutable: true,
      fallthrough: false,
      dotfiles: 'deny',
    }),
  );

  const api = express.Router();
  api.use(authenticate);
  api.use('/health', healthRouter);
  api.use('/auth', authRouter);
  api.use('/me', meRouter);
  api.use('/institutions', institutionsRouter);
  api.use('/properties/:id/enquiries', propertyEnquiriesRouter);
  api.use('/properties/:id/agreements', propertyAgreementsRouter);
  api.use('/properties/:id/reviews', propertyReviewsRouter);
  api.use('/properties/:id/reports', propertyReportsRouter);
  api.use('/properties', propertiesRouter);
  api.use('/enquiries', enquiriesRouter);
  api.use('/agreements', agreementsRouter);
  api.use('/admin', adminRouter);
  api.use('/contact', contactRouter);
  api.use('/owner', ownerRouter);
  app.use('/api/v1', api);

  // API reference: Swagger UI at /api/docs, raw spec at /api/docs/openapi.json.
  const spec = buildOpenApi();
  app.get('/api/docs/openapi.json', (_req, res) => res.json(spec));
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(spec, { customSiteTitle: 'Nestville API' }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
