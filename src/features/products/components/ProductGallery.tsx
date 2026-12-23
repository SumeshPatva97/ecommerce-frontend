import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { Media } from '@/components/ui/Media';
import { cn } from '@/lib/cn';

import type { ProductImage } from '../types';

type Props = { images: ProductImage[]; productName: string };

const round =
  'inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink-900 shadow-1 hover:bg-wine-50';

function altFor(image: ProductImage, productName: string, index: number): string {
  return image.altText?.trim() || `${productName} – view ${index + 1}`;
}

/**
 * Product images: one large image, thumbnails beside it on desktop, Previous / Next everywhere.
 * A product without images shows the placeholder of the design system. The parent gives this
 * component a `key` per variant, so a new variant starts at its first image.
 */
export function ProductGallery({ images, productName }: Props) {
  const [index, setIndex] = useState(0);
  const count = images.length;
  const current = images[Math.min(index, Math.max(0, count - 1))];

  if (current === undefined) {
    return <Media src={null} alt={`${productName} – image not available yet`} priority />;
  }

  const go = (delta: number): void => setIndex((value) => (value + delta + count) % count);
  const position = Math.min(index, count - 1);

  return (
    <div className="grid gap-3 xl:grid-cols-[84px_minmax(0,1fr)] xl:items-start">
      {count > 1 && (
        <ul aria-label="Product images" className="hidden flex-col gap-2 xl:flex">
          {images.map((image, i) => (
            <li key={image.id}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show image ${i + 1} of ${count}`}
                aria-current={i === position ? 'true' : undefined}
                className={cn(
                  'block w-[84px] rounded-sm border border-line-200',
                  i === position && 'border-wine-700 ring-1 ring-wine-700',
                )}
              >
                <Media src={image.thumbUrl} alt="" ratio="1/1" sizes="84px" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={cn('relative', count <= 1 && 'xl:col-span-2')}>
        <a
          href={current.zoomUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Open the full-size image in a new tab"
        >
          <Media
            src={current.url}
            alt={altFor(current, productName, position)}
            sizes="(min-width: 1280px) 50vw, 100vw"
            priority
          />
        </a>
        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={() => go(-1)}
              className={cn(round, 'absolute left-2 top-1/2 -translate-y-1/2')}
            >
              <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={() => go(1)}
              className={cn(round, 'absolute right-2 top-1/2 -translate-y-1/2')}
            >
              <ChevronRight aria-hidden="true" className="h-5 w-5" />
            </button>
            <span
              aria-live="polite"
              className="absolute bottom-3 left-3 rounded-full bg-white px-2 py-0.5 text-xs tabular-nums"
            >
              {position + 1} / {count}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
