import { Link, useParams } from 'react-router';

import { ErrorState } from '@/components/feedback/ErrorState';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { useCategory } from '@/features/catalog';
import { PlacementBanners } from '@/features/cms';
import { ProductListing, useListingParams } from '@/features/products';
import { isNotFound } from '@/lib/apiClient';
import { OpenGraphMeta } from '@/lib/seo/OpenGraphMeta';
import { countActiveFilters } from '@/lib/urlState';

import { NotFoundContent } from './NotFoundPage';

/** `/c/:categorySlug` — one segment for every depth; the breadcrumb comes from the API. */
export function CategoryPage() {
  const { categorySlug = '' } = useParams();
  const category = useCategory(categorySlug);
  const params = useListingParams();

  if (category.isError) {
    return isNotFound(category.error) ? (
      <NotFoundContent
        title="Category not found"
        message="This category does not exist or is no longer available."
      />
    ) : (
      <ErrorState
        title="We could not load this category."
        error={category.error}
        onRetry={() => void category.refetch()}
      />
    );
  }

  const data = category.data;
  // R-31: only the plain first page is indexable; a filtered, sorted or later page is not.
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
            canonicalPath={`/c/${data.slug}`}
            noindex={!plain}
          />
          <OpenGraphMeta
            title={data.seo.title ?? data.name}
            description={data.seo.description ?? data.description}
            path={`/c/${data.slug}`}
            image={data.bannerImage?.url ?? data.image?.url}
          />
          <Breadcrumbs
            items={[
              { label: 'Home', to: '/' },
              ...data.breadcrumb.map((crumb) => ({ label: crumb.name, to: `/c/${crumb.slug}` })),
            ]}
          />
          <header className="pb-6 pt-2">
            <h1 className="mb-2">{data.name}</h1>
            {data.description && <p className="max-w-3xl text-ink-600">{data.description}</p>}
            {data.children.length > 0 && (
              <nav aria-label={`${data.name} sub-categories`} className="mt-4">
                <ul className="flex gap-2 overflow-x-auto pb-2">
                  {data.children.map((child) => (
                    <li key={child.id} className="flex-none">
                      <Link
                        to={`/c/${child.slug}`}
                        className="inline-flex h-8 items-center rounded-full border border-line-400 bg-white px-3 text-[13px] text-ink-900 no-underline hover:border-wine-700 hover:text-wine-700"
                      >
                        {child.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </header>
          {/* The optional banner of this category (CUSTOMER_WEBSITE_LAYOUT §8, R-22). */}
          <PlacementBanners
            placement="CATEGORY_TOP"
            categoryId={data.id}
            label={`${data.name} offers`}
            variant="category"
          />
        </>
      )}
      <ProductListing scope={{ category: categorySlug }} enabled={!category.isError} />
    </Container>
  );
}
