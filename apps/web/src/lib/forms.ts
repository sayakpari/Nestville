import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from './api';

/** Copies API field errors onto the form; returns a message for anything else. */
export function applyApiError<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
): string {
  if (err instanceof ApiError) {
    for (const f of err.fields) setError(f.path as Path<T>, { type: 'server', message: f.message });
    return err.fields.length ? '' : err.message;
  }
  return 'Something went wrong. Please try again.';
}
