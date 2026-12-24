/**
 * A signed-in customer for tests: the refresh cookie "exists", so the start-up refresh answers
 * with a session, and the customer's own endpoints answer with data shaped like the API's.
 */
import type { Address, Me, Preferences } from '@/features/account';
import type { SessionPayload } from '@/lib/apiClient';

import { envelope, errorEnvelope } from './fixtures';
import { API, http, HttpResponse, record, requests, server } from './server';

export const customer: Me = {
  id: 'u-1',
  email: 'asha@example.com',
  emailVerified: true,
  phone: '+919876543210',
  phoneVerified: false,
  firstName: 'Asha',
  lastName: 'Rao',
  status: 'ACTIVE',
  createdAt: '2026-11-01T10:00:00.000Z',
  defaultAddressId: 'a-1',
};

export function sessionPayload(me: Me = customer, accessToken = 'access-1'): SessionPayload {
  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn: 900,
    user: {
      id: me.id,
      firstName: me.firstName,
      lastName: me.lastName,
      email: me.email,
      phone: me.phone,
      status: me.status,
      emailVerified: me.emailVerified,
    },
  };
}

export const homeAddress: Address = {
  id: 'a-1',
  fullName: 'Asha Rao',
  phone: '+919876543210',
  line1: '12 MG Road',
  line2: 'Camp',
  landmark: null,
  city: 'Pune',
  district: null,
  stateCode: '27',
  stateName: 'Maharashtra',
  pincode: '411001',
  country: 'IN',
  addressType: 'HOME',
  companyName: null,
  gstin: null,
  isDefault: true,
  createdAt: '2026-11-02T10:00:00.000Z',
  updatedAt: '2026-11-02T10:00:00.000Z',
};

export const workAddress: Address = {
  ...homeAddress,
  id: 'a-2',
  line1: '4th Floor, Tech Park',
  line2: null,
  city: 'Bengaluru',
  stateCode: '29',
  stateName: 'Karnataka',
  pincode: '560001',
  addressType: 'WORK',
  isDefault: false,
};

export const preferences: Preferences = {
  channels: {
    EMAIL: { transactional: true, marketing: false },
    WHATSAPP: { transactional: false, marketing: false, optedOutAt: null },
  },
  updatedAt: null,
};

const seen = (request: Request): void => {
  const url = new URL(request.url);
  requests.push(`${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`);
};

const unauthenticated = () =>
  HttpResponse.json(errorEnvelope('UNAUTHENTICATED', 'Please sign in to continue.'), {
    status: 401,
  });

/**
 * Makes the visitor a signed-in customer. The customer's endpoints insist on the bearer token
 * the session issued, so a test fails if the client forgets to send it.
 */
export function signedIn(me: Me = customer, options: { addresses?: Address[] } = {}): void {
  let addresses = options.addresses ?? [homeAddress, workAddress];
  const authed = (request: Request): boolean =>
    (request.headers.get('authorization') ?? '').startsWith('Bearer access-');

  server.use(
    http.post(`${API}/auth/refresh`, async ({ request }) => {
      await record(request);
      return HttpResponse.json(envelope(sessionPayload(me)));
    }),
    http.post(`${API}/auth/logout`, async ({ request }) => {
      await record(request);
      return HttpResponse.json(envelope({ loggedOut: true }));
    }),
    // Defaults for the recently viewed list, which the home and product pages read when signed in.
    http.get(`${API}/me/recently-viewed`, () =>
      HttpResponse.json(envelope([], { totalItems: 0, limit: 20 })),
    ),
    http.post(`${API}/me/recently-viewed`, () => HttpResponse.json(envelope({ recorded: true }))),
    http.post(`${API}/me/recently-viewed/merge`, () =>
      HttpResponse.json(envelope([], { totalItems: 0 })),
    ),
    http.get(`${API}/me`, ({ request }) => {
      seen(request);
      return authed(request) ? HttpResponse.json(envelope(me)) : unauthenticated();
    }),
    http.get(`${API}/me/addresses`, ({ request }) => {
      seen(request);
      return authed(request) ? HttpResponse.json(envelope(addresses)) : unauthenticated();
    }),
    http.post(`${API}/me/addresses`, async ({ request }) => {
      const body = (await record(request)) as Partial<Address>;
      const created = {
        ...homeAddress,
        ...body,
        id: 'a-new',
        stateName: 'Gujarat',
        isDefault: false,
      };
      addresses = [...addresses, created as Address];
      return HttpResponse.json(envelope(created), { status: 201 });
    }),
    http.patch(`${API}/me/addresses/:id`, async ({ request, params }) => {
      const body = (await record(request)) as Partial<Address>;
      addresses = addresses.map((a) => (a.id === params.id ? { ...a, ...body } : a)) as Address[];
      return HttpResponse.json(envelope(addresses.find((a) => a.id === params.id)));
    }),
    http.delete(`${API}/me/addresses/:id`, async ({ request, params }) => {
      await record(request);
      addresses = addresses.filter((a) => a.id !== params.id);
      return HttpResponse.json(envelope({ id: params.id, deleted: true }));
    }),
    http.post(`${API}/me/addresses/:id/default`, async ({ request, params }) => {
      await record(request);
      addresses = addresses.map((a) => ({ ...a, isDefault: a.id === params.id }));
      return HttpResponse.json(envelope(addresses.find((a) => a.id === params.id)));
    }),
    http.get(`${API}/me/sessions`, ({ request }) => {
      seen(request);
      return HttpResponse.json(
        envelope([
          {
            sessionId: 's-1',
            deviceLabel: 'Chrome on Windows',
            ipAddress: '49.36.***.***',
            createdAt: '2026-12-20T08:00:00.000Z',
            lastUsedAt: '2026-12-23T08:00:00.000Z',
            expiresAt: '2027-01-19T08:00:00.000Z',
            current: true,
          },
          {
            sessionId: 's-2',
            deviceLabel: 'Safari on iOS',
            ipAddress: null,
            createdAt: '2026-12-01T08:00:00.000Z',
            lastUsedAt: '2026-12-10T08:00:00.000Z',
            expiresAt: '2026-12-31T08:00:00.000Z',
            current: false,
          },
        ]),
      );
    }),
    http.delete(`${API}/me/sessions/:id`, async ({ request, params }) => {
      await record(request);
      return HttpResponse.json(envelope({ id: params.id, deleted: true, current: false }));
    }),
    http.get(`${API}/me/notification-preferences`, ({ request }) => {
      seen(request);
      return HttpResponse.json(envelope(preferences));
    }),
  );
}
