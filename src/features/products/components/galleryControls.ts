import { useRef, type PointerEvent as ReactPointerEvent } from 'react';

import type { ProductImage } from '../types';

/** Round 44 px control of the gallery and the zoom view (Previous, Next, Close). */
export const roundButton =
  'inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink-900 shadow-1 hover:bg-wine-50';

export function altFor(image: ProductImage, productName: string, index: number): string {
  return image.altText?.trim() || `${productName} – view ${index + 1}`;
}

const FORM_FIELDS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);

/**
 * -1 for the left arrow, 1 for the right arrow, 0 for anything else. A key held with a modifier is
 * left to the browser (Alt + Left is "Back"), and so is a key typed into a form field.
 */
export function arrowStep(event: KeyboardEvent): -1 | 0 | 1 {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return 0;
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    (FORM_FIELDS.has(target.tagName) || target.isContentEditable)
  ) {
    return 0;
  }
  if (event.key === 'ArrowLeft') return -1;
  if (event.key === 'ArrowRight') return 1;
  return 0;
}

/** A horizontal move shorter than this (CSS px) is a tap or a wobble, not a swipe. */
export const SWIPE_THRESHOLD = 40;
/** A move counts as horizontal when it is this many times wider than it is tall. */
const HORIZONTAL_RATIO = 1.5;
/** How long after a swipe a click is taken to belong to it (the browser may send one). */
const CLICK_AFTER_SWIPE_MS = 600;

type Start = { id: number; x: number; y: number };

type SwipeOptions = { onNext: () => void; onPrevious: () => void; enabled: boolean };

/**
 * Swipe left / right with a finger or a pen (pointer events; the mouse is left alone). A mostly
 * vertical move is ignored, so the page still scrolls: give the element `touch-pan-y`, and the
 * browser cancels the pointer when it scrolls. A second finger cancels the swipe (pinch).
 */
export function useSwipe({ onNext, onPrevious, enabled }: SwipeOptions) {
  const start = useRef<Start | null>(null);
  const down = useRef(new Set<number>());
  const swipedAt = useRef(Number.NEGATIVE_INFINITY);

  const onPointerDown = (event: ReactPointerEvent): void => {
    if (event.pointerType === 'mouse') return;
    // The first finger of a new touch: forget pointers whose "up" never reached us.
    if (event.isPrimary) down.current.clear();
    down.current.add(event.pointerId);
    start.current =
      enabled && down.current.size === 1
        ? { id: event.pointerId, x: event.clientX, y: event.clientY }
        : null;
  };

  const finish = (event: ReactPointerEvent, completed: boolean): void => {
    if (event.pointerType === 'mouse') return;
    down.current.delete(event.pointerId);
    const from = start.current;
    if (from === null || from.id !== event.pointerId) return;
    start.current = null;
    if (!completed || !enabled) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy) * HORIZONTAL_RATIO) return;
    swipedAt.current = performance.now();
    if (dx < 0) onNext();
    else onPrevious();
  };

  return {
    handlers: {
      onPointerDown,
      onPointerUp: (event: ReactPointerEvent) => finish(event, true),
      onPointerCancel: (event: ReactPointerEvent) => finish(event, false),
    },
    /** True once, for the click a browser may send right after a swipe: it is not a tap. */
    consumeClick: (): boolean => {
      const belongs = performance.now() - swipedAt.current < CLICK_AFTER_SWIPE_MS;
      swipedAt.current = Number.NEGATIVE_INFINITY;
      return belongs;
    },
  };
}
