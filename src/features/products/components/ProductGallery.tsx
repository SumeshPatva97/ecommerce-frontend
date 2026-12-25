import { ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Media } from '@/components/ui/Media';
import { cn } from '@/lib/cn';

import type { ProductImage } from '../types';
import { altFor, arrowStep, roundButton, useSwipe } from './galleryControls';
import { ProductLightbox } from './ProductLightbox';

type Props = { images: ProductImage[]; productName: string };

/**
 * Product images: one large image, thumbnails beside it on desktop, Previous / Next everywhere.
 * The left and right arrow keys move between images while the focus is in the gallery, and a
 * finger swipes between them on a touch screen. The large image opens the zoom view
 * (`ProductLightbox`). A product without images shows the placeholder of the design system. The
 * parent gives this component a `key` per variant, so a new variant starts at its first image.
 */
export function ProductGallery({ images, productName }: Props) {
  const [index, setIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const count = images.length;
  const current = images[Math.min(index, Math.max(0, count - 1))];

  const go = (delta: number): void => setIndex((value) => (value + delta + count) % count);
  const swipe = useSwipe({ onNext: () => go(1), onPrevious: () => go(-1), enabled: count > 1 });

  // A native listener on the gallery: every control inside it (image, arrows, thumbnails) takes
  // the arrow keys, and the zoom view, rendered beside it, handles its own.
  useEffect(() => {
    const root = rootRef.current;
    if (root === null || count < 2) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      const step = arrowStep(event);
      if (step === 0) return;
      event.preventDefault();
      setIndex((value) => (value + step + count) % count);
    };
    root.addEventListener('keydown', onKeyDown);
    return () => root.removeEventListener('keydown', onKeyDown);
  }, [count]);

  if (current === undefined) {
    return <Media src={null} alt={`${productName} – image not available yet`} priority />;
  }

  const position = Math.min(index, count - 1);
  const alt = altFor(current, productName, position);

  return (
    <>
      <div ref={rootRef} className="grid gap-3 xl:grid-cols-[84px_minmax(0,1fr)] xl:items-start">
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
        <div
          {...swipe.handlers}
          className={cn('relative touch-pan-y', count <= 1 && 'xl:col-span-2')}
        >
          <button
            ref={openerRef}
            type="button"
            aria-haspopup="dialog"
            aria-label={`Open the zoom view: ${alt}`}
            onClick={() => {
              if (!swipe.consumeClick()) setViewerOpen(true);
            }}
            className="block w-full cursor-zoom-in rounded-sm"
          >
            <Media src={current.url} alt={alt} sizes="(min-width: 1280px) 50vw, 100vw" priority />
            <span
              aria-hidden="true"
              className="absolute bottom-3 right-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink-900 shadow-1"
            >
              <ZoomIn className="h-5 w-5" />
            </span>
          </button>
          {count > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                aria-keyshortcuts="ArrowLeft"
                onClick={() => go(-1)}
                className={cn(roundButton, 'absolute left-2 top-1/2 -translate-y-1/2')}
              >
                <ChevronLeft aria-hidden="true" className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                aria-keyshortcuts="ArrowRight"
                onClick={() => go(1)}
                className={cn(roundButton, 'absolute right-2 top-1/2 -translate-y-1/2')}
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
      {viewerOpen && (
        <ProductLightbox
          images={images}
          index={position}
          productName={productName}
          onStep={go}
          onClose={() => setViewerOpen(false)}
          returnFocusRef={openerRef}
        />
      )}
    </>
  );
}
