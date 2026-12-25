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
  type CategoryNode,
} from '@/features/catalog';
import {
  BannerLink,
  BannerPicture,
  PlacementBanners,
  RichTextBlock,
  useBanners,
  useHomeBlocks,
  usePublicSettings,
  type Banner,
  type HomeBlock,
  type ProductRailSource,
} from '@/features/cms';
import { ProductRail, ProductRailSkeleton, useProductRail } from '@/features/products';
import { RecentlyViewedRail } from '@/features/recentlyViewed';
import { organizationJsonLd, webSiteJsonLd } from '@/lib/seo';
import { OpenGraphMeta } from '@/lib/seo/OpenGraphMeta';

const SECTION = 'py-12 lg:py-16';
const HERO_BOX = 'aspect-[4/5] w-full md:aspect-video xl:aspect-[21/8]';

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
              <BannerPicture banner={banner} priority={index === 0} className={HERO_BOX} />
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

/** The categories of the main menu: the top level of the tree, as the header shows them. */
function menuCategories(tree: CategoryNode[] | undefined): CategoryNode[] {
  return (tree ?? []).filter((category) => category.showInMenu);
}

/** Categories chosen by id, in the block's order, from anywhere in the tree. */
function chosenCategories(tree: CategoryNode[] | undefined, ids: string[]): CategoryNode[] {
  const byId = new Map<string, CategoryNode>();
  const visit = (nodes: CategoryNode[]) => {
    for (const node of nodes) {
      byId.set(node.id, node);
      visit(node.children);
    }
  };
  visit(tree ?? []);
  return ids.map((id) => byId.get(id)).filter((node): node is CategoryNode => node !== undefined);
}

function HeroSection() {
  const banners = useBanners('HOME_HERO');
  const tree = useCategoryTree();
  if (banners.isPending) return <Skeleton className={`${HERO_BOX} rounded-none`} />;
  return (
    <Hero banners={banners.data ?? []} firstCategorySlug={menuCategories(tree.data)[0]?.slug} />
  );
}

function CategorySection({
  title,
  categoryIds = null,
}: {
  title: string | null;
  categoryIds?: string[] | null;
}) {
  const tree = useCategoryTree();
  const categories =
    categoryIds === null ? menuCategories(tree.data) : chosenCategories(tree.data, categoryIds);
  if (!tree.isPending && categories.length === 0) return null;
  return (
    <section className={SECTION}>
      <Container>
        <SectionHead eyebrow="Find your piece" title={title ?? 'Shop by Category'} centered />
        {tree.isPending ? (
          <Skeleton className="h-28 w-full" />
        ) : (
          <CategoryTiles categories={categories} />
        )}
      </Container>
    </section>
  );
}

function CollectionSection({
  title,
  collectionIds = null,
}: {
  title: string | null;
  collectionIds?: string[] | null;
}) {
  // Chosen collections may not be featured ones, so then the whole list is asked for.
  const collections = useCollections({ featured: collectionIds === null });
  const all = collections.data ?? [];
  const shown =
    collectionIds === null
      ? all
      : collectionIds
          .map((id) => all.find((collection) => collection.id === id))
          .filter((collection) => collection !== undefined);
  if (shown.length === 0) return null;
  return (
    <section className={SECTION}>
      <Container>
        <SectionHead eyebrow="Curated for you" title={title ?? 'Featured Collections'} />
        <CollectionTiles collections={shown} />
      </Container>
    </section>
  );
}

const RAILS: Record<
  ProductRailSource,
  {
    eyebrow: string;
    title: string;
    /** The list's accessible name when the block gives no title of its own. */
    label: string;
    query: { sort?: 'newest' | 'best_selling'; isFeatured?: boolean };
    tinted: boolean;
    /** Show placeholders while the rail loads (the first rail, above the fold on most screens). */
    skeleton: boolean;
  }
> = {
  NEW_ARRIVALS: {
    eyebrow: 'Just landed',
    title: 'New Arrivals',
    label: 'New arrivals',
    query: { sort: 'newest' },
    tinted: false,
    skeleton: true,
  },
  BEST_SELLERS: {
    eyebrow: 'Most loved',
    title: 'Best Sellers',
    label: 'Best sellers',
    query: { sort: 'best_selling' },
    tinted: true,
    skeleton: false,
  },
  FEATURED: {
    eyebrow: 'Handpicked',
    title: 'Featured',
    label: 'Featured pieces',
    query: { isFeatured: true },
    tinted: false,
    skeleton: false,
  },
};

function ProductRailSection({
  source,
  title,
  limit = 8,
  viewAllPath = null,
}: {
  source: ProductRailSource;
  title: string | null;
  limit?: number;
  viewAllPath?: string | null;
}) {
  const rail = RAILS[source];
  const products = useProductRail(`home-${source}-${String(limit)}`, { ...rail.query, limit });
  const heading = title ?? rail.title;
  const count = products.data?.length ?? 0;
  if (count === 0 && !(rail.skeleton && products.isPending)) return null;
  return (
    <section className={rail.tinted ? `bg-blush-100 ${SECTION}` : SECTION}>
      <Container>
        <SectionHead
          eyebrow={rail.eyebrow}
          title={heading}
          action={
            viewAllPath !== null && (
              <Link to={viewAllPath} className="text-sm text-wine-700">
                View all<span className="sr-only"> {heading}</span>
              </Link>
            )
          }
        />
        {products.isPending ? (
          <ProductRailSkeleton />
        ) : (
          <ProductRail products={products.data ?? []} label={title ?? rail.label} />
        )}
      </Container>
    </section>
  );
}

/** `HOME_MID`, the promotional banner between the home sections (D-17 position 5). */
function PromoSection() {
  return (
    <Container>
      <PlacementBanners placement="HOME_MID" label="Promotions" variant="promo" />
    </Container>
  );
}

function Block({ block }: { block: HomeBlock }) {
  switch (block.type) {
    case 'HERO_CAROUSEL':
      return <HeroSection />;
    case 'CATEGORY_TILES':
      return <CategorySection title={block.title} categoryIds={block.categoryIds} />;
    case 'COLLECTION_TILES':
      return <CollectionSection title={block.title} collectionIds={block.collectionIds} />;
    case 'PRODUCT_RAIL':
      return (
        <ProductRailSection
          source={block.source}
          title={block.title}
          limit={block.limit}
          viewAllPath={block.viewAllPath}
        />
      );
    case 'PROMO_BANNER':
      return <PromoSection />;
    case 'RICH_TEXT':
      return (
        <RichTextBlock
          html={block.html}
          className={SECTION}
          heading={
            block.title !== null && <SectionHead eyebrow="From the studio" title={block.title} />
          }
        />
      );
  }
}

/**
 * The home page when the admin has not composed one, or `GET /cms/home` fails: the D-17 order of
 * the sections the storefront has, so the page is never empty.
 */
function FallbackHome() {
  return (
    <>
      <HeroSection />
      <CategorySection title={null} />
      <CollectionSection title={null} />
      <ProductRailSection source="NEW_ARRIVALS" title={null} />
      <PromoSection />
      <ProductRailSection source="BEST_SELLERS" title={null} />
    </>
  );
}

/**
 * `/` — built from the admin's homepage blocks (`GET /cms/home`, FR-SF-001) in their order; a
 * block the storefront cannot show is skipped. Without any block it can show, the fixed layout.
 */
export function HomePage() {
  const settings = usePublicSettings();
  const blocks = useHomeBlocks();
  // Asked for at once, not after the blocks: nearly every home opens with the hero.
  useBanners('HOME_HERO');

  const storeName = settings.data?.store?.name?.trim() || 'Store';
  const shown = blocks.data ?? [];

  return (
    <>
      <Seo title={`${storeName} — fashion jewellery`} canonicalPath="/" />
      <OpenGraphMeta title={`${storeName} — fashion jewellery`} path="/" />
      <JsonLd data={organizationJsonLd(settings.data)} />
      <JsonLd data={webSiteJsonLd(settings.data)} />
      <h1 className="sr-only">{storeName} — fashion jewellery for every celebration</h1>

      <PlacementBanners placement="HOME_PROMO_STRIP" label="Offers" variant="strip" />

      {blocks.isPending ? (
        <Skeleton className={`${HERO_BOX} rounded-none`} />
      ) : shown.length > 0 ? (
        shown.map((block, index) => <Block key={`${String(index)}-${block.key}`} block={block} />)
      ) : (
        <FallbackHome />
      )}

      <RecentlyViewedRail contained />
    </>
  );
}
