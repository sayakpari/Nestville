import { get, useFormContext } from 'react-hook-form';
import type { WizardValues } from './model';

export const inputCls =
  'mt-1 block min-h-11 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:bg-gray-100';
export const labelCls = 'block text-sm font-medium text-gray-800';

export const toNumber = (v: unknown) =>
  v === '' || v === null || v === undefined ? undefined : Number(v);

export function useFieldError(name: string): string | undefined {
  const { formState } = useFormContext<WizardValues>();
  return (get(formState.errors, name) as { message?: string } | undefined)?.message;
}
