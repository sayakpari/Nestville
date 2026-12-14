// Deterministic env for tests (never real secrets).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= 'test-access-secret-at-least-32-characters-long';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-at-least-32-characters-long';
process.env.CLIENT_URL ??= 'http://localhost:5173';
