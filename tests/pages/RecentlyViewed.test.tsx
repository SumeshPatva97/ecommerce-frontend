import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  guestViews,
  initRecentlyViewedSync,
  RECENTLY_VIEWED_KEY,
  recentlyViewedKey,
  RecentlyViewedRail,
  resetViewTracking,
  useTrackProductView,
} from '@/features/recentlyViewed';
import { tokenStore } from '@/lib/apiClient';
import { useSessionStore } from '@/stores/sessionStore';

import { catalogue, JHUMKAS, NECKLACE, recentlyViewed, STUDS, WITHDRAWN } from '../msw/discovery';
import { errorEnvelope } from '../msw/fixtures';
import { API, callsTo, http, HttpResponse, record, requests, server } from '../msw/server';

/**
 * The product page and the home page do not mount these parts yet, so they are tested on their
 * own: the hook and the rail inside the providers they need, against the mocked API.
 */
function ProductPageParts({ productId, minItems }: { productId: string; minItems?: number }) {
  useTrackProductView(productId);
  return <RecentlyViewedRail excludeProductId={productId} minItems={minItems} />;
}

const newClient = (): QueryClient =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });

const wrap = (ui: ReactNode, client: QueryClient): ReactNode => (
  <QueryClientProvider client={client}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

function mount(ui: ReactNode, client: QueryClient = newClient()) {
  return { client, ...render(wrap(ui, client)) };
}

/** What `features/auth/session.ts` does when a session starts, without the rest of the app. */
function signInAs(id = 'u-1'): void {
  tokenStore.set('access-1');
  useSessionStore.getState().setAuthenticated({ id, firstName: 'Asha', emailVerified: true });
}
const beGuest = (): void => useSessionStore.getState().setAnonymous();

const storedIds = (): string[] =>
  (
    JSON.parse(window.localStorage.getItem(RECENTLY_VIEWED_KEY) ?? '[]') as { productId: string }[]
  ).map((view) => view.productId);

const railNames = (): string[] =>
  within(screen.getByRole('list', { name: 'Recently viewed' }))
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent ?? '');

const viewPosts = () => callsTo('POST', '/me/recently-viewed');
const mergePosts = () => callsTo('POST', '/me/recently-viewed/merge');
const listRequests = (): number => requests.filter((r) => r === '/me/recently-viewed').length;

afterEach(() => {
  guestViews.resetCache();
  resetViewTracking();
});

describe('recently viewed: a guest', () => {
  it('shows the products kept in this browser, newest first, from today’s catalogue', async () => {
    recentlyViewed();
    beGuest();
    guestViews.record(STUDS, new Date('2026-12-24T09:00:00.000Z'));
    guestViews.record(WITHDRAWN, new Date('2026-12-24T09:30:00.000Z'));
    guestViews.record(JHUMKAS, new Date('2026-12-24T10:00:00.000Z'));
    mount(<RecentlyViewedRail />);

    expect(await screen.findByRole('heading', { level: 2, name: 'Recently viewed' })).toBeVisible();
    // The product the catalogue no longer shows is simply missing.
    expect(railNames()).toEqual(['Kundan Pearl Jhumkas', 'Classic Pearl Studs']);
    expect(screen.getByRole('link', { name: 'Classic Pearl Studs' })).toHaveAttribute(
      'href',
      '/p/classic-pearl-studs',
    );
    expect(requests).toEqual([
      `/products?ids=${encodeURIComponent([JHUMKAS, WITHDRAWN, STUDS].join(','))}&limit=20`,
    ]);
    expect(listRequests()).toBe(0);
  });

  it('renders nothing and asks nothing when no product was viewed', async () => {
    recentlyViewed();
    beGuest();
    const { container } = mount(<RecentlyViewedRail minItems={1} />);

    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(container).toBeEmptyDOMElement();
    expect(requests).toEqual([]);
  });

  it('stays away below two products unless the page asks for less', async () => {
    recentlyViewed();
    beGuest();
    guestViews.record(JHUMKAS);
    const first = mount(<RecentlyViewedRail />);
    await waitFor(() => expect(requests).toHaveLength(1));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(first.container).toBeEmptyDOMElement();
    first.unmount();

    mount(<RecentlyViewedRail minItems={1} />);
    expect(await screen.findByRole('list', { name: 'Recently viewed' })).toBeInTheDocument();
    expect(railNames()).toEqual(['Kundan Pearl Jhumkas']);
  });

  it('records the view of a product page once, also under StrictMode, and leaves it out of its own rail', async () => {
    recentlyViewed();
    beGuest();
    guestViews.record(NECKLACE, new Date('2026-12-24T08:00:00.000Z'));
    guestViews.record(STUDS, new Date('2026-12-24T09:00:00.000Z'));
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const client = newClient();
    const view = render(
      <StrictMode>{wrap(<ProductPageParts productId={JHUMKAS} />, client)}</StrictMode>,
    );

    await screen.findByRole('list', { name: 'Recently viewed' });
    expect(storedIds()).toEqual([JHUMKAS, STUDS, NECKLACE]);
    expect(railNames()).toEqual(['Classic Pearl Studs', 'Temple Coin Necklace']);

    // Rendering again is not another view.
    view.rerender(
      <StrictMode>{wrap(<ProductPageParts productId={JHUMKAS} />, client)}</StrictMode>,
    );
    expect(write).toHaveBeenCalledTimes(1);

    // Another product on the same page component is.
    view.rerender(<StrictMode>{wrap(<ProductPageParts productId={STUDS} />, client)}</StrictMode>);
    await waitFor(() => expect(storedIds()).toEqual([STUDS, JHUMKAS, NECKLACE]));
    expect(write).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(railNames()).toEqual(['Kundan Pearl Jhumkas', 'Temple Coin Necklace']),
    );
    expect(viewPosts()).toHaveLength(0);
  });

  it('waits until it is known whether the visitor is signed in', async () => {
    recentlyViewed();
    mount(<ProductPageParts productId={JHUMKAS} />);

    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(storedIds()).toEqual([]);

    act(beGuest);
    await waitFor(() => expect(storedIds()).toEqual([JHUMKAS]));
    expect(viewPosts()).toHaveLength(0);
  });

  it('never stores or sends an id the API would refuse', async () => {
    recentlyViewed();
    beGuest();
    const { unmount } = mount(<ProductPageParts productId="p-1" />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(window.localStorage.getItem(RECENTLY_VIEWED_KEY)).toBeNull();
    unmount();

    act(() => signInAs());
    mount(<ProductPageParts productId="p-1" />);
    await waitFor(() => expect(listRequests()).toBe(1));
    expect(viewPosts()).toHaveLength(0);
  });
});

describe('recently viewed: a signed-in customer', () => {
  it('records the view in the account, once, and keeps nothing in the browser', async () => {
    const api = recentlyViewed({
      views: [
        { productId: STUDS, viewedAt: '2026-12-24T09:00:00.000Z' },
        { productId: NECKLACE, viewedAt: '2026-12-24T08:00:00.000Z' },
      ],
    });
    signInAs();
    const client = newClient();
    render(<StrictMode>{wrap(<ProductPageParts productId={JHUMKAS} />, client)}</StrictMode>);

    await screen.findByRole('list', { name: 'Recently viewed' });
    await waitFor(() => expect(viewPosts()).toHaveLength(1));
    expect(viewPosts()[0]?.body).toEqual({ productId: JHUMKAS });
    expect(viewPosts()[0]?.headers.get('authorization')).toBe('Bearer access-1');
    expect(railNames()).toEqual(['Classic Pearl Studs', 'Temple Coin Necklace']);
    expect(api.views()[0]?.productId).toBe(JHUMKAS);

    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(viewPosts()).toHaveLength(1);
    expect(window.localStorage.getItem(RECENTLY_VIEWED_KEY)).toBeNull();
    expect(requests.some((r) => r.startsWith('/products'))).toBe(false);
  });

  it('shows the account’s list in its new order when the next product is opened', async () => {
    recentlyViewed({
      views: [
        { productId: STUDS, viewedAt: '2026-12-24T09:00:00.000Z' },
        { productId: NECKLACE, viewedAt: '2026-12-24T08:00:00.000Z' },
      ],
    });
    signInAs();
    const view = mount(<ProductPageParts productId={JHUMKAS} />);
    await screen.findByRole('list', { name: 'Recently viewed' });
    await waitFor(() => expect(viewPosts()).toHaveLength(1));

    // The same page component, the next product: the one just left joins the rail.
    view.rerender(wrap(<ProductPageParts productId={STUDS} />, view.client));
    await waitFor(() => expect(viewPosts()).toHaveLength(2));
    await waitFor(() =>
      expect(railNames()).toEqual(['Kundan Pearl Jhumkas', 'Temple Coin Necklace']),
    );
  });

  it('does not post the same product again within 60 seconds, unless another one was viewed in between', async () => {
    recentlyViewed();
    signInAs();
    const client = newClient();
    const visit = async (productId: string, posts: number): Promise<void> => {
      const view = mount(<ProductPageParts productId={productId} minItems={1} />, client);
      await waitFor(() => expect(listRequests()).toBeGreaterThan(0));
      await waitFor(() => expect(viewPosts()).toHaveLength(posts));
      await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
      expect(viewPosts()).toHaveLength(posts);
      view.unmount();
    };

    await visit(JHUMKAS, 1);
    // A reload, or back and forth to the same page.
    await visit(JHUMKAS, 1);
    await visit(STUDS, 2);
    // Jhumkas are no longer at the front of the list, so this view counts again.
    await visit(JHUMKAS, 3);

    const later = Date.now() + 61_000;
    vi.spyOn(Date, 'now').mockReturnValue(later);
    await visit(JHUMKAS, 4);
    expect(viewPosts().map((call) => (call.body as { productId: string }).productId)).toEqual([
      JHUMKAS,
      STUDS,
      JHUMKAS,
      JHUMKAS,
    ]);
  });

  it('says nothing when a view cannot be recorded, and tries again on the next visit', async () => {
    recentlyViewed({ views: [{ productId: STUDS, viewedAt: '2026-12-24T09:00:00.000Z' }] });
    signInAs();
    const client = newClient();
    // The API answers 404 for a product that is not visible.
    const first = mount(<ProductPageParts productId={WITHDRAWN} minItems={1} />, client);
    await waitFor(() => expect(viewPosts()).toHaveLength(1));
    expect(await screen.findByRole('list', { name: 'Recently viewed' })).toBeInTheDocument();
    expect(railNames()).toEqual(['Classic Pearl Studs']);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    first.unmount();

    mount(<ProductPageParts productId={WITHDRAWN} minItems={1} />, client);
    await waitFor(() => expect(viewPosts()).toHaveLength(2));
  });

  it('stays away when the list cannot be loaded', async () => {
    recentlyViewed();
    server.use(
      http.get(`${API}/me/recently-viewed`, () =>
        HttpResponse.json(errorEnvelope('INTERNAL_ERROR', 'Something went wrong.'), {
          status: 500,
        }),
      ),
    );
    signInAs();
    const { container, client } = mount(<RecentlyViewedRail minItems={1} />);

    await waitFor(() => expect(client.getQueryState(recentlyViewedKey)?.status).toBe('error'));
    expect(container).toBeEmptyDOMElement();
  });

  it('keeps the list under a key the session drops on sign-out', () => {
    expect(recentlyViewedKey[0]).toBe('me');
  });
});

describe('recently viewed: signing in', () => {
  const guestHistory = (): void => {
    guestViews.record(NECKLACE, new Date('2026-12-24T08:00:00.000Z'));
    guestViews.record(WITHDRAWN, new Date('2026-12-24T08:30:00.000Z'));
    guestViews.record(JHUMKAS, new Date('2026-12-24T10:00:00.000Z'));
  };

  it('moves the browser’s views into the account and clears them only then', async () => {
    const api = recentlyViewed({
      views: [
        { productId: STUDS, viewedAt: '2026-12-24T09:00:00.000Z' },
        // The account saw the necklace later than the browser did: the later time stays.
        { productId: NECKLACE, viewedAt: '2026-12-24T09:30:00.000Z' },
      ],
    });
    beGuest();
    guestHistory();
    const client = newClient();
    const stop = initRecentlyViewedSync(client);
    mount(<RecentlyViewedRail />, client);
    await waitFor(() =>
      expect(railNames()).toEqual(['Kundan Pearl Jhumkas', 'Temple Coin Necklace']),
    );
    expect(mergePosts()).toHaveLength(0);

    act(() => signInAs());

    await waitFor(() => expect(mergePosts()).toHaveLength(1));
    expect(mergePosts()[0]?.body).toEqual({
      items: [
        { productId: JHUMKAS, viewedAt: '2026-12-24T10:00:00.000Z' },
        { productId: WITHDRAWN, viewedAt: '2026-12-24T08:30:00.000Z' },
        { productId: NECKLACE, viewedAt: '2026-12-24T08:00:00.000Z' },
      ],
    });
    await waitFor(() => expect(window.localStorage.getItem(RECENTLY_VIEWED_KEY)).toBeNull());
    await waitFor(() =>
      expect(railNames()).toEqual([
        'Kundan Pearl Jhumkas',
        'Temple Coin Necklace',
        'Classic Pearl Studs',
      ]),
    );
    expect(api.views().map((view) => view.productId)).toEqual([JHUMKAS, NECKLACE, STUDS]);
    expect(client.getQueryData<{ id: string }[]>(recentlyViewedKey)?.map((p) => p.id)).toEqual([
      JHUMKAS,
      NECKLACE,
      STUDS,
    ]);
    stop();
  });

  it('keeps the browser’s views when the API does not take them', async () => {
    recentlyViewed();
    server.use(
      http.post(`${API}/me/recently-viewed/merge`, async ({ request }) => {
        await record(request);
        return HttpResponse.json(errorEnvelope('INTERNAL_ERROR', 'Something went wrong.'), {
          status: 500,
        });
      }),
    );
    beGuest();
    guestHistory();
    const stop = initRecentlyViewedSync(newClient());

    signInAs();

    await waitFor(() => expect(mergePosts()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(storedIds()).toEqual([JHUMKAS, WITHDRAWN, NECKLACE]);
    stop();
  });

  it('also merges on a page load where the visitor is already signed in', async () => {
    recentlyViewed();
    guestHistory();
    signInAs();
    const stop = initRecentlyViewedSync(newClient());

    await waitFor(() => expect(mergePosts()).toHaveLength(1));
    await waitFor(() => expect(window.localStorage.getItem(RECENTLY_VIEWED_KEY)).toBeNull());
    stop();
  });

  it('keeps a view recorded while the merge was on its way', async () => {
    recentlyViewed();
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post(`${API}/me/recently-viewed/merge`, async ({ request }) => {
        await record(request);
        await held;
        return HttpResponse.json({ success: true, data: [catalogue[0]], requestId: 'req_test' });
      }),
    );
    beGuest();
    guestViews.record(JHUMKAS, new Date('2026-12-24T10:00:00.000Z'));
    const stop = initRecentlyViewedSync(newClient());
    signInAs();
    await waitFor(() => expect(mergePosts()).toHaveLength(1));

    guestViews.record(STUDS, new Date('2026-12-24T10:05:00.000Z'));
    release();

    await waitFor(() => expect(storedIds()).toEqual([STUDS]));
    stop();
  });

  it('asks nothing without guest views, and stops when undone', async () => {
    recentlyViewed();
    beGuest();
    const stop = initRecentlyViewedSync(newClient());
    signInAs();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mergePosts()).toHaveLength(0);

    stop();
    beGuest();
    guestViews.record(JHUMKAS);
    signInAs();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mergePosts()).toHaveLength(0);
    expect(storedIds()).toEqual([JHUMKAS]);
  });
});
