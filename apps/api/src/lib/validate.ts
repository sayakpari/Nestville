import type { z } from 'zod';

/** Parses input with a shared Zod schema; a ZodError becomes a 422 in the error handler. */
export const parse = <S extends z.ZodType>(schema: S, data: unknown): z.output<S> =>
  schema.parse(data);
