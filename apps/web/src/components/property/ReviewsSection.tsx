import { useId, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { FaStar } from 'react-icons/fa';
import type { PropertyDetail, Review } from '@nestville/shared';
import { api, ApiError } from '../../lib/api';
import { formatDate } from '../../lib/format';

function Stars({ value, label }: { value: number; label: string }) {
  return (
    <span className="inline-flex text-yellow-500" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <FaStar key={n} className={n <= Math.round(value) ? '' : 'text-gray-300'} aria-hidden />
      ))}
    </span>
  );
}

/** Reviews from tenants with a signed agreement, plus the form for an eligible tenant. */
export default function ReviewsSection({ p, className }: { p: PropertyDetail; className: string }) {
  const { t } = useTranslation();
  const [limit, setLimit] = useState(6);
  const { data } = useQuery({
    queryKey: ['reviews', p.id, limit],
    queryFn: () =>
      api<{ items: Review[]; total: number }>(`/properties/${p.id}/reviews`, { query: { limit } }),
  });
  return (
    <section className={className} aria-labelledby="reviews-h">
      <h2
        id="reviews-h"
        className="mb-2 flex flex-wrap items-center gap-3 text-xl font-bold text-purple-700"
      >
        {t('reviews.title')}
        {p.ratingCount > 0 && (
          <span className="flex items-center gap-2 text-base font-semibold text-gray-800">
            <Stars value={p.ratingAvg} label={t('reviews.outOf5', { n: p.ratingAvg.toFixed(1) })} />
            {p.ratingAvg.toFixed(1)} · {t('property.reviews', { count: p.ratingCount })}
          </span>
        )}
      </h2>
      <p className="mb-4 text-sm text-gray-600">{t('reviews.onlyTenants')}</p>
      {p.viewer.canReview && <ReviewForm propertyId={p.id} />}
      {data && data.items.length === 0 && <p className="text-gray-700">{t('reviews.none')}</p>}
      <ul className="grid gap-4 sm:grid-cols-2" role="list">
        {data?.items.map((r) => (
          <li key={r.id} className="rounded-xl border border-gray-100 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-gray-900">{r.tenant.name}</span>
              <span className="text-xs text-gray-600">{formatDate(r.createdAt)}</span>
            </div>
            <Stars value={r.rating} label={t('reviews.outOf5', { n: r.rating })} />
            <p className="mt-2 whitespace-pre-wrap text-gray-800">{r.text}</p>
          </li>
        ))}
      </ul>
      {data && data.total > data.items.length && (
        <button
          type="button"
          onClick={() => setLimit((l) => Math.min(20, l + 6))}
          className="mt-4 min-h-11 rounded-full border-2 border-purple-500 px-5 font-semibold text-purple-700 hover:bg-purple-50"
        >
          {t('reviews.more')}
        </button>
      )}
    </section>
  );
}

function ReviewForm({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const id = useId();
  const m = useMutation({
    mutationFn: () =>
      api<Review>(`/properties/${propertyId}/reviews`, {
        method: 'POST',
        body: { rating, text: text.trim() },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['reviews', propertyId] });
      void qc.invalidateQueries({ queryKey: ['property', propertyId] });
    },
  });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!rating) return setError(t('reviews.pickRating'));
    if (text.trim().length < 10) return setError(t('reviews.tooShort'));
    try {
      await m.mutateAsync();
    } catch (err) {
      setError(
        err instanceof ApiError ? (err.fields[0]?.message ?? err.message) : t('common.loadError'),
      );
    }
  };
  if (m.isSuccess)
    return (
      <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-green-800">
        {t('reviews.thanks')}
      </p>
    );
  return (
    <form
      onSubmit={(e) => void submit(e)}
      noValidate
      className="mb-6 space-y-3 rounded-xl bg-purple-50 p-4"
    >
      <fieldset>
        <legend className="font-semibold text-gray-900">{t('reviews.yourRating')}</legend>
        <div className="mt-1 flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className="cursor-pointer rounded p-1 focus-within:ring-2 focus-within:ring-purple-500"
            >
              <input
                type="radio"
                name="rating"
                value={n}
                checked={rating === n}
                onChange={() => setRating(n)}
                className="sr-only"
              />
              <FaStar
                className={`h-8 w-8 ${n <= rating ? 'text-yellow-500' : 'text-gray-300'}`}
                aria-hidden
              />
              <span className="sr-only">{t('reviews.stars', { count: n })}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor={id} className="font-semibold text-gray-900">
          {t('reviews.yourReview')}
        </label>
        <textarea
          id={id}
          rows={4}
          maxLength={1500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={m.isPending}
        className="min-h-11 rounded-full bg-purple-500 px-5 font-semibold text-white hover:bg-purple-600 disabled:opacity-60"
      >
        {t('reviews.post')}
      </button>
    </form>
  );
}
