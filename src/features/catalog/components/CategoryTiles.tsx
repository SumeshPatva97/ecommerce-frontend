import { Link } from 'react-router';

import { Media } from '@/components/ui/Media';

import type { CategoryNode } from '../types';

/** "Shop by category": the top-level categories as round tiles. */
export function CategoryTiles({ categories }: { categories: CategoryNode[] }) {
  return (
    <ul className="grid grid-cols-4 gap-x-3 gap-y-4 md:grid-cols-8 md:gap-4 xl:gap-6">
      {categories.map((category) => (
        <li key={category.id}>
          <Link
            to={`/c/${category.slug}`}
            className="flex flex-col items-center gap-2 text-center text-[13px] leading-tight text-ink-900 no-underline hover:text-wine-700 xl:text-sm"
          >
            <Media
              src={category.image?.url}
              alt=""
              ratio="1/1"
              rounded="full"
              className="border border-gold-500"
            />
            <span>{category.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
