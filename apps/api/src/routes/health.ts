import { Router } from 'express';
import type { HealthResponse } from '@nestville/shared';
import { dbState } from '../db.js';

export const healthRouter = Router();

healthRouter.get('/', (req, res) => {
  const db = dbState();
  const body: HealthResponse = {
    status: db === 'connected' ? 'ok' : 'degraded',
    db,
    uptimeSeconds: Math.round(process.uptime()),
    version: process.env.npm_package_version ?? '1.0.0',
    time: new Date().toISOString(),
    clientIp: req.ip,
  };
  // Always 200 so Render's health check passes while Mongo reconnects; `status` tells the truth.
  res.json(body);
});
