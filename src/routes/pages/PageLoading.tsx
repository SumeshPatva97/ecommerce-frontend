/**
 * Shown on the very first load while the code of the requested page is fetched (the pages are
 * lazy route modules). Later navigations keep the current page on screen instead.
 */
export function PageLoading() {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center bg-ivory-50">
      <span className="font-body text-sm uppercase tracking-label text-ink-600">Loading…</span>
    </div>
  );
}
