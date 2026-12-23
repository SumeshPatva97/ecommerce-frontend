import { Link } from 'react-router';

import { Media } from '@/components/ui/Media';

import type { CollectionSummary } from '../types';

export function CollectionTiles({ collections }: { collections: CollectionSummary[] }) {
  return (
    <ul className="grid snap-x snap-mandatory auto-cols-[80%] grid-flow-col gap-4 overflow-x-auto pb-2 md:grid-flow-row md:auto-cols-auto md:grid-cols-3 md:gap-6 md:overflow-visible">
      {collections.map((collection) => (
        <li key={collection.id} className="snap-start">
          <Link
            to={`/collections/${collection.slug}`}
            className="relative block text-ink-900 no-underline"
          >
            <Media src={collection.heroImage?.url} alt="" />
            <span className="absolute inset-x-4 bottom-4 block bg-white p-4 text-center">
              <span className="block text-xs font-medium uppercase tracking-eyebrow text-gold-700">
                Collection
              </span>
              <span className="my-0.5 block font-display text-2xl font-semibold">
                {collection.name}
              </span>
              {collection.description && (
                <span className="block text-sm text-ink-600">{collection.description}</span>
              )}
              <span className="mt-1 block text-[13px] uppercase tracking-[0.08em] text-wine-700">
                Explore
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
