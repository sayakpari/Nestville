import { useEffect, useRef, useState } from 'react';
import { FormProvider, useForm, type Path } from 'react-hook-form';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { MIN_PHOTOS_TO_PUBLISH, PROPERTY_TYPES, type PropertyType } from '@nestville/shared';
import PageLoader from '../../components/PageLoader';
import { api, ApiError } from '../../lib/api';
import { useOwnerProperty } from '../../hooks/useOwner';
import {
  STEP_COUNT,
  STEP_SCHEMAS,
  defaultValues,
  formPath,
  fromServer,
  stepOfPath,
  toPayload,
  type WizardMedia,
  type WizardValues,
} from './model';
import { Step1, Step2, Step3, Step4, Step5, Step6 } from './Steps';

interface Problem {
  path: string;
  message: string;
}

/** /owner/listings/new?type=pg and /owner/listings/:id/edit?step=3 */
export default function WizardPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const query = useOwnerProperty(id);
  if (id && query.isPending) return <PageLoader />;
  if (id && query.isError) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <p role="alert" className="text-lg text-gray-800">
          {t('wizard.loadError')}
        </p>
        <Link
          to="/owner"
          className="mt-4 inline-flex min-h-11 items-center font-semibold text-purple-700 underline"
        >
          {t('wizard.backToDashboard')}
        </Link>
      </div>
    );
  }
  const loaded = id && query.data ? fromServer(query.data) : null;
  return <Wizard key={id ?? 'new'} id={id} initial={loaded} />;
}

function Wizard({ id, initial }: { id?: string; initial: ReturnType<typeof fromServer> | null }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const typeParam = params.get('type');
  const type = (PROPERTY_TYPES as readonly string[]).includes(typeParam ?? '')
    ? (typeParam as PropertyType)
    : undefined;
  const step = Math.min(STEP_COUNT, Math.max(1, Number(params.get('step')) || 1));
  const form = useForm<WizardValues>({
    defaultValues: initial?.values ?? defaultValues(type),
    mode: 'onTouched',
  });
  const [media, setMedia] = useState<WizardMedia>(initial?.media ?? { photos: [], tour360: [] });
  const status = initial?.status ?? 'draft';
  const [saving, setSaving] = useState<null | 'next' | 'exit' | 'publish'>(null);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [message, setMessage] = useState('');
  const headingRef = useRef<HTMLDivElement>(null);
  const isPublished = status === 'live' || status === 'pending' || status === 'paused';

  // Move focus to the new step for keyboard and screen-reader users.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  const goTo = (n: number, newId = id) => {
    const next = new URLSearchParams();
    next.set('step', String(n));
    if (newId && newId !== id) {
      void navigate(`/owner/listings/${newId}/edit?${next.toString()}`, { replace: true });
    } else {
      setParams(next, { replace: false });
    }
  };

  const showProblems = (list: Problem[]) => {
    form.clearErrors();
    for (const p of list)
      form.setError(formPath(p.path) as Path<WizardValues>, { type: 'server', message: p.message });
    setProblems(list);
  };

  /** Validates one step with the publish rules; returns the problems found. */
  const validateStep = (n: number): Problem[] => {
    const payload = toPayload(form.getValues(), { draft: false });
    const result = STEP_SCHEMAS[n - 1]!.safeParse(payload);
    const list: Problem[] = result.success
      ? []
      : result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    if (n === 2 && media.photos.length < MIN_PHOTOS_TO_PUBLISH) {
      list.push({
        path: 'photos',
        message: t('wizard.media.needMore', { min: MIN_PHOTOS_TO_PUBLISH }),
      });
    }
    return list;
  };

  /** Saves the draft; creates it on the first save. Returns the listing id. */
  const save = async (): Promise<string> => {
    const body = toPayload(form.getValues(), { draft: true });
    if (!id) {
      const created = await api<{ id: string }>('/properties', { method: 'POST', body });
      void qc.invalidateQueries({ queryKey: ['owner'] });
      return created.id;
    }
    await api(`/properties/${id}`, { method: 'PATCH', body });
    void qc.invalidateQueries({ queryKey: ['owner'] });
    void qc.invalidateQueries({ queryKey: ['property', id] });
    return id;
  };

  const handleError = (err: unknown) => {
    if (err instanceof ApiError && err.fields.length)
      showProblems(err.fields.map((f) => ({ path: f.path, message: f.message })));
    else setMessage(err instanceof ApiError ? err.message : t('common.loadError'));
  };

  const onNext = async () => {
    setMessage('');
    const list = validateStep(step);
    if (list.length) return showProblems(list);
    setProblems([]);
    setSaving('next');
    try {
      const savedId = await save();
      form.reset(form.getValues());
      goTo(step + 1, savedId);
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(null);
    }
  };

  const onBack = () => {
    setProblems([]);
    form.clearErrors();
    goTo(step - 1);
  };

  const onSaveExit = async () => {
    setMessage('');
    setSaving('exit');
    try {
      await save();
      void navigate('/owner', { state: { flash: t('wizard.savedDraft') } });
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(null);
    }
  };

  const onPublish = async () => {
    setMessage('');
    // Check every step, so the owner sees everything missing at once.
    const all = [1, 2, 3, 4, 5, 6].flatMap((n) => validateStep(n));
    if (all.length) return showProblems(all);
    setSaving('publish');
    try {
      const savedId = await save();
      let flash = t('wizard.savedChanges');
      if (!isPublished) {
        const res = await api<{ status: string }>(`/properties/${savedId}/status`, {
          method: 'PATCH',
          body: { action: 'submit' },
        });
        flash = res.status === 'live' ? t('wizard.publishedLive') : t('wizard.publishedPending');
      }
      void qc.invalidateQueries({ queryKey: ['owner'] });
      void qc.invalidateQueries({ queryKey: ['search'] });
      void navigate('/owner', { state: { flash } });
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(null);
    }
  };

  const busy = saving !== null;
  const byStep = new Map<number, Problem[]>();
  for (const p of problems)
    byStep.set(stepOfPath(p.path), [...(byStep.get(stepOfPath(p.path)) ?? []), p]);
  const otherSteps = [...byStep.keys()].filter((n) => n !== step).sort();

  return (
    <div className="flex min-h-screen flex-col items-center bg-gray-100 px-4 pb-16">
      <div className="relative mt-10 w-full max-w-3xl rounded-lg bg-white p-6 shadow-md">
        <button
          type="button"
          onClick={() => void onSaveExit()}
          disabled={busy || (step === 1 && !id && !form.getValues('type'))}
          className="absolute right-4 top-4 min-h-11 rounded-lg bg-purple-500 px-4 py-2 text-white hover:bg-purple-600 disabled:opacity-60"
        >
          {saving === 'exit' ? t('common.pleaseWait') : t('wizard.saveExit')}
        </button>

        <p className="text-sm font-medium text-purple-700">
          {t('wizard.stepOf', { step, total: STEP_COUNT })}
        </p>
        <div
          className="mb-6 mr-32 mt-2 h-2 overflow-hidden rounded-full bg-purple-100"
          role="progressbar"
          aria-label={t('wizard.progress')}
          aria-valuemin={1}
          aria-valuemax={STEP_COUNT}
          aria-valuenow={step}
        >
          <div
            className="h-full rounded-full bg-purple-500 transition-all"
            style={{ width: `${(step / STEP_COUNT) * 100}%` }}
          />
        </div>

        {problems.length > 0 && (
          <div
            role="alert"
            className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <p className="font-semibold">{t('wizard.fixProblems')}</p>
            {(byStep.get(step) ?? []).length > 0 && (
              <ul className="mt-2 list-disc pl-5">
                {byStep.get(step)!.map((p) => (
                  <li key={p.path + p.message}>{p.message}</li>
                ))}
              </ul>
            )}
            {otherSteps.map((n) => (
              <p key={n} className="mt-2">
                <button
                  type="button"
                  onClick={() => goTo(n)}
                  className="min-h-11 font-semibold underline"
                >
                  {t('wizard.goToStep', {
                    step: n,
                    title: t(`wizard.step${n}.title`),
                    count: byStep.get(n)!.length,
                  })}
                </button>
              </p>
            ))}
          </div>
        )}

        <FormProvider {...form}>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void (step === STEP_COUNT ? onPublish() : onNext());
            }}
          >
            <div ref={headingRef} tabIndex={-1} className="focus:outline-none">
              {step === 1 && <Step1 />}
              {step === 2 &&
                (id ? (
                  <Step2
                    propertyId={id}
                    media={media}
                    onMedia={setMedia}
                    photoError={problems.find((p) => p.path === 'photos')?.message}
                  />
                ) : (
                  <p className="text-gray-700">{t('wizard.saveFirst')}</p>
                ))}
              {step === 3 && <Step3 />}
              {step === 4 && <Step4 />}
              {step === 5 && <Step5 />}
              {step === 6 && <Step6 media={media} />}
            </div>

            {message && (
              <p role="alert" className="mt-4 text-sm text-red-700">
                {message}
              </p>
            )}

            <div className="mt-6 flex justify-between gap-3">
              <button
                type="button"
                onClick={onBack}
                disabled={step === 1 || busy}
                className="min-h-11 rounded-lg bg-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-400 disabled:opacity-50"
              >
                {t('wizard.back')}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-11 rounded-lg bg-purple-500 px-4 py-2 font-semibold text-white hover:bg-purple-600 disabled:opacity-60"
              >
                {busy && saving !== 'exit'
                  ? t('common.pleaseWait')
                  : step < STEP_COUNT
                    ? t('wizard.next')
                    : isPublished
                      ? t('wizard.saveChanges')
                      : t('wizard.publish')}
              </button>
            </div>
          </form>
        </FormProvider>
      </div>
    </div>
  );
}
