import { Suspense, lazy, useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FaList, FaMapMarkedAlt, FaSlidersH } from 'react-icons/fa';
import { SEARCH_SORTS, type SearchSort } from '@nestville/shared';
import CardGrid, { CardSkeletons } from '../components/CardGrid';
import FilterPanel from '../components/search/FilterPanel';
import InstitutionAutocomplete from '../components/InstitutionAutocomplete';
import { useSearch } from '../hooks/useProperties';
import { useInstitutions } from '../hooks/useInstitutions';
import {
  countFilters,
  readSearchState,
  toApiQuery,
  writeSearchState,
  type SearchState,
} from '../lib/searchParams';
import { formatKm } from '../lib/format';

const SearchMap = lazy(() => import('../components/map/SearchMap'));

const EMPTY: SearchState = { amenities: [], security: [] };

export default function SearchPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const state = readSearchState(params);
  const hasOrigin = Boolean(state.near || (state.lat && state.lng));
  const query = toApiQuery({ ...state, sort: state.sort ?? (hasOrigin ? 'distance' : 'newest') });
  const { data, isPending, isError, isPlaceholderData, refetch } = useSearch(query);
  const { data: institutions = [] } = useInstitutions();
  const nearInst = institutions.find((i) => i.id === state.near);
  const nearLabel = nearInst?.shortName ?? state.nearLabel;
  const filterCount = countFilters(state);
  const sortId = useId();
  const [sheetOpen, setSheetOpen] = useState(false);

  const update = (next: SearchState, opts: { replace?: boolean } = {}) =>
    setParams(writeSearchState(next), { replace: opts.replace ?? false });

  // Where to search (college/office and/or locality), editable on this page too.
  const [placeText, setPlaceText] = useState(state.q ?? '');
  const [pendingInst, setPendingInst] = useState<
    { id: string; shortName: string } | null | undefined
  >(undefined);
  const onWhereSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const inst =
      pendingInst === undefined
        ? state.near
          ? { id: state.near, shortName: nearLabel ?? '' }
          : null
        : pendingInst;
    update({
      ...state,
      near: inst?.id,
      nearLabel: inst?.shortName,
      lat: undefined,
      lng: undefined,
      q: placeText.trim() || undefined,
      sort: inst ? state.sort : state.sort === 'distance' ? undefined : state.sort,
      page: undefined,
    });
  };

  const page = Number(state.page ?? '1');
  const summary = data
    ? hasOrigin
      ? t('search.summaryNear', {
          count: data.total,
          km: formatKm(Number(state.maxDistanceKm ?? 5)),
          place: nearLabel ?? data.origin?.label ?? '',
        })
      : state.q
        ? t('search.summaryQuery', { count: data.total, q: state.q })
        : t('search.summaryAll', { count: data.total })
    : '';

  // Move focus to the results heading after paging, so keyboard users land on the new list.
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const lastPage = useRef(page);
  useEffect(() => {
    if (lastPage.current !== page) {
      lastPage.current = page;
      resultsRef.current?.focus();
    }
  }, [page]);

  return (
    <div className="bg-purple-50/40">
      <div className="border-b border-purple-100 bg-white">
        <form
          onSubmit={onWhereSubmit}
          role="search"
          aria-label={t('search.whereLabel')}
          className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 md:flex-row md:items-end"
        >
          <div className="flex-1">
            <InstitutionAutocomplete
              key={`${state.near ?? 'none'}-${nearInst ? 'ready' : 'loading'}`}
              label={t('search.near')}
              placeholder={t('hero.orgPlaceholder')}
              labelClassName="mb-1 block text-sm font-medium text-gray-700"
              inputClassName="min-h-11 w-full rounded-lg border border-gray-300 px-3 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
              initialText={nearInst?.name ?? ''}
              onSelect={(i) => setPendingInst(i ? { id: i.id, shortName: i.shortName } : null)}
            />
          </div>
          <div className="flex-1">
            <label htmlFor="search-place" className="mb-1 block text-sm font-medium text-gray-700">
              {t('search.place')}
            </label>
            <input
              id="search-place"
              value={placeText}
              onChange={(e) => setPlaceText(e.target.value)}
              placeholder={t('hero.placePlaceholder')}
              maxLength={60}
              className="min-h-11 w-full rounded-lg border border-gray-300 px-3 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
          <button
            type="submit"
            className="min-h-11 rounded-full bg-purple-600 px-6 font-semibold text-white hover:bg-purple-700"
          >
            {t('hero.submit')}
          </button>
        </form>
      </div>

      <div className="mx-auto flex max-w-7xl gap-8 px-4 py-6 sm:px-6">
        <aside className="hidden w-64 shrink-0 lg:block" aria-labelledby="filters-title">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl bg-white p-5 shadow">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="filters-title" className="text-lg font-bold text-purple-700">
                {t('filters.title')}
              </h2>
              {filterCount > 0 && (
                <button
                  type="button"
                  className="min-h-11 text-sm font-medium text-purple-700 underline"
                  onClick={() =>
                    update({
                      ...EMPTY,
                      near: state.near,
                      nearLabel: state.nearLabel,
                      q: state.q,
                      lat: state.lat,
                      lng: state.lng,
                      sort: state.sort,
                      view: state.view,
                    })
                  }
                >
                  {t('filters.clear')}
                </button>
              )}
            </div>
            <FilterPanel value={state} onChange={(next) => update(next)} hasOrigin={hasOrigin} />
          </div>
        </aside>

        <section className="min-w-0 flex-1" aria-labelledby="results-title">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h1
              id="results-title"
              ref={resultsRef}
              tabIndex={-1}
              className="mr-auto text-xl font-bold text-purple-700 focus:outline-none sm:text-2xl"
              aria-live="polite"
            >
              {isPending ? t('common.loading') : summary}
            </h1>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="flex min-h-11 items-center gap-2 rounded-full border-2 border-purple-500 px-4 text-sm font-medium text-purple-700 lg:hidden"
            >
              <FaSlidersH aria-hidden /> {t('filters.title')}
              {filterCount > 0 && ` (${filterCount})`}
            </button>
            <label htmlFor={sortId} className="sr-only">
              {t('search.sortBy')}
            </label>
            <select
              id={sortId}
              value={state.sort ?? (hasOrigin ? 'distance' : 'newest')}
              onChange={(e) =>
                update({ ...state, sort: e.target.value as SearchSort, page: undefined })
              }
              className="min-h-11 rounded-full border border-gray-300 bg-white px-4 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              {SEARCH_SORTS.filter((s) => s !== 'distance' || hasOrigin).map((s) => (
                <option key={s} value={s}>
                  {t(`sort.${s}`)}
                </option>
              ))}
            </select>
            <div
              className="flex overflow-hidden rounded-full border border-purple-500"
              role="group"
              aria-label={t('search.view')}
            >
              {(['list', 'map'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={state.view === v}
                  onClick={() => update({ ...state, view: v }, { replace: true })}
                  className={`flex min-h-11 items-center gap-2 px-4 text-sm font-medium ${state.view === v ? 'bg-purple-600 text-white' : 'bg-white text-purple-700'}`}
                >
                  {v === 'list' ? <FaList aria-hidden /> : <FaMapMarkedAlt aria-hidden />}
                  {t(`search.${v}`)}
                </button>
              ))}
            </div>
          </div>

          {isPending ? (
            <CardSkeletons count={6} />
          ) : isError ? (
            <div role="alert" className="rounded-lg bg-red-50 p-6 text-center text-red-800">
              {t('common.loadError')}{' '}
              <button
                type="button"
                onClick={() => void refetch()}
                className="min-h-11 font-semibold underline"
              >
                {t('common.retry')}
              </button>
            </div>
          ) : data.items.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center shadow">
              <p className="text-lg font-semibold text-gray-900">{t('search.emptyTitle')}</p>
              <p className="mt-2 text-gray-600">
                {t(hasOrigin ? 'search.emptyNear' : 'search.emptyText')}
              </p>
              {filterCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    update({
                      ...EMPTY,
                      near: state.near,
                      nearLabel: state.nearLabel,
                      q: state.q,
                      view: state.view,
                    })
                  }
                  className="mt-4 min-h-11 rounded-full bg-purple-600 px-6 font-semibold text-white hover:bg-purple-700"
                >
                  {t('filters.clear')}
                </button>
              )}
            </div>
          ) : (
            <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
              {state.view === 'map' ? (
                <Suspense
                  fallback={<div className="h-[70vh] animate-pulse rounded-2xl bg-purple-100" />}
                >
                  <SearchMap
                    items={data.items}
                    origin={data.origin}
                    radiusKm={hasOrigin ? Number(state.maxDistanceKm ?? 5) : undefined}
                    near={state.near}
                  />
                </Suspense>
              ) : (
                <>
                  <h2 className="sr-only">{t('search.results')}</h2>
                  <CardGrid items={data.items} near={state.near} cols={3} />
                </>
              )}
              {data.pages > 1 && (
                <nav
                  className="mt-8 flex items-center justify-center gap-4"
                  aria-label={t('search.pagination')}
                >
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() =>
                      update({ ...state, page: page - 1 > 1 ? String(page - 1) : undefined })
                    }
                    className="min-h-11 rounded-full border-2 border-purple-500 px-5 font-medium text-purple-700 disabled:opacity-40"
                  >
                    {t('search.prev')}
                  </button>
                  <span className="text-sm text-gray-700">
                    {t('search.pageOf', { page, pages: data.pages })}
                  </span>
                  <button
                    type="button"
                    disabled={page >= data.pages}
                    onClick={() => update({ ...state, page: String(page + 1) })}
                    className="min-h-11 rounded-full border-2 border-purple-500 px-5 font-medium text-purple-700 disabled:opacity-40"
                  >
                    {t('search.next')}
                  </button>
                </nav>
              )}
            </div>
          )}
        </section>
      </div>

      {sheetOpen && (
        <FilterSheet
          initial={state}
          hasOrigin={hasOrigin}
          onClose={() => setSheetOpen(false)}
          onApply={(next) => {
            update(next);
            setSheetOpen(false);
          }}
        />
      )}
    </div>
  );
}

/** Mobile bottom sheet: edits a copy of the filters and applies them together. */
function FilterSheet({
  initial,
  hasOrigin,
  onClose,
  onApply,
}: {
  initial: SearchState;
  hasOrigin: boolean;
  onClose: () => void;
  onApply: (s: SearchState) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(initial);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && typeof d.showModal === 'function' && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="sheet-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 flex max-h-[88vh] w-full max-w-none flex-col rounded-t-2xl bg-white p-0 shadow-2xl backdrop:bg-black/50 lg:hidden"
      open={
        typeof HTMLDialogElement === 'undefined' ||
        typeof HTMLDialogElement.prototype.showModal !== 'function'
          ? true
          : undefined
      }
    >
      <div className="flex items-center justify-between border-b px-5 py-3">
        <h2 id="sheet-title" className="text-lg font-bold text-purple-700">
          {t('filters.title')}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="h-11 w-11 rounded-full text-2xl text-gray-600"
          aria-label={t('common.close')}
        >
          ×
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <FilterPanel value={draft} onChange={setDraft} hasOrigin={hasOrigin} />
      </div>
      <div className="flex gap-3 border-t px-5 py-3">
        <button
          type="button"
          onClick={() =>
            setDraft({
              ...EMPTY,
              near: draft.near,
              nearLabel: draft.nearLabel,
              q: draft.q,
              sort: draft.sort,
              view: draft.view,
            })
          }
          className="min-h-11 flex-1 rounded-full border-2 border-purple-500 font-medium text-purple-700"
        >
          {t('filters.clear')}
        </button>
        <button
          type="button"
          onClick={() => onApply(draft)}
          className="min-h-11 flex-1 rounded-full bg-purple-600 font-semibold text-white"
        >
          {t('filters.show')}
        </button>
      </div>
    </dialog>
  );
}
