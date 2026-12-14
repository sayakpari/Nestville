import { useId, type ReactNode } from 'react';
import { useFormContext, useWatch, type Path } from 'react-hook-form';
import FormError from '../../components/FormError';
import { inputCls, labelCls, toNumber, useFieldError } from './fieldUtils';
import type { WizardValues } from './model';

interface FieldProps {
  name: Path<WizardValues>;
  label: string;
  hint?: string;
  className?: string;
}

export function TextField({
  name,
  label,
  hint,
  className = '',
  multiline,
  ...rest
}: FieldProps & {
  multiline?: boolean;
  placeholder?: string;
  maxLength?: number;
  type?: string;
  disabled?: boolean;
  autoComplete?: string;
}) {
  const { register } = useFormContext<WizardValues>();
  const id = useId();
  const error = useFieldError(name);
  const describedBy =
    [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          rows={5}
          className={inputCls}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          {...rest}
          {...register(name)}
        />
      ) : (
        <input
          id={id}
          className={inputCls}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          {...rest}
          {...register(name)}
        />
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-gray-600">
          {hint}
        </p>
      )}
      <FormError id={`${id}-err`} message={error} />
    </div>
  );
}

export function NumberField({
  name,
  label,
  hint,
  className = '',
  prefix,
  min = 0,
  max,
  step,
  disabled,
}: FieldProps & {
  prefix?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
}) {
  const { register } = useFormContext<WizardValues>();
  const id = useId();
  const error = useFieldError(name);
  return (
    <div className={className}>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      <div className="relative">
        {prefix && (
          <span
            className="pointer-events-none absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-gray-500"
            aria-hidden
          >
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          className={`${inputCls} ${prefix ? 'pl-7' : ''}`}
          aria-invalid={!!error}
          aria-describedby={hint ? `${id}-hint` : undefined}
          {...register(name, { setValueAs: toNumber })}
        />
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-gray-600">
          {hint}
        </p>
      )}
      <FormError message={error} />
    </div>
  );
}

export function CheckField({ name, label, hint }: FieldProps) {
  const { register } = useFormContext<WizardValues>();
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
      <input
        type="checkbox"
        className="mt-1 h-5 w-5 shrink-0 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
        {...register(name)}
      />
      <span>
        <span className="text-gray-900">{label}</span>
        {hint && <span className="block text-xs text-gray-600">{hint}</span>}
      </span>
    </label>
  );
}

/** Big selectable cards (radio group) – used for type / space / gender. */
export function ChoiceCards<T extends string>({
  name,
  legend,
  options,
  columns = 3,
}: {
  name: Path<WizardValues>;
  legend: string;
  options: { value: T; label: string; hint?: string; icon?: ReactNode }[];
  columns?: 2 | 3 | 4;
}) {
  const { register } = useFormContext<WizardValues>();
  const error = useFieldError(name);
  const cols = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4' }[columns];
  return (
    <fieldset className="mt-6">
      <legend className="font-semibold text-gray-900">{legend}</legend>
      <div className={`mt-3 grid grid-cols-2 gap-3 ${cols}`}>
        {options.map((o) => (
          <label
            key={o.value}
            className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-gray-200 p-4 text-center transition hover:border-purple-400 has-[:checked]:border-purple-600 has-[:checked]:bg-purple-50 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-purple-300"
          >
            <input type="radio" value={o.value} className="sr-only" {...register(name)} />
            {o.icon}
            <span className="font-medium text-gray-900">{o.label}</span>
            {o.hint && <span className="text-xs text-gray-600">{o.hint}</span>}
          </label>
        ))}
      </div>
      <FormError message={error} />
    </fieldset>
  );
}

/** Toggle chips over a string[] field (amenities, highlights). */
export function ChipGroup({
  name,
  legend,
  options,
  max,
  hint,
}: {
  name: 'amenities' | 'highlights';
  legend: string;
  options: { value: string; label: string }[];
  max?: number;
  hint?: string;
}) {
  const { control, setValue } = useFormContext<WizardValues>();
  const error = useFieldError(name);
  const selected = useWatch({ control, name });
  const toggle = (v: string) => {
    const next = selected.includes(v) ? selected.filter((s) => s !== v) : [...selected, v];
    if (max && next.length > max) return;
    setValue(name, next, { shouldDirty: true, shouldValidate: false });
  };
  return (
    <fieldset className="mt-6">
      <legend className="font-semibold text-gray-900">{legend}</legend>
      {hint && <p className="mt-1 text-sm text-gray-600">{hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = selected.includes(o.value);
          const blocked = !on && max !== undefined && selected.length >= max;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              disabled={blocked}
              onClick={() => toggle(o.value)}
              className={`min-h-11 rounded-full border-2 px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${on ? 'border-purple-600 bg-purple-600 text-white' : 'border-purple-300 text-purple-800 hover:border-purple-500'}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <FormError message={error} />
    </fieldset>
  );
}

export function StepHeading({ title, intro }: { title: string; intro: string }) {
  return (
    <>
      <h2 className="pr-28 text-2xl font-bold text-gray-900">{title}</h2>
      <p className="mt-2 text-gray-600">{intro}</p>
    </>
  );
}
