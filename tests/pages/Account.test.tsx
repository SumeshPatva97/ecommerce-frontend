import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { tokenStore } from '@/lib/apiClient';
import { useSessionStore } from '@/stores/sessionStore';

import { envelope, errorEnvelope } from '../msw/fixtures';
import { API, callsTo, http, HttpResponse, record, requests, server } from '../msw/server';
import { customer, preferences, sessionPayload, signedIn } from '../msw/session';
import { renderApp } from '../renderApp';

const cardWith = (text: RegExp): HTMLElement => {
  const card = screen.getAllByRole('listitem').find((item) => within(item).queryByText(text));
  if (card === undefined) throw new Error(`no address card with ${String(text)}`);
  return card;
};

describe('account overview', () => {
  it('greets the customer and links to every section', async () => {
    signedIn();
    renderApp('/account');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hello, Asha' }),
    ).toBeInTheDocument();
    const nav = within(screen.getByRole('navigation', { name: 'Account' }));
    expect(nav.getByRole('link', { name: 'Addresses' })).toHaveAttribute(
      'href',
      '/account/addresses',
    );
    expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('Please verify your email address')).not.toBeInTheDocument();
  });

  it('asks an unverified customer to verify, with a way to get a new link', async () => {
    signedIn({ ...customer, emailVerified: false });
    server.use(
      http.post(`${API}/auth/resend-verification`, async ({ request }) => {
        await record(request);
        return HttpResponse.json(envelope({ sent: true }), { status: 202 });
      }),
    );
    const { user } = renderApp('/account');
    expect(
      await screen.findByRole('heading', { name: 'Please verify your email address' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send the link again' }));
    await waitFor(() =>
      expect(callsTo('POST', '/auth/resend-verification')[0]?.body).toEqual({
        email: 'asha@example.com',
      }),
    );
  });

  it('signs out: tells the API, forgets the token and leaves the account', async () => {
    signedIn();
    const { user, location } = renderApp('/account');
    await screen.findByRole('heading', { level: 1, name: 'Hello, Asha' });

    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => expect(location()).toBe('/login?returnTo=%2Faccount'));
    expect(callsTo('POST', '/auth/logout')[0]?.body).toEqual({ allDevices: false });
    expect(tokenStore.get()).toBeNull();
    expect(useSessionStore.getState()).toMatchObject({ status: 'anonymous', user: null });
  });

  it('carries on after the access token expired: one more refresh, then the page', async () => {
    signedIn();
    let first = true;
    const tokensSeen: (string | null)[] = [];
    server.use(
      http.get(`${API}/me`, ({ request }) => {
        tokensSeen.push(request.headers.get('authorization'));
        if (first) {
          first = false;
          return HttpResponse.json(errorEnvelope('TOKEN_EXPIRED', 'Expired.'), { status: 401 });
        }
        return HttpResponse.json(envelope(customer));
      }),
      http.post(`${API}/auth/refresh`, async ({ request }) => {
        await record(request);
        const count = callsTo('POST', '/auth/refresh').length;
        return HttpResponse.json(envelope(sessionPayload(customer, `access-${count}`)));
      }),
    );
    renderApp('/account');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hello, Asha' }),
    ).toBeInTheDocument();
    expect(callsTo('POST', '/auth/refresh')).toHaveLength(2);
    expect(tokensSeen).toEqual(['Bearer access-1', 'Bearer access-2']);
  });
});

describe('profile and password', () => {
  it('saves the profile and greets by the new name', async () => {
    signedIn();
    server.use(
      http.patch(`${API}/me`, async ({ request }) => {
        const body = (await record(request)) as { firstName: string };
        return HttpResponse.json(
          envelope({ ...customer, firstName: body.firstName, lastName: null }),
        );
      }),
    );
    const { user } = renderApp('/account/profile');
    const firstName = await screen.findByLabelText('First name');
    expect(firstName).toHaveValue('Asha');
    expect(screen.getByLabelText('Email address')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();

    await user.clear(firstName);
    await user.type(firstName, 'Aasha');
    await user.clear(screen.getByLabelText(/Last name/));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Your details are saved.')).toBeInTheDocument();
    // An emptied optional field is sent as null, not as an empty string.
    expect(callsTo('PATCH', '/me')[0]?.body).toEqual({
      firstName: 'Aasha',
      lastName: null,
      phone: '+919876543210',
    });
    expect(useSessionStore.getState().user?.firstName).toBe('Aasha');
  });

  it('puts a wrong current password on its field and never sends the repeat field', async () => {
    signedIn();
    let attempt = 0;
    server.use(
      http.post(`${API}/me/change-password`, async ({ request }) => {
        await record(request);
        attempt += 1;
        return attempt === 1
          ? HttpResponse.json(errorEnvelope('UNAUTHENTICATED', 'The password is incorrect.'), {
              status: 401,
            })
          : HttpResponse.json(envelope({ changed: true }));
      }),
    );
    const { user } = renderApp('/account/profile');
    await user.type(await screen.findByLabelText('Current password'), 'old password 1');
    await user.type(screen.getByLabelText('New password'), 'new password 123');
    await user.type(screen.getByLabelText('Repeat the new password'), 'new password 123');
    await user.click(screen.getByRole('button', { name: 'Change password' }));

    expect(await screen.findByText('The password is incorrect.')).toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).toHaveAttribute('aria-invalid', 'true');
    // A wrong current password is not a lapsed session: no refresh, no second attempt with the
    // same wrong password, and the customer stays signed in.
    expect(callsTo('POST', '/me/change-password')).toHaveLength(1);
    expect(callsTo('POST', '/auth/refresh')).toHaveLength(1);
    expect(useSessionStore.getState().status).toBe('authenticated');

    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Your password has been changed.')).toBeInTheDocument();
    expect(callsTo('POST', '/me/change-password')).toHaveLength(2);
    expect(callsTo('POST', '/me/change-password').at(-1)?.body).toEqual({
      currentPassword: 'old password 1',
      newPassword: 'new password 123',
      signOutOtherDevices: true,
    });
    expect(screen.getByLabelText('Current password')).toHaveValue('');
  });
});

describe('address book', () => {
  it('lists the addresses with the default marked', async () => {
    signedIn();
    renderApp('/account/addresses');
    await screen.findByText(/12 MG Road/);
    const home = cardWith(/12 MG Road/);
    const work = cardWith(/Tech Park/);
    expect(within(home).getByText('Default')).toBeInTheDocument();
    expect(within(home).getByText(/Pune, Maharashtra 411001/)).toBeInTheDocument();
    expect(within(work).queryByText('Default')).not.toBeInTheDocument();
    expect(within(work).getByRole('button', { name: 'Make default' })).toBeInTheDocument();
  });

  it('adds an address: required fields checked, empty optional ones sent as null', async () => {
    signedIn();
    const { user } = renderApp('/account/addresses');
    await user.click(await screen.findByRole('button', { name: 'Add a new address' }));
    const form = within(screen.getByRole('form', { name: 'New address' }));

    await user.click(form.getByRole('button', { name: 'Save address' }));
    expect(await form.findByText('Enter the full name.')).toBeInTheDocument();
    expect(form.getByText('Choose a state.')).toBeInTheDocument();
    expect(form.getByText('Enter a valid 6-digit PIN code.')).toBeInTheDocument();
    expect(callsTo('POST', '/me/addresses')).toHaveLength(0);

    await user.type(form.getByLabelText('Full name'), 'Asha Rao');
    await user.type(form.getByLabelText('Mobile number'), '98765 43210');
    await user.type(form.getByLabelText('House number, building, street'), '7 Lake View');
    await user.type(form.getByLabelText('PIN code'), '380001');
    await user.type(form.getByLabelText('City'), 'Ahmedabad');
    await user.selectOptions(form.getByLabelText('State'), 'Gujarat');
    await user.click(form.getByRole('button', { name: 'Save address' }));

    await waitFor(() => expect(callsTo('POST', '/me/addresses')).toHaveLength(1));
    expect(callsTo('POST', '/me/addresses')[0]?.body).toEqual({
      fullName: 'Asha Rao',
      phone: '98765 43210',
      line1: '7 Lake View',
      line2: null,
      landmark: null,
      city: 'Ahmedabad',
      stateCode: '24',
      pincode: '380001',
      addressType: 'HOME',
      companyName: null,
      gstin: null,
      isDefault: false,
    });
    // Back on the list, which was asked for again and now shows the new address.
    expect(await screen.findByText(/7 Lake View/)).toBeInTheDocument();
  });

  it('refuses a GSTIN of another state before calling the API', async () => {
    signedIn();
    const { user } = renderApp('/account/addresses');
    await screen.findByText(/12 MG Road/);
    await user.click(within(cardWith(/12 MG Road/)).getByRole('button', { name: /^Edit/ }));
    const form = within(screen.getByRole('form', { name: 'Edit address' }));
    expect(form.getByLabelText('Full name')).toHaveValue('Asha Rao');

    await user.click(form.getByText('Buying for a business? Add GST details'));
    await user.type(form.getByLabelText(/GSTIN/), '29ABCDE1234F1Z5');
    await user.click(form.getByRole('button', { name: 'Save address' }));

    expect(
      await form.findByText('The GSTIN must belong to the state of the address.'),
    ).toBeInTheDocument();
    expect(callsTo('PATCH', '/me/addresses/a-1')).toHaveLength(0);
  });

  it('removes an address only after confirmation, and can change the default', async () => {
    signedIn();
    const { user } = renderApp('/account/addresses');
    await screen.findByText(/Tech Park/);

    await user.click(within(cardWith(/Tech Park/)).getByRole('button', { name: 'Make default' }));
    await waitFor(() => expect(callsTo('POST', '/me/addresses/a-2/default')).toHaveLength(1));
    await waitFor(() =>
      expect(within(cardWith(/Tech Park/)).getByText('Default')).toBeInTheDocument(),
    );

    await user.click(within(cardWith(/12 MG Road/)).getByRole('button', { name: /^Remove/ }));
    expect(callsTo('DELETE', '/me/addresses/a-1')).toHaveLength(0);
    await user.click(within(cardWith(/12 MG Road/)).getByRole('button', { name: 'Yes, remove' }));

    await waitFor(() => expect(screen.queryByText(/12 MG Road/)).not.toBeInTheDocument());
    expect(callsTo('DELETE', '/me/addresses/a-1')).toHaveLength(1);
  });

  it('invites to add the first address', async () => {
    signedIn(customer, { addresses: [] });
    renderApp('/account/addresses');
    expect(
      await screen.findByRole('heading', { name: 'No saved addresses yet' }),
    ).toBeInTheDocument();
  });
});

describe('devices and notifications', () => {
  it('lists the devices and signs another one out', async () => {
    signedIn();
    const { user } = renderApp('/account/security');
    expect(await screen.findByText('Chrome on Windows')).toBeInTheDocument();
    expect(screen.getByText('This device')).toBeInTheDocument();
    expect(screen.getByText(/IP 49\.36\.\*\*\*\.\*\*\*/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sign out Safari on iOS/ }));
    await waitFor(() => expect(callsTo('DELETE', '/me/sessions/s-2')).toHaveLength(1));
    expect(useSessionStore.getState().status).toBe('authenticated');
    // The list is asked for again after the change.
    await waitFor(() => expect(requests.filter((r) => r === '/me/sessions')).toHaveLength(2));
  });

  it('saves only what the customer chose and shows why WhatsApp was refused', async () => {
    signedIn();
    const message = 'Add a mobile number to your account to receive WhatsApp messages.';
    let attempt = 0;
    server.use(
      http.patch(`${API}/me/notification-preferences`, async ({ request }) => {
        await record(request);
        attempt += 1;
        if (attempt === 1) {
          return HttpResponse.json(
            {
              success: false,
              error: {
                code: 'VALIDATION_ERROR',
                message,
                details: [{ field: 'channels.WHATSAPP', code: 'PHONE_REQUIRED', message }],
              },
              requestId: 'req_422',
            },
            { status: 422 },
          );
        }
        return HttpResponse.json(
          envelope({
            ...preferences,
            channels: { ...preferences.channels, EMAIL: { transactional: true, marketing: true } },
            updatedAt: '2026-12-23T10:00:00.000Z',
          }),
        );
      }),
    );
    const { user } = renderApp('/account/notifications');
    const always = await screen.findByRole('checkbox', { name: /always sent/ });
    expect(always).toBeChecked();
    expect(always).toBeDisabled();
    const [emailOffers, whatsappOffers] = screen.getAllByRole('checkbox', {
      name: 'New arrivals and offers',
    });
    expect(emailOffers).not.toBeChecked();

    await user.click(whatsappOffers!);
    await user.click(screen.getByRole('button', { name: 'Save choices' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);

    await user.click(whatsappOffers!);
    await user.click(emailOffers!);
    await user.click(screen.getByRole('button', { name: 'Save choices' }));
    expect(await screen.findByText('Your choices are saved.')).toBeInTheDocument();
    expect(callsTo('PATCH', '/me/notification-preferences').at(-1)?.body).toEqual({
      channels: {
        EMAIL: { marketing: true },
        WHATSAPP: { transactional: false, marketing: false },
      },
    });
  });
});
