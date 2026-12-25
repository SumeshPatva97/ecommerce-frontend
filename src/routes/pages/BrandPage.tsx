import { useParams } from 'react-router';

import { ErrorState } from '@/components/feedback/ErrorState';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { useBrands } from '@/features/catalog';
import { ProductListing, useListingParams } from '@/features/products';
import { OpenGraphMeta } from '@/lib/seo/OpenGraphMeta';
import { countActiveFilters } from '@/lib/urlState';

import { NotFoundContent } from './NotFoundPage';

/**
 * `/brands/:slug` — the products of one brand. The API has no single-brand endpoint, so the
 * brand is looked up in the list of all active brands; a slug that is not in it is a 404.
 */
export function BrandPage() {
  const { slug = '' } = useParams();
  const brands = useBrands();
  const params = useListingParams();

  if (brands.isError) {
    return (
      <ErrorState
        title="We could not load this brand."
        error={brands.error}
        onRetry={() => void brands.refetch()}
      />
    );
  }

  const brand = brands.data?.find((item) => item.slug === slug);
  if (brands.data !== undefined && brand === undefined) {
    return (
      <NotFoundContent
        title="Brand not found"
        message="This brand does not exist or is no longer available."
      />
    );
  }

  // R-31: only the plain first page is indexable. The brand itself is not a filter here.
  const plain =
    countActiveFilters({ ...params, brand: [] }) === 0 && params.sort === null && params.page === 1;

  return (
    <Container className="pb-12">
      {brand === undefined ? (
        <div className="py-6">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="mt-6 h-10 w-64" />
        </div>
      ) : (
        <>
          <Seo title={brand.name} canonicalPath={`/brands/${brand.slug}`} noindex={!plain} />
          <OpenGraphMeta
            title={brand.name}
            path={`/brands/${brand.slug}`}
            image={brand.logo?.url}
          />
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: brand.name }]} />
          <header className="flex items-center gap-4 pb-6 pt-2">
            {brand.logo && (
              // The name is in the heading next to it, so the logo adds nothing to read out.
              <img
                src={brand.logo.url}
                alt=""
                className="h-16 w-16 flex-none rounded-sm bg-white object-contain"
              />
            )}
            <div>
              <p className="text-xs font-medium uppercase tracking-eyebrow text-gold-700">Brand</p>
              <h1>{brand.name}</h1>
            </div>
          </header>
        </>
      )}
      {/* Products are asked for once the brand is known to exist. */}
      <ProductListing scope={{ brand: slug }} enabled={brand !== undefined} />
    </Container>
  );
}
