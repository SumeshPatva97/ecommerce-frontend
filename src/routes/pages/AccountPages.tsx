import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { ErrorState } from '@/components/feedback/ErrorState';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  AddressBook,
  ChangePasswordForm,
  PreferencesForm,
  ProfileForm,
  SessionsList,
  useMe,
  usePreferences,
} from '@/features/account';
import { ResendVerification } from '@/features/auth';

function Section({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section className="border border-line-200 bg-white p-5 md:p-8">
      <h2 className="text-2xl">{title}</h2>
      {intro !== undefined && <p className="mt-2 text-sm text-ink-600">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="mb-6 text-[32px] leading-tight md:text-[40px]">{children}</h1>;
}

const CARDS = [
  { to: '/account/orders', title: 'Orders', text: 'Track, cancel or download an invoice.' },
  { to: '/account/reviews', title: 'Reviews', text: 'What you wrote about pieces you received.' },
  {
    to: '/account/profile',
    title: 'Profile & password',
    text: 'Your name, mobile number and password.',
  },
  { to: '/account/addresses', title: 'Addresses', text: 'Where your orders are delivered.' },
  { to: '/account/security', title: 'Devices', text: 'Where you are signed in.' },
  { to: '/account/notifications', title: 'Notifications', text: 'Which messages you receive.' },
] as const;

export function AccountOverviewPage() {
  const { data: me, isPending, isError, error, refetch } = useMe();
  return (
    <>
      <Seo title="Your account" noindex />
      <PageTitle>{me ? `Hello, ${me.firstName}` : 'Your account'}</PageTitle>
      {isPending && <Skeleton className="h-24" />}
      {isError && (
        <ErrorState
          title="We could not load your account."
          error={error}
          onRetry={() => void refetch()}
        />
      )}
      {me && !me.emailVerified && (
        <div className="mb-6 border border-warning-600 bg-warning-50 p-5">
          <h2 className="font-body text-base font-semibold text-ink-900">
            Please verify your email address
          </h2>
          <p className="mt-1 text-sm text-ink-900">
            We sent a link to {me.email}. You need a verified address to place an order.
          </p>
          <div className="mt-4 max-w-sm">
            <ResendVerification email={me.email} />
          </div>
        </div>
      )}
      {me && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {CARDS.map((card) => (
            <li key={card.to}>
              <Link
                to={card.to}
                className="block h-full border border-line-200 bg-white p-5 text-ink-900 no-underline hover:border-wine-700"
              >
                <span className="block font-display text-xl">{card.title}</span>
                <span className="mt-1 block text-sm text-ink-600">{card.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ProfilePage() {
  const { data: me, isPending, isError, error, refetch } = useMe();
  return (
    <>
      <Seo title="Profile & password" noindex />
      <PageTitle>Profile &amp; password</PageTitle>
      <div className="space-y-6">
        <Section title="Your details">
          {isPending && <Skeleton className="h-48" />}
          {isError && (
            <ErrorState
              title="We could not load your details."
              error={error}
              onRetry={() => void refetch()}
            />
          )}
          {me && <ProfileForm key={me.id} me={me} />}
        </Section>
        <Section title="Change password">
          <ChangePasswordForm />
        </Section>
      </div>
    </>
  );
}

export function AddressesPage() {
  return (
    <>
      <Seo title="Addresses" noindex />
      <PageTitle>Addresses</PageTitle>
      <AddressBook />
    </>
  );
}

export function SecurityPage() {
  return (
    <>
      <Seo title="Devices" noindex />
      <PageTitle>Devices</PageTitle>
      <p className="mb-6 max-w-2xl text-sm text-ink-600">
        These devices are signed in to your account. If you do not recognise one, sign it out and
        change your password.
      </p>
      <SessionsList />
    </>
  );
}

export function NotificationsPage() {
  const { data, isPending, isError, error, refetch } = usePreferences();
  return (
    <>
      <Seo title="Notifications" noindex />
      <PageTitle>Notifications</PageTitle>
      <Section title="What we may send you">
        {isPending && <Skeleton className="h-48" />}
        {isError && (
          <ErrorState
            title="We could not load your choices."
            error={error}
            onRetry={() => void refetch()}
          />
        )}
        {data && <PreferencesForm preferences={data} />}
      </Section>
    </>
  );
}
