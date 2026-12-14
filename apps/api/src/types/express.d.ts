import type { Role } from '@nestville/shared';

export interface AuthUser {
  id: string;
  role: Role;
}

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by `authenticate` when a valid access token is sent. */
    user?: AuthUser;
  }
}
