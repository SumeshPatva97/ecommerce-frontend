import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Container } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { JsonLd } from '@/components/ui/JsonLd';
import { Media } from '@/components/ui/Media';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  CategoryTiles,
  CollectionTiles,
  useCategoryTree,
  useCollections,
} from '@/features/catalog';
import { useBanners, usePublicSettings, type Banner } from '@/features/cms';
import { ProductRail, ProductRailSkeleton, useProductRail } from '@/features/products';
import { RecentlyViewedRail } from '@/features/recentlyViewed';
import { organizationJsonLd, webSiteJsonLd } from '@/lib/seo';

function SectionHead({
  eyebrow,
  title,
  action,
  centered = false,
}: {
  eyebrow: string;
  title: string;
  action?: ReactNode;
  centered?: boolean;
}) {
  return (
    <div
      className={
        centered
          ? 'mb-6 flex flex-col items-center text-center'
          : 'mb-6 flex items-end justify-between gap-4'
      }
    >
      <div>
        <p className="text-xs font-medium uppercase tracking-eyebrow text-gold-700">{eyebrow}</p>
        <h2>{title}</h2>
        {centered && (
          <span aria-hidden="true" className="mx-auto mt-3 block h-px w-14 bg-gold-500" />
        )}
      </div>
      {action}
    </div>
  );
}

/** Only a path inside this site becomes a router link; anything else is a plain external link. */
function BannerLink({ banner, children }: { banner: Banner; children: ReactNode }) {
  const href = banner.ctaHref;
  if (!href) return <>{children}</>;
  if (href.startsWith('/') && !href.startsWith('//')) return <Link to={href}>{children}</Link>;
  return (
    <a href={href} rel="noreferrer">
      {children}
    </a>
  );
}

function Hero({
  banners,
  firstCategorySlug,
}: {
  banners: Banner[];
  firstCategorySlug: string | undefined;
}) {
  if (banners.length > 0) {
    return (
      <section aria-label="Featured" className="flex snap-x snap-mandatory overflow-x-auto">
        {banners.map((banner, index) => (
          <div key={banner.id} className="w-full flex-none snap-start">
            <BannerLink banner={banner}>
              <picture>
                {banner.image.mobileUrl && (
                  <source media="(max-width: 767px)" srcSet={banner.image.mobileUrl} />
                )}
                <img
                  src={banner.image.desktopUrl ?? banner.image.mobileUrl ?? ''}
                  alt={banner.image.altText ?? banner.title ?? ''}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  fetchPriority={index === 0 ? 'high' : 'auto'}
                  className="aspect-[4/5] w-full object-cover md:aspect-video xl:aspect-[21/8]"
                />
              </picture>
            </BannerLink>
          </div>
        ))}
      </section>
    );
  }
  // No banner is published yet: a quiet default, without any claim the store has not made.
  return (
    <section aria-label="Welcome" className="relative">
      <Media
        src={null}
        alt=""
        ratio="21/8"
        rounded="none"
        className="aspect-[4/5] md:aspect-video xl:aspect-[21/8]"
      />
      <Container className="absolute inset-0 flex items-end pb-12 md:items-center md:pb-0">
        <div className="max-w-[520px] rounded-sm bg-ivory-50/90 p-5 md:bg-transparent md:p-0">
          <p className="text-xs font-medium uppercase tracking-eyebrow text-wine-700">New season</p>
          <p className="my-2 font-display text-[clamp(1.875rem,4.4vw,3.75rem)] font-semibold leading-tight text-wine-900">
            Jewellery for every celebration
          </p>
          {firstCategorySlug !== undefined && (
            <Link to={`/c/${firstCategorySlug}`} className={buttonClasses({ variant: 'primary' })}>
              Start exploring
            </Link>
          )}
        </div>
      </Container>
    </section>
  );
}

export function HomePage() {
  const settings = usePublicSettings();
  const tree = useCategoryTree();
  const banners = useBanners('HOME_HERO');
  const collections = useCollections({ featured: true });
  const newArrivals = useProductRail('new-arrivals', { sort: 'newest', limit: 8 });
  const bestSellers = useProductRail('best-sellers', { sort: 'best_selling', limit: 8 });

  const storeName = settings.data?.store?.name?.trim() || 'Store';
  const categories = (tree.data ?? []).filter((category) => category.showInMenu);

  return (
    <>
      <Seo title={`${storeName} — fashion jewellery`} canonicalPath="/" />
      <JsonLd data={organizationJsonLd(settings.data)} />
      <JsonLd data={webSiteJsonLd(settings.data)} />
      <h1 className="sr-only">{storeName} — fashion jewellery for every celebration</h1>

      {banners.isPending ? (
        <Skeleton className="aspect-[4/5] w-full rounded-none md:aspect-video xl:aspect-[21/8]" />
      ) : (
        <Hero banners={banners.data ?? []} firstCategorySlug={categories[0]?.slug} />
      )}

      {(tree.isPending || categories.length > 0) && (
        <section className="py-12 lg:py-16">
          <Container>
            <SectionHead eyebrow="Find your piece" title="Shop by Category" centered />
            {tree.isPending ? (
              <Skeleton className="h-28 w-full" />
            ) : (
              <CategoryTiles categories={categories} />
            )}
          </Container>
        </section>
      )}

      {(collections.data?.length ?? 0) > 0 && (
        <section className="py-12 lg:py-16">
          <Container>
            <SectionHead eyebrow="Curated for you" title="Featured Collections" />
            <CollectionTiles collections={collections.data ?? []} />
          </Container>
        </section>
      )}

      {(newArrivals.isPending || (newArrivals.data?.length ?? 0) > 0) && (
        <section className="py-12 lg:py-16">
          <Container>
            <SectionHead eyebrow="Just landed" title="New Arrivals" />
            {newArrivals.isPending ? (
              <ProductRailSkeleton />
            ) : (
              <ProductRail products={newArrivals.data ?? []} label="New arrivals" />
            )}
          </Container>
        </section>
      )}

      {(bestSellers.data?.length ?? 0) > 0 && (
        <section className="bg-blush-100 py-12 lg:py-16">
          <Container>
            <SectionHead eyebrow="Most loved" title="Best Sellers" />
            <ProductRail products={bestSellers.data ?? []} label="Best sellers" />
          </Container>
        </section>
      )}

      <RecentlyViewedRail contained />
    </>
  );
}
