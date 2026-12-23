import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { tokenStore } from '@/lib/apiClient';
import { useSessionStore } from '@/stores/sessionStore';

import { envelope, errorEnvelope } from '../msw/fixtures';
import { API, callsTo, http, HttpResponse, record, server } from '../msw/server';
import { customer, sessionPayload, signedIn } from '../msw/session';
import { renderApp } from '../renderApp';

const TOKEN = 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG';

/** `POST /auth/login` succeeds; from then on the customer's endpoints answer too. */
function loginWorks(): void {
  server.use(
    http.post(`${API}/auth/login`, async ({ request }) => {
      await record(request);
      signedIn();
      return HttpResponse.json(envelope(sessionPayload()));
    }),
  );
}

function validationError(field: string, message: string, code?: string) {
  return HttpResponse.json(
    {
      success: false,
      error: { code: 'VALIDATION_ERROR', message, details: [{ field, message, code }] },
      requestId: 'req_422',
    },
    { status: 422 },
  );
}

describe('sign in', () => {
  it('signs in, keeps the token in memory only, and returns to the page the visitor came from', async () => {
    loginWorks();
    const { user, location } = renderApp('/login?returnTo=%2Fc%2Fearrings%3Fbrand%3Daabha-demo');

    await user.type(await screen.findByLabelText('Email address'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(location()).toBe('/c/earrings?brand=aabha-demo'));
    expect(callsTo('POST', '/auth/login')[0]?.body).toEqual({
      email: 'asha@example.com',
      password: 'correct horse battery',
      rememberMe: false,
    });
    expect(tokenStore.get()).toBe('access-1');
    const stored = JSON.stringify({ ...window.localStorage, ...window.sessionStorage });
    expect(stored).not.toContain('access-1');
    expect(await screen.findByRole('link', { name: 'Your account' })).toHaveAttribute(
      'href',
      '/account',
    );
  });

  it('goes to the account when returnTo points away from this site', async () => {
    loginWorks();
    const { user, location } = renderApp('/login?returnTo=https%3A%2F%2Fevil.example%2Fphish');
    await user.type(await screen.findByLabelText('Email address'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(location()).toBe('/account'));
  });

  it('shows the API message for a wrong password and stays on the page', async () => {
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json(errorEnvelope('UNAUTHENTICATED', 'The email or password is incorrect.'), {
          status: 401,
        }),
      ),
    );
    const { user, location } = renderApp('/login');
    await user.type(await screen.findByLabelText('Email address'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email or password is incorrect.',
    );
    expect(location()).toBe('/login');
    expect(useSessionStore.getState().status).toBe('anonymous');
    // One refresh at start-up, none because of the failed sign-in.
    expect(callsTo('POST', '/auth/refresh')).toHaveLength(1);
  });

  it('tells a rate-limited visitor to wait', async () => {
    server.use(
      http.post(`${API}/auth/login`, () =>
        HttpResponse.json(errorEnvelope('RATE_LIMITED', 'Too many requests.'), { status: 429 }),
      ),
    );
    const { user } = renderApp('/login');
    await user.type(await screen.findByLabelText('Email address'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'x');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many attempts. Please wait a little and try again.',
    );
  });

  it('checks the fields before calling the API', async () => {
    const { user } = renderApp('/login');
    await user.type(await screen.findByLabelText('Email address'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveAttribute('aria-invalid', 'true');
    expect(callsTo('POST', '/auth/login')).toHaveLength(0);
  });

  it('lets the visitor reveal the password', async () => {
    const { user } = renderApp('/login');
    const password = await screen.findByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
  });
});

describe('guards', () => {
  it('sends an anonymous visitor from an account page to sign in, remembering the page', async () => {
    const { location } = renderApp('/account/addresses');
    await waitFor(() => expect(location()).toBe('/login?returnTo=%2Faccount%2Faddresses'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
  });

  it('sends a signed-in customer away from the sign-in page', async () => {
    signedIn();
    const { location } = renderApp('/login');
    await waitFor(() => expect(location()).toBe('/account'));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hello, Asha' }),
    ).toBeInTheDocument();
  });

  it('restores the session on page load from the refresh cookie', async () => {
    signedIn();
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'Your account' })).toBeInTheDocument();
    expect(callsTo('POST', '/auth/refresh')).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  it('offers "Sign in" to an anonymous visitor, with the current page as return address', async () => {
    renderApp('/c/earrings?brand=aabha-demo');
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fc%2Fearrings%3Fbrand%3Daabha-demo',
    );
  });
});

describe('register', () => {
  it('sends the registration and shows the same neutral answer the API gives', async () => {
    server.use(
      http.post(`${API}/auth/register`, async ({ request }) => {
        await record(request);
        return HttpResponse.json(
          envelope({
            accepted: true,
            message:
              "If this email can be registered, we've sent a verification link. Please check your inbox.",
            verification: { channel: 'EMAIL_LINK' },
          }),
          { status: 202 },
        );
      }),
    );
    const { user } = renderApp('/register');

    await user.type(await screen.findByLabelText('First name'), 'Asha');
    await user.type(screen.getByLabelText('Email address'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'a long enough password');
    await user.click(screen.getByRole('checkbox', { name: /I accept the Terms of Use/ }));
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      "If this email can be registered, we've sent a verification link.",
    );
    // Empty optional fields are not sent; consent is only what the visitor ticked.
    expect(callsTo('POST', '/auth/register')[0]?.body).toEqual({
      firstName: 'Asha',
      email: 'asha@example.com',
      password: 'a long enough password',
      acceptTerms: true,
      marketingConsent: { email: false, whatsapp: false },
    });
    expect(useSessionStore.getState().status).toBe('anonymous');
    expect(screen.getByRole('link', { name: 'Go to sign in' })).toHaveAttribute('href', '/login');
  });

  it('requires the terms, a long enough password and a valid mobile number', async () => {
    const { user } = renderApp('/register');
    await user.type(await screen.findByLabelText('First name'), 'Asha');
    await user.type(screen.getByLabelText('Email address'), 'asha@example.com');
    await user.type(screen.getByLabelText(/Mobile number/), '12345');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Use at least 10 characters.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid Indian mobile number.')).toBeInTheDocument();
    expect(screen.getByText('You must accept the terms to continue.')).toBeInTheDocument();
    expect(callsTo('POST', '/auth/register')).toHaveLength(0);
  });

  it('puts an API field error on its field', async () => {
    server.use(
      http.post(`${API}/auth/register`, () =>
        validationError('password', 'Password must not contain your name or email address.'),
      ),
    );
    const { user } = renderApp('/register');
    await user.type(await screen.findByLabelText('First name'), 'Asha');
    await user.type(screen.getByLabelText('Email address'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'asha asha asha');
    await user.click(screen.getByRole('checkbox', { name: /I accept the Terms of Use/ }));
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByText('Password must not contain your name or email address.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('password reset', () => {
  it('answers a reset request the same way for every address', async () => {
    server.use(
      http.post(`${API}/auth/forgot-password`, async ({ request }) => {
        await record(request);
        return HttpResponse.json(envelope({ sent: true }), { status: 202 });
      }),
    );
    const { user } = renderApp('/forgot-password');
    await user.type(await screen.findByLabelText('Email address'), 'nobody@example.com');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'If an account exists for nobody@example.com, we have sent a link',
    );
    expect(callsTo('POST', '/auth/forgot-password')[0]?.body).toEqual({
      email: 'nobody@example.com',
    });
  });

  it('sets the new password with the token of the link', async () => {
    server.use(
      http.post(`${API}/auth/reset-password`, async ({ request }) => {
        await record(request);
        return HttpResponse.json(envelope({ reset: true }));
      }),
    );
    const { user } = renderApp(`/reset-password?token=${TOKEN}`);
    await user.type(await screen.findByLabelText('New password'), 'a brand new password');
    await user.type(screen.getByLabelText('Repeat the new password'), 'a brand new password');
    await user.click(screen.getByRole('button', { name: 'Set new password' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Your password has been changed.');
    expect(callsTo('POST', '/auth/reset-password')[0]?.body).toEqual({
      token: TOKEN,
      newPassword: 'a brand new password',
    });
  });

  it('refuses two different passwords and offers a new link when the token is dead', async () => {
    server.use(
      http.post(`${API}/auth/reset-password`, () =>
        validationError('token', 'The link is invalid or has expired.', 'TOKEN_INVALID_OR_EXPIRED'),
      ),
    );
    const { user } = renderApp(`/reset-password?token=${TOKEN}`);
    await user.type(await screen.findByLabelText('New password'), 'a brand new password');
    await user.type(screen.getByLabelText('Repeat the new password'), 'a different password');
    await user.click(screen.getByRole('button', { name: 'Set new password' }));
    expect(await screen.findByText('The two passwords do not match.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Repeat the new password'));
    await user.type(screen.getByLabelText('Repeat the new password'), 'a brand new password');
    await user.click(screen.getByRole('button', { name: 'Set new password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This link is invalid or has expired.',
    );
    expect(screen.getByRole('link', { name: 'Request a new link' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('explains a reset page opened without its link', async () => {
    renderApp('/reset-password');
    expect(await screen.findByText(/The link is missing here/)).toBeInTheDocument();
  });
});

describe('verify email', () => {
  it('confirms the token once and offers to sign in', async () => {
    server.use(
      http.post(`${API}/auth/verify-email`, async ({ request }) => {
        await record(request);
        return HttpResponse.json(envelope({ verified: true, user: { status: 'ACTIVE' } }));
      }),
    );
    renderApp(`/verify-email?token=${TOKEN}`);

    expect(
      await screen.findByText('Your email address is verified. Thank you.'),
    ).toBeInTheDocument();
    expect(callsTo('POST', '/auth/verify-email')).toHaveLength(1);
    expect(callsTo('POST', '/auth/verify-email')[0]?.body).toEqual({ token: TOKEN });
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  });

  it('marks a signed-in customer as verified and continues to where they were going', async () => {
    signedIn({ ...customer, emailVerified: false });
    server.use(
      http.post(`${API}/auth/verify-email`, () => {
        // From here on the API knows the address as verified, also when the session is refreshed.
        signedIn(customer);
        return HttpResponse.json(envelope({ verified: true, user: { status: 'ACTIVE' } }));
      }),
    );
    renderApp(`/verify-email?token=${TOKEN}&returnTo=%2Fcheckout`);

    const main = within(await screen.findByRole('main'));
    expect(await main.findByRole('link', { name: 'Continue' })).toHaveAttribute(
      'href',
      '/checkout',
    );
    await waitFor(() => expect(useSessionStore.getState().user?.emailVerified).toBe(true));
    // The token is renewed so that its claims carry the verified address too.
    await waitFor(() => expect(callsTo('POST', '/auth/refresh')).toHaveLength(2));
    expect(useSessionStore.getState().user?.emailVerified).toBe(true);
  });

  it('offers a new link when the token is invalid or used', async () => {
    server.use(
      http.post(`${API}/auth/verify-email`, () =>
        HttpResponse.json(
          errorEnvelope('VALIDATION_ERROR', 'The link is invalid or has expired.'),
          { status: 422 },
        ),
      ),
      http.post(`${API}/auth/resend-verification`, async ({ request }) => {
        await record(request);
        return HttpResponse.json(envelope({ sent: true }), { status: 202 });
      }),
    );
    const { user } = renderApp(`/verify-email?token=${TOKEN}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This link is invalid or has expired.',
    );
    await user.type(screen.getByLabelText('Email address'), 'asha@example.com');
    await user.click(screen.getByRole('button', { name: 'Send the link again' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'If asha@example.com belongs to an account',
    );
    expect(callsTo('POST', '/auth/resend-verification')[0]?.body).toEqual({
      email: 'asha@example.com',
    });
  });
});
