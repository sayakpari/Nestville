import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { videoEmbed } from '@nestville/shared';

/** Walk-through video. Shows a thumbnail first and loads the player only on click. */
export default function VideoSection({ url, title }: { url: string | null; title: string }) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(false);
  const video = videoEmbed(url);
  if (!video) return null;
  const label = t('video.play', { title });
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-gray-900">
      {playing ? (
        <iframe
          src={video.embedUrl}
          title={t('video.frameTitle', { title })}
          className="absolute inset-0 h-full w-full"
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={label}
          className="group absolute inset-0 flex h-full w-full items-center justify-center"
        >
          {video.thumbnailUrl && (
            <img
              src={video.thumbnailUrl}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-80"
            />
          )}
          <span
            className="relative flex h-16 w-16 items-center justify-center rounded-full bg-purple-600 text-2xl text-white shadow-lg group-hover:scale-110 group-focus-visible:ring-4 group-focus-visible:ring-white"
            aria-hidden
          >
            ▶
          </span>
          <span className="absolute bottom-3 left-3 rounded bg-black/70 px-2 py-1 text-xs text-white">
            {video.provider === 'youtube' ? 'YouTube' : 'Vimeo'} · {t('video.privacy')}
          </span>
        </button>
      )}
    </div>
  );
}
