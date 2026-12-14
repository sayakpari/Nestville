/**
 * Turns an accepted YouTube / Vimeo link into a privacy-friendly embed URL.
 * Returns null for anything else, so the page never embeds an arbitrary site.
 */
export interface VideoEmbed {
  provider: 'youtube' | 'vimeo';
  id: string;
  embedUrl: string;
  /** Thumbnail shown before the player loads (YouTube only). */
  thumbnailUrl: string | null;
}

const YT_WATCH =
  /^https:\/\/(?:www\.|m\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([\w-]{6,20})(?:[&#].*)?$/;
const YT_SHORT = /^https:\/\/youtu\.be\/([\w-]{6,20})(?:[?#].*)?$/;
const VIMEO = /^https:\/\/(?:www\.)?vimeo\.com\/(\d{4,12})(?:[?#].*)?$/;

export function videoEmbed(url: string | null | undefined): VideoEmbed | null {
  if (!url) return null;
  const u = url.trim();
  const yt = YT_WATCH.exec(u) ?? YT_SHORT.exec(u);
  if (yt) {
    const id = yt[1]!;
    return {
      provider: 'youtube',
      id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  }
  const vm = VIMEO.exec(u);
  if (vm) {
    return {
      provider: 'vimeo',
      id: vm[1]!,
      embedUrl: `https://player.vimeo.com/video/${vm[1]}?autoplay=1&dnt=1`,
      thumbnailUrl: null,
    };
  }
  return null;
}
