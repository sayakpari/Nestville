export interface HealthResponse {
  status: 'ok' | 'degraded';
  db: 'connected' | 'connecting' | 'disconnected';
  uptimeSeconds: number;
  version: string;
  time: string;
  /** The caller's IP as the API sees it (checks the TRUST_PROXY setting behind proxies). */
  clientIp?: string;
  /** Only with ?proxy=1: the X-Forwarded-For chain (left = original client) and the hop setting. */
  forwardedFor?: string[];
  trustProxy?: number;
}
