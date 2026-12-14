import type { PropertyCard as Card } from '@nestville/shared';
import PropertyCard from './PropertyCard';

/** Legacy PgCarousel grid: 1 / 2 / 3 / 4 columns. */
export default function CardGrid({
  items,
  near,
  cols = 4,
}: {
  items: Card[];
  near?: string;
  cols?: 3 | 4;
}) {
  return (
    <ul
      className={`grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 ${cols === 4 ? 'xl:grid-cols-4' : ''}`}
      role="list"
    >
      {items.map((p, i) => (
        <li key={p.id}>
          <PropertyCard property={p} near={near} eager={i < 2} />
        </li>
      ))}
    </ul>
  );
}

export function CardSkeletons({ count = 4 }: { count?: number }) {
  return (
    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="animate-pulse overflow-hidden rounded-2xl bg-white shadow-lg">
          <div className="h-64 bg-purple-100" />
          <div className="space-y-2 p-4">
            <div className="h-4 w-3/4 rounded bg-gray-200" />
            <div className="h-3 w-1/2 rounded bg-gray-200" />
            <div className="h-3 w-2/3 rounded bg-gray-200" />
          </div>
        </li>
      ))}
    </ul>
  );
}
