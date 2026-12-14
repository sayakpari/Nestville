export interface HealthResponse {
  status: 'ok' | 'degraded';
  db: 'connected' | 'connecting' | 'disconnected';
  uptimeSeconds: number;
  version: string;
  time: string;
}
