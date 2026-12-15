import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Renders its children only once the placeholder is near the viewport, so below-the-fold
 * sections (and their code) don't slow down the first paint.
 */
export default function WhenVisible({
  children,
  minHeight = 400,
}: {
  children: ReactNode;
  minHeight?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (visible || !ref.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '600px 0px' },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [visible]);
  const placeholder = <div style={{ minHeight }} aria-hidden />;
  return (
    <div ref={ref}>
      {visible ? <Suspense fallback={placeholder}>{children}</Suspense> : placeholder}
    </div>
  );
}
