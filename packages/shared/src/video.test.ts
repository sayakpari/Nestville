import { describe, expect, it } from 'vitest';
import { videoEmbed } from './video.js';

describe('videoEmbed', () => {
  it('handles YouTube watch and short links', () => {
    expect(videoEmbed('https://www.youtube.com/watch?v=aqz-KE-bpKQ')?.embedUrl).toBe(
      'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?autoplay=1&rel=0',
    );
    expect(videoEmbed('https://youtu.be/aqz-KE-bpKQ')?.id).toBe('aqz-KE-bpKQ');
  });
  it('handles Vimeo', () => {
    expect(videoEmbed('https://vimeo.com/76979871')).toMatchObject({
      provider: 'vimeo',
      embedUrl: 'https://player.vimeo.com/video/76979871?autoplay=1&dnt=1',
    });
  });
  it('rejects anything else', () => {
    for (const bad of [
      null,
      '',
      'http://youtube.com/watch?v=aqz-KE-bpKQ',
      'https://evil.com/watch?v=abcdefg',
      'https://youtube.com/watch?v=<script>',
      'https://vimeo.com/abc',
      'javascript:alert(1)',
    ]) {
      expect(videoEmbed(bad)).toBeNull();
    }
  });
});
