import { useParams, useSearchParams } from 'react-router';

import { ErrorState } from '@/components/feedback/ErrorState';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import { AddToCart } from '@/features/cart';
import {
  BuyBox,
  ProductDetails,
  ProductGallery,
  ProductRail,
  ReviewsSection,
  imagesFor,
  initialVariant,
  selectValue,
  useProduct,
  useRelatedProducts,
} from '@/features/products';
import { PincodeCheck } from '@/features/shipping';
import { WishlistButton } from '@/features/wishlist';
import { isNotFound } from '@/lib/apiClient';

import { NotFoundContent } from './NotFoundPage';

function RelatedProducts({ slug }: { slug: string }) {
  const related = useRelatedProducts(slug);
  const products = related.data ?? [];
  if (products.length === 0) return null;
  return (
    <section aria-labelledby="related-title" className="py-12">
      <h2 id="related-title" className="mb-6">
        You may also like
      </h2>
      <ProductRail products={products} label="Related products" />
    </section>
  );
}

/**
 * `/p/:productSlug`. The chosen variant is part of the URL (`?variant=<sku>`), so a link to one
 * colour or size can be shared; the canonical URL leaves it out.
 */
export function ProductPage() {
  const { productSlug = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const product = useProduct(productSlug);

  if (product.isPending) {
    return (
      <Container className="py-6">
        <Skeleton className="h-4 w-56" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
          <Skeleton className="aspect-[4/5] w-full" />
          <div className="space-y-4">
            <Skeleton className="h-10 w-4/5" />
            <Skeleton className="h-8 w-2/5" />
            <Skeleton className="h-14 w-full" />
          </div>
        </div>
      </Container>
    );
  }

  if (product.isError) {
    return isNotFound(product.error) ? (
      <NotFoundContent
        title="This piece is no longer available"
        message="It may have sold out for good or been removed from the shop."
      />
    ) : (
      <ErrorState
        title="We could not load this product."
        error={product.error}
        onRetry={() => void product.refetch()}
      />
    );
  }

  const data = product.data;
  const variant = initialVariant(data, searchParams.get('variant'));
  const images = imagesFor(data, variant);

  const select = (axis: string, value: string): void => {
    if (variant === null) return;
    const next = selectValue(data, variant, axis, value);
    setSearchParams(
      (current) => {
        const updated = new URLSearchParams(current);
        updated.set('variant', next.sku);
        return updated;
      },
      { replace: true, preventScrollReset: true },
    );
  };

  return (
    <Container className="pb-12">
      <Seo
        title={data.seo.title ?? data.name}
        description={data.seo.description ?? data.shortDescription}
        canonicalPath={data.seo.canonicalPath || `/p/${data.slug}`}
      />
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          ...data.breadcrumb.map((crumb) => ({ label: crumb.name, to: `/c/${crumb.slug}` })),
          { label: data.name },
        ]}
      />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-12">
        <section aria-label="Product images">
          <ProductGallery key={variant?.id ?? 'none'} images={images} productName={data.name} />
        </section>
        <section aria-label="Product summary" className="lg:sticky lg:top-40">
          <BuyBox
            product={data}
            variant={variant}
            onSelect={select}
            actions={
              <>
                {variant !== null && (
                  <AddToCart
                    key={variant.id}
                    variantId={variant.id}
                    productName={data.name}
                    max={variant.availability.maxPurchasable}
                  />
                )}
                <WishlistButton productId={data.id} />
              </>
            }
          />
          <div className="mt-6">
            <PincodeCheck />
          </div>
        </section>
      </div>
      <div className="mt-12">
        <ProductDetails product={data} />
      </div>
      <ReviewsSection slug={data.slug} />
      <RelatedProducts slug={data.slug} />
    </Container>
  );
}
