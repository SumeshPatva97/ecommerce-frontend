import { Link } from 'react-router';

import { useCategoryTree } from '@/features/catalog';
import { usePublicSettings } from '@/features/cms';

import { Container } from './Container';
import { FALLBACK_STORE_NAME } from './Header';

/**
 * Footer with what exists today: the shop links and the store's own details from the settings.
 * Help and company links follow with the CMS pages (milestone SF-6).
 */
export function Footer() {
  const { data: tree } = useCategoryTree();
  const { data: settings } = usePublicSettings();
  const storeName = settings?.store?.name?.trim() || FALLBACK_STORE_NAME;
  const supportEmail = settings?.store?.supportEmail?.trim();
  const supportPhone = settings?.store?.supportPhone?.trim();
  const categories = (tree ?? []).filter((category) => category.showInMenu);

  return (
    <footer className="mt-16 bg-wine-900 pb-6 pt-16 text-wine-100">
      <Container>
        <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="font-display text-[26px] font-semibold uppercase tracking-[0.14em] text-white">
              {storeName}
            </p>
          </div>
          {categories.length > 0 && (
            <nav aria-label="Shop">
              <h2 className="mb-4 font-body text-sm font-semibold uppercase tracking-[0.08em] text-gold-500">
                Shop
              </h2>
              <ul>
                {categories.map((category) => (
                  <li key={category.id} className="py-1 text-sm">
                    <Link
                      to={`/c/${category.slug}`}
                      className="text-wine-100 no-underline hover:underline"
                    >
                      {category.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {(supportEmail || supportPhone) && (
            <div>
              <h2 className="mb-4 font-body text-sm font-semibold uppercase tracking-[0.08em] text-gold-500">
                Contact
              </h2>
              <ul className="text-sm">
                {supportEmail && (
                  <li className="py-1">
                    <a
                      href={`mailto:${supportEmail}`}
                      className="text-wine-100 no-underline hover:underline"
                    >
                      {supportEmail}
                    </a>
                  </li>
                )}
                {supportPhone && (
                  <li className="py-1">
                    <a
                      href={`tel:${supportPhone}`}
                      className="text-wine-100 no-underline hover:underline"
                    >
                      {supportPhone}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
        <div className="mt-10 flex flex-wrap justify-between gap-4 border-t border-wine-100/20 pt-6 text-[13px] text-wine-200">
          <span>
            © {new Date().getFullYear()} {storeName}. All rights reserved.
          </span>
          {settings?.tax?.pricesIncludeTax === true && (
            <span>Prices are inclusive of all taxes</span>
          )}
        </div>
      </Container>
    </footer>
  );
}
