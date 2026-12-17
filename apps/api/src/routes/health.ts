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
  // ?proxy=1: the X-Forwarded-For chain, to count the proxy hops for TRUST_PROXY. It only shows
  // the caller's own IP and the proxies' addresses.
  if (req.query.proxy === '1') {
    const xff = req.headers['x-forwarded-for'];
    body.forwardedFor = (Array.isArray(xff) ? xff.join(',') : (xff ?? ''))
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    body.trustProxy = Number(req.app.get('trust proxy'));
  }
  // Always 200 so Render's health check passes while Mongo reconnects; `status` tells the truth.
  res.json(body);
});
