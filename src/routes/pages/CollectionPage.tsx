import { useParams } from 'react-router';

import { ErrorState } from '@/components/feedback/ErrorState';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { useCollection } from '@/features/catalog';
import { ProductListing, useListingParams } from '@/features/products';
import { isNotFound } from '@/lib/apiClient';
import { OpenGraphMeta } from '@/lib/seo/OpenGraphMeta';
import { countActiveFilters } from '@/lib/urlState';

import { NotFoundContent } from './NotFoundPage';

/** `/collections/:slug`. */
export function CollectionPage() {
  const { slug = '' } = useParams();
  const collection = useCollection(slug);
  const params = useListingParams();

  if (collection.isError) {
    return isNotFound(collection.error) ? (
      <NotFoundContent
        title="Collection not found"
        message="This collection does not exist or is no longer available."
      />
    ) : (
      <ErrorState
        title="We could not load this collection."
        error={collection.error}
        onRetry={() => void collection.refetch()}
      />
    );
  }

  const data = collection.data;
  const plain = countActiveFilters(params) === 0 && params.sort === null && params.page === 1;

  return (
    <Container className="pb-12">
      {data === undefined ? (
        <div className="py-6">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="mt-6 h-10 w-64" />
        </div>
      ) : (
        <>
          <Seo
            title={data.seo.title ?? data.name}
            description={data.seo.description ?? data.description}
            canonicalPath={`/collections/${data.slug}`}
            noindex={!plain}
          />
          <OpenGraphMeta
            title={data.seo.title ?? data.name}
            description={data.seo.description ?? data.description}
            path={`/collections/${data.slug}`}
            image={data.heroImage?.url}
          />
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: data.name }]} />
          <header className="pb-6 pt-2">
            <p className="text-xs font-medium uppercase tracking-eyebrow text-gold-700">
              Collection
            </p>
            <h1 className="mb-2">{data.name}</h1>
            {data.description && <p className="max-w-3xl text-ink-600">{data.description}</p>}
          </header>
        </>
      )}
      <ProductListing scope={{ collection: slug }} />
    </Container>
  );
}
