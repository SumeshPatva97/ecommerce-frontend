import { useParams } from 'react-router';

import { ErrorState } from '@/components/feedback/ErrorState';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { CmsContent, isFaqPage, useCmsPage } from '@/features/cms';
import { isNotFound } from '@/lib/apiClient';
import { formatDate } from '@/lib/dates';
import { OpenGraphMeta } from '@/lib/seo/OpenGraphMeta';

import { NotFoundContent } from './NotFoundPage';

/**
 * What the API accepts as a page slug (ecommerce-api `lib/slug.ts`). Anything else cannot name a
 * page and is not asked for: the API would answer it with a validation error, not with a 404.
 */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_MAX = 160;

/**
 * `/pages/:slug` — a page written in the admin panel: policies, about, FAQs. Only published
 * pages are answered by the API; a draft or an unknown slug is a 404 here too.
 */
export function CmsPage() {
  // The API lower-cases the slug itself, so "/pages/About-Us" is the same page.
  const slug = (useParams().slug ?? '').toLowerCase();
  const known = slug.length <= SLUG_MAX && SLUG.test(slug);
  const page = useCmsPage(slug, known);

  if (!known || (page.isError && isNotFound(page.error))) {
    return <NotFoundContent />;
  }
  if (page.isError) {
    return (
      <ErrorState
        title="We could not load this page."
        error={page.error}
        onRetry={() => void page.refetch()}
      />
    );
  }
  if (page.isPending) {
    return (
      <Container className="py-6">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="mt-6 h-10 w-72 max-w-full" />
        <div role="status" aria-label="Loading page" className="mt-8 max-w-[720px] space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      </Container>
    );
  }

  const data = page.data;
  const updated = data.pageType === 'POLICY' ? formatDate(data.updatedAt) : '';
  return (
    <Container className="pb-12">
      <Seo
        title={data.seo.title?.trim() || data.title}
        description={data.seo.description}
        canonicalPath={`/pages/${data.slug}`}
      />
      <OpenGraphMeta
        title={data.seo.title?.trim() || data.title}
        description={data.seo.description}
        path={`/pages/${data.slug}`}
      />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: data.title }]} />
      <header className="pb-6 pt-2">
        <h1>{data.title}</h1>
        {/* A policy says when it last changed; other pages do not need to. */}
        {updated !== '' && <p className="mt-2 text-sm text-ink-600">Last updated: {updated}</p>}
      </header>
      <CmsContent html={data.bodyHtml} faq={isFaqPage(data)} />
    </Container>
  );
}
