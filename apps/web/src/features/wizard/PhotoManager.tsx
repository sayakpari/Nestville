import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_MEDIA_PER_PROPERTY,
  MAX_PANORAMA_BYTES,
  MAX_PHOTO_BYTES,
  MIN_PHOTOS_TO_PUBLISH,
  type MediaItem,
} from '@nestville/shared';
import { api, ApiError } from '../../lib/api';
import type { WizardMedia } from './model';

interface Props {
  propertyId: string;
  media: WizardMedia;
  onChange: (m: WizardMedia) => void;
  error?: string;
}

const mb = (n: number) => Math.round(n / 1024 / 1024);

/** Photo + 360° uploads for one listing: upload, remove, drag (or ← →) to reorder. */
export default function PhotoManager({ propertyId, media, onChange, error }: Props) {
  const { t } = useTranslation();
  const photoInput = useId();
  const tourInput = useId();
  const roomId = useId();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const [roomLabel, setRoomLabel] = useState('');
  const [dragKey, setDragKey] = useState<string | null>(null);
  const live = useRef<HTMLParagraphElement>(null);
  const total = media.photos.length + media.tour360.length;

  const upload = async (files: FileList | null, kind: 'photo' | 'tour360') => {
    if (!files?.length) return;
    setProblem('');
    let current = media;
    for (const file of Array.from(files)) {
      if (current.photos.length + current.tour360.length >= MAX_MEDIA_PER_PROPERTY) {
        setProblem(t('wizard.media.tooMany', { max: MAX_MEDIA_PER_PROPERTY }));
        break;
      }
      const limit = kind === 'tour360' ? MAX_PANORAMA_BYTES : MAX_PHOTO_BYTES;
      if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
        setProblem(t('wizard.media.badType', { name: file.name }));
        continue;
      }
      if (file.size > limit) {
        setProblem(t('wizard.media.tooBig', { name: file.name, mb: mb(limit) }));
        continue;
      }
      setBusy(t('wizard.media.uploading', { name: file.name }));
      const body = new FormData();
      body.set('kind', kind);
      if (kind === 'tour360')
        body.set('roomLabel', roomLabel.trim() || t('wizard.media.defaultRoom'));
      body.set('file', file);
      try {
        const res = await api<WizardMedia>(`/properties/${propertyId}/media`, {
          method: 'POST',
          body,
        });
        current = { photos: res.photos, tour360: res.tour360 };
        onChange(current);
      } catch (err) {
        setProblem(
          err instanceof ApiError ? `${file.name}: ${err.message}` : t('common.loadError'),
        );
      }
    }
    setBusy(null);
    if (kind === 'tour360') setRoomLabel('');
  };

  const remove = async (item: MediaItem) => {
    setBusy(t('wizard.media.removing'));
    setProblem('');
    try {
      const res = await api<WizardMedia>(
        `/properties/${propertyId}/media/${encodeURIComponent(item.key)}`,
        { method: 'DELETE' },
      );
      onChange({ photos: res.photos, tour360: res.tour360 });
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : t('common.loadError'));
    } finally {
      setBusy(null);
    }
  };

  const reorder = async (photos: MediaItem[]) => {
    const previous = media;
    onChange({ ...media, photos });
    try {
      await api(`/properties/${propertyId}/media/order`, {
        method: 'PUT',
        body: { keys: photos.map((p) => p.key) },
      });
    } catch (err) {
      onChange(previous);
      setProblem(err instanceof ApiError ? err.message : t('common.loadError'));
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= media.photos.length || from === to) return;
    const next = [...media.photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    void reorder(next);
    if (live.current) live.current.textContent = t('wizard.media.moved', { n: to + 1 });
  };

  return (
    <div className="mt-6 space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-gray-900">
            {t('wizard.media.photos')}{' '}
            <span
              className={`text-sm font-normal ${media.photos.length >= MIN_PHOTOS_TO_PUBLISH ? 'text-green-700' : 'text-gray-600'}`}
            >
              ({t('wizard.media.count', { count: media.photos.length, min: MIN_PHOTOS_TO_PUBLISH })}
              )
            </span>
          </h3>
          <label
            htmlFor={photoInput}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-purple-600 px-4 font-semibold text-white hover:bg-purple-700 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-purple-300"
          >
            {t('wizard.media.addPhotos')}
            <input
              id={photoInput}
              type="file"
              accept={ALLOWED_IMAGE_TYPES.join(',')}
              multiple
              className="sr-only"
              disabled={Boolean(busy) || total >= MAX_MEDIA_PER_PROPERTY}
              onChange={(e) => {
                void upload(e.target.files, 'photo');
                e.target.value = '';
              }}
            />
          </label>
        </div>
        <p className="mt-1 text-sm text-gray-600">
          {t('wizard.media.photoHint', { mb: mb(MAX_PHOTO_BYTES) })}
        </p>
        {media.photos.length > 0 ? (
          <ol
            className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3"
            aria-label={t('wizard.media.photos')}
          >
            {media.photos.map((p, i) => (
              <li
                key={p.key}
                draggable
                onDragStart={() => setDragKey(p.key)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  const from = media.photos.findIndex((m) => m.key === dragKey);
                  if (from >= 0) move(from, i);
                  setDragKey(null);
                }}
                className={`relative overflow-hidden rounded-lg border-2 bg-white ${dragKey === p.key ? 'border-purple-500 opacity-60' : 'border-gray-200'}`}
              >
                <img
                  src={p.url}
                  alt={t('wizard.media.photoN', { n: i + 1 })}
                  className="h-28 w-full cursor-move object-cover"
                />
                {i === 0 && (
                  <span className="absolute left-2 top-2 rounded bg-purple-600 px-2 py-0.5 text-xs font-semibold text-white">
                    {t('wizard.media.cover')}
                  </span>
                )}
                <div className="flex items-center justify-between gap-1 p-1">
                  <button
                    type="button"
                    onClick={() => move(i, i - 1)}
                    disabled={i === 0}
                    aria-label={t('wizard.media.moveLeft', { n: i + 1 })}
                    className="h-11 w-11 rounded text-lg disabled:opacity-30"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(p)}
                    className="min-h-11 rounded px-2 text-sm font-medium text-red-700 hover:bg-red-50"
                    aria-label={t('wizard.media.removeN', { n: i + 1 })}
                  >
                    {t('wizard.media.remove')}
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, i + 1)}
                    disabled={i === media.photos.length - 1}
                    aria-label={t('wizard.media.moveRight', { n: i + 1 })}
                    className="h-11 w-11 rounded text-lg disabled:opacity-30"
                  >
                    →
                  </button>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 rounded-lg border-2 border-dashed border-purple-200 p-8 text-center text-gray-600">
            {t('wizard.media.none')}
          </p>
        )}
      </div>

      <div className="rounded-lg bg-purple-50 p-4">
        <h3 className="font-semibold text-gray-900">
          {t('wizard.media.tours')}{' '}
          <span className="text-sm font-normal text-gray-600">({t('common.optional')})</span>
        </h3>
        <p className="mt-1 text-sm text-gray-600">
          {t('wizard.media.tourHint', { mb: mb(MAX_PANORAMA_BYTES) })}
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor={roomId} className="block text-sm font-medium text-gray-800">
              {t('wizard.media.roomLabel')}
            </label>
            <input
              id={roomId}
              value={roomLabel}
              onChange={(e) => setRoomLabel(e.target.value)}
              maxLength={40}
              placeholder={t('wizard.media.defaultRoom')}
              className="mt-1 min-h-11 rounded-lg border border-gray-300 px-3"
            />
          </div>
          <label
            htmlFor={tourInput}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border-2 border-purple-500 bg-white px-4 font-semibold text-purple-700 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-purple-300"
          >
            {t('wizard.media.add360')}
            <input
              id={tourInput}
              type="file"
              accept={ALLOWED_IMAGE_TYPES.join(',')}
              className="sr-only"
              disabled={Boolean(busy) || total >= MAX_MEDIA_PER_PROPERTY}
              onChange={(e) => {
                void upload(e.target.files, 'tour360');
                e.target.value = '';
              }}
            />
          </label>
        </div>
        {media.tour360.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-3" role="list">
            {media.tour360.map((m) => (
              <li key={m.key} className="w-40 overflow-hidden rounded-lg bg-white shadow">
                <img src={m.url} alt="" className="h-20 w-full object-cover" />
                <div className="flex items-center justify-between p-1 pl-2 text-sm">
                  <span className="truncate">{m.roomLabel}</span>
                  <button
                    type="button"
                    onClick={() => void remove(m)}
                    className="min-h-11 px-2 text-red-700"
                    aria-label={t('wizard.media.removeTour', { room: m.roomLabel })}
                  >
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p ref={live} className="sr-only" aria-live="polite" />
      {busy && (
        <p role="status" className="text-sm text-purple-800">
          {busy}
        </p>
      )}
      {(problem || error) && (
        <p role="alert" className="text-sm text-red-700">
          {problem || error}
        </p>
      )}
    </div>
  );
}
