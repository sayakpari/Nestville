export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = httpCode(status),
    public readonly fields?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

function httpCode(status: number): string {
  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 422:
      return 'VALIDATION_ERROR';
    case 429:
      return 'TOO_MANY_REQUESTS';
    default:
      return status >= 500 ? 'INTERNAL_ERROR' : 'ERROR';
  }
}

export const notFound = (what = 'Resource') => new HttpError(404, `${what} not found`);
export const forbidden = (msg = 'You are not allowed to do this') => new HttpError(403, msg);
