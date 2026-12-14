declare module 'pannellum/build/pannellum.js';

interface PannellumViewer {
  destroy(): void;
  on(event: 'load' | 'error', cb: (arg?: unknown) => void): PannellumViewer;
}

interface Window {
  pannellum?: {
    viewer(container: HTMLElement, config: Record<string, unknown>): PannellumViewer;
  };
}
