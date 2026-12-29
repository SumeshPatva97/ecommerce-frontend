import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';

import { cn } from '@/lib/cn';

import type { ProductImage } from '../types';
import { altFor, arrowStep, roundButton, useSwipe } from './galleryControls';

type Props = {
  images: ProductImage[];
  /** The image shown, a valid index of `images`. */
  index: number;
  productName: string;
  onStep: (delta: number) => void;
  onClose: () => void;
  /** Gets the focus back when the viewer closes (Safari does not focus a clicked button). */
  returnFocusRef: RefObject<HTMLElement | null>;
};

type View = { scale: number; x: number; y: number };
type Point = { x: number; y: number };

const UNZOOMED: View = { scale: 1, x: 0, y: 0 };
const TAP_SCALE = 2.5;
const MAX_SCALE = 4;
/** A finger that moves further than this (CSS px) drags or pinches; it did not tap. */
const TAP_SLOP = 8;

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

type StageProps = {
  image: ProductImage;
  alt: string;
  canSwipe: boolean;
  onNext: () => void;
  onPrevious: () => void;
};

/**
 * The large image of the zoom view. A tap or click zooms in on that point and the next one zooms
 * out; Enter or Space on the focused image does the same. Zoomed in, the image follows the mouse,
 * or is dragged with a finger; two fingers pinch between 1× and 4×. Not zoomed, a swipe moves to
 * the next or previous image.
 */
function ZoomStage({ image, alt, canSwipe, onNext, onPrevious }: StageProps) {
  const stageRef = useRef<HTMLButtonElement>(null);
  // The zoom belongs to one image: moving to another starts unzoomed. (The stage is not keyed per
  // image, so the swipe that moves on and the click that may follow it meet the same stage.)
  const [zoom, setZoom] = useState<{ id: string; view: View }>({ id: image.id, view: UNZOOMED });
  const view = zoom.id === image.id ? zoom.view : UNZOOMED;
  const setView = (change: View | ((current: View) => View)): void =>
    setZoom((state) => {
      const current = state.id === image.id ? state.view : UNZOOMED;
      return { id: image.id, view: typeof change === 'function' ? change(current) : change };
    });
  const [gesturing, setGesturing] = useState(false);
  const fingers = useRef(new Map<number, Point>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const firstDown = useRef<Point | null>(null);
  const moved = useRef(false);
  const zoomed = view.scale > 1;
  const swipe = useSwipe({ onNext, onPrevious, enabled: canSwipe && !zoomed });

  /** Keeps the zoomed image covering the stage: no empty band shows at an edge. */
  const fit = (next: View): View => {
    const box = stageRef.current?.getBoundingClientRect();
    const maxX = box === undefined ? 0 : ((next.scale - 1) * box.width) / 2;
    const maxY = box === undefined ? 0 : ((next.scale - 1) * box.height) / 2;
    return {
      scale: next.scale,
      x: Math.max(-maxX, Math.min(maxX, next.x)),
      y: Math.max(-maxY, Math.min(maxY, next.y)),
    };
  };

  /** Scale to `scale` so the image point under (clientX, clientY) stays where it is. */
  const zoomAt = (scale: number, clientX: number, clientY: number): View => {
    const box = stageRef.current?.getBoundingClientRect();
    if (scale <= 1 || box === undefined) return UNZOOMED;
    const px = clientX - (box.left + box.width / 2);
    const py = clientY - (box.top + box.height / 2);
    return fit({ scale, x: px * (1 - scale), y: py * (1 - scale) });
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>): void => {
    swipe.handlers.onPointerDown(event);
    if (event.pointerType === 'mouse') return;
    const point = { x: event.clientX, y: event.clientY };
    if (event.isPrimary) fingers.current.clear();
    fingers.current.set(event.pointerId, point);
    if (fingers.current.size === 1) {
      firstDown.current = point;
      moved.current = false;
    }
    if (fingers.current.size === 2) {
      const [a, b] = [...fingers.current.values()] as [Point, Point];
      pinch.current = { distance: Math.max(1, distance(a, b)), scale: view.scale };
      moved.current = true;
    }
    setGesturing(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>): void => {
    if (event.pointerType === 'mouse') {
      // Zoomed in with a mouse, the image follows the pointer: the right edge under the right edge.
      if (zoomed) setView(zoomAt(view.scale, event.clientX, event.clientY));
      return;
    }
    const previous = fingers.current.get(event.pointerId);
    if (previous === undefined) return;
    const point = { x: event.clientX, y: event.clientY };
    fingers.current.set(event.pointerId, point);
    if (firstDown.current !== null && distance(point, firstDown.current) > TAP_SLOP) {
      moved.current = true;
    }

    if (fingers.current.size >= 2 && pinch.current !== null) {
      const [a, b] = [...fingers.current.values()] as [Point, Point];
      const scale = Math.min(
        MAX_SCALE,
        Math.max(1, (pinch.current.scale * distance(a, b)) / pinch.current.distance),
      );
      setView(zoomAt(scale, (a.x + b.x) / 2, (a.y + b.y) / 2));
      return;
    }
    if (zoomed) {
      const dx = point.x - previous.x;
      const dy = point.y - previous.y;
      setView((current) => fit({ ...current, x: current.x + dx, y: current.y + dy }));
    }
  };

  const onPointerEnd = (event: PointerEvent<HTMLButtonElement>, completed: boolean): void => {
    if (completed) swipe.handlers.onPointerUp(event);
    else swipe.handlers.onPointerCancel(event);
    if (event.pointerType === 'mouse') return;
    fingers.current.delete(event.pointerId);
    if (fingers.current.size < 2 && pinch.current !== null) {
      pinch.current = null;
      // A pinch that ends just above 1× snaps back to the whole image.
      setView((current) => (current.scale < 1.05 ? UNZOOMED : current));
    }
    if (fingers.current.size === 0) setGesturing(false);
  };

  const onClick = (event: MouseEvent<HTMLButtonElement>): void => {
    const afterGesture = swipe.consumeClick() || moved.current;
    moved.current = false;
    if (afterGesture) return;
    if (zoomed) setView(UNZOOMED);
    // `detail` is 0 for a click made with the keyboard: zoom in on the middle.
    else if (event.detail === 0) setView({ scale: TAP_SCALE, x: 0, y: 0 });
    else setView(zoomAt(TAP_SCALE, event.clientX, event.clientY));
  };

  const Icon = zoomed ? ZoomOut : ZoomIn;

  return (
    <button
      ref={stageRef}
      type="button"
      aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => onPointerEnd(event, true)}
      onPointerCancel={(event) => onPointerEnd(event, false)}
      className={cn(
        'relative block h-full w-full touch-none select-none overflow-hidden bg-white',
        zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in',
      )}
    >
      <img
        src={image.zoomUrl}
        alt={alt}
        draggable={false}
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        className={cn(
          'pointer-events-none h-full w-full object-contain',
          !gesturing && 'motion-safe:transition-transform motion-safe:duration-200',
        )}
      />
      <span
        aria-hidden="true"
        className="absolute bottom-3 right-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink-900 shadow-1"
      >
        <Icon className="h-5 w-5" />
      </span>
    </button>
  );
}

/**
 * The zoom view: a full-screen modal dialog (the native one, so the page behind is inert and the
 * focus stays inside). Escape or the close button closes it and the focus goes back to the image
 * that opened it; the left and right arrows move between images here too.
 */
export function ProductLightbox({
  images,
  index,
  productName,
  onStep,
  onClose,
  returnFocusRef,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const count = images.length;
  const current = images[index];

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    const returnTo =
      returnFocusRef.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    if (!dialog.open) dialog.showModal();
    closeRef.current?.focus();
    // The page behind a modal dialog must not scroll.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      // No `dialog.close()` here: leaving the page takes the dialog away anyway, and the browser's
      // late "close" event would shut the view again when StrictMode runs this effect twice.
      returnTo?.focus();
    };
  }, [returnFocusRef]);

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>): void => {
    if (event.key === 'Escape') {
      // Handled here rather than by the browser's own "cancel", so it works the same everywhere.
      event.preventDefault();
      onClose();
      return;
    }
    const step = arrowStep(event.nativeEvent);
    if (step === 0 || count < 2) return;
    event.preventDefault();
    onStep(step);
  };

  if (current === undefined) return null;

  return (
    <dialog
      ref={ref}
      aria-label={`${productName} – zoom view`}
      onKeyDown={onKeyDown}
      // A close request without a key (the Android back gesture) closes the dialog itself.
      onClose={onClose}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-white p-0 text-ink-900 backdrop:bg-ink-900/45"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line-200 px-4 py-2">
          <p aria-live="polite" className="text-sm tabular-nums">
            Image {index + 1} of {count}
          </p>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close zoom view"
            onClick={onClose}
            className={roundButton}
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <div className="relative min-h-0 flex-1">
          <ZoomStage
            image={current}
            alt={altFor(current, productName, index)}
            canSwipe={count > 1}
            onNext={() => onStep(1)}
            onPrevious={() => onStep(-1)}
          />
          {count > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                aria-keyshortcuts="ArrowLeft"
                onClick={() => onStep(-1)}
                className={cn(roundButton, 'absolute left-3 top-1/2 -translate-y-1/2')}
              >
                <ChevronLeft aria-hidden="true" className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                aria-keyshortcuts="ArrowRight"
                onClick={() => onStep(1)}
                className={cn(roundButton, 'absolute right-3 top-1/2 -translate-y-1/2')}
              >
                <ChevronRight aria-hidden="true" className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
        <p className="border-t border-line-200 px-4 py-2 text-center text-xs text-ink-600">
          Tap or click the image to zoom in and out. On a phone, pinch to zoom and drag to look
          around.
        </p>
      </div>
    </dialog>
  );
}
