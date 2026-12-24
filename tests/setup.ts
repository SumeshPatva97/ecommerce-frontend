import '@testing-library/jest-dom/vitest';

import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

import { guestCart } from '@/features/cart';
import { checkoutDraft } from '@/features/checkout';
import { guestViews, resetViewTracking } from '@/features/recentlyViewed';
import { tokenStore } from '@/lib/apiClient';
import { useSessionStore } from '@/stores/sessionStore';

import { resetRequests, server } from './msw/server';

// The first page of a test file also loads its lazily imported route; on a busy machine that
// can take longer than the library's default second.
configure({ asyncUtilTimeout: 3000 });

// jsdom does not scroll and may lack the modal dialog methods; the components only need them to exist.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

// A request no handler covers is a mistake in the test, not something to let through.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetRequests();
  // No test inherits a session from the one before it.
  tokenStore.clear();
  useSessionStore.setState({ status: 'unknown', user: null });
  window.sessionStorage.clear();
  window.localStorage.clear();
  guestCart.resetCache();
  checkoutDraft.resetCache();
  guestViews.resetCache();
  resetViewTracking();
});
afterAll(() => server.close());
