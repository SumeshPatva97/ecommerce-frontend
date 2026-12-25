import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { cn } from '@/lib/cn';

import { useBanners } from '../api/cmsQueries';
import { bannerAlt, bannerTarget } from '../banners';
import type { Banner, BannerPlacement } from '../types';

export function BannerLink({ banner, children }: { banner: Banner; children: ReactNode }) {
  const target = bannerTarget(banner.ctaHref);
  if (target === null) return <>{children}</>;
  if (target.internal) {
    return (
      <Link to={target.to} className="block">
        {children}
      </Link>
    );
  }
  return (
    <a href={target.href} rel="noreferrer" className="block">
      {children}
    </a>
  );
}

/** The desktop image, with the mobile image for narrow screens when there is one. */
export function BannerPicture({
  banner,
  className,
  priority = false,
}: {
  banner: Banner;
  className?: string;
  priority?: boolean;
}) {
  const src = banner.image.desktopUrl || banner.image.mobileUrl;
  if (!src) return null;
  return (
    <picture>
      {banner.image.mobileUrl && (
        <source media="(max-width: 767px)" srcSet={banner.image.mobileUrl} />
      )}
      <img
        src={src}
        alt={bannerAlt(banner)}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        className={cn('w-full object-cover', className)}
      />
    </picture>
  );
}

const VARIANTS = {
  /** `HOME_PROMO_STRIP`: a thin full-width strip. */
  strip: { section: '', image: 'aspect-[4/1] md:aspect-[12/1]' },
  /** `HOME_MID`: the promotional banner between the home sections. */
  promo: { section: 'py-6 lg:py-8', image: 'aspect-video rounded-sm md:aspect-[4/1]' },
  /** `CATEGORY_TOP`: the banner above one category's listing. */
  category: { section: 'pb-6', image: 'aspect-[2/1] rounded-sm md:aspect-[5/1]' },
} as const;

/**
 * The banners of one placement in a row that swipes when there are several. Nothing at all while
 * they load, when none is live, or when the request fails: a banner is never worth an error.
 */
export function PlacementBanners({
  placement,
  label,
  variant,
  categoryId,
  enabled = true,
  className,
}: {
  placement: BannerPlacement;
  /** The region's accessible name, e.g. "Offers". */
  label: string;
  variant: keyof typeof VARIANTS;
  categoryId?: string;
  enabled?: boolean;
  className?: string;
}) {
  const banners = useBanners(placement, { categoryId, enabled });
  const live = (banners.data ?? []).filter((banner) =>
    Boolean(banner.image.desktopUrl || banner.image.mobileUrl),
  );
  if (live.length === 0) return null;
  const style = VARIANTS[variant];
  return (
    <section aria-label={label} className={cn(style.section, className)}>
      <ul className="flex snap-x snap-mandatory gap-4 overflow-x-auto">
        {live.map((banner) => (
          <li key={banner.id} className="w-full flex-none snap-start">
            <BannerLink banner={banner}>
              <BannerPicture banner={banner} className={style.image} />
            </BannerLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
