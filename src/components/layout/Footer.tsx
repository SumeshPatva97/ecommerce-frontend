import { Link } from 'react-router';

import { useCategoryTree } from '@/features/catalog';
import {
  ABOUT_PAGES,
  HELP_PAGES,
  LEGAL_PAGES,
  usePublicSettings,
  type PageLink,
} from '@/features/cms';

import { Container } from './Container';
import { FALLBACK_STORE_NAME } from './Header';

const heading = 'mb-4 font-body text-sm font-semibold uppercase tracking-[0.08em] text-gold-500';
const link = 'text-wine-100 no-underline hover:underline';

/** Not a CMS page: the customer's own orders, behind the sign-in. */
const TRACK_ORDER: PageLink = { label: 'Track order', to: '/account/orders' };

function LinkColumn({ title, links }: { title: string; links: readonly PageLink[] }) {
  return (
    <nav aria-label={title}>
      <h2 className={heading}>{title}</h2>
      <ul>
        {links.map((item) => (
          <li key={item.to} className="py-1 text-sm">
            <Link to={item.to} className={link}>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Footer: the shop links from the category tree, the help, about and legal pages written in the
 * admin panel (CMS; fixed slugs, see `features/cms/pageLinks.ts`), and the store's own details
 * from the settings.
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
        <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <p className="font-display text-[26px] font-semibold uppercase tracking-[0.14em] text-white">
              {storeName}
            </p>
            {(supportEmail || supportPhone) && (
              <div className="mt-6">
                <h2 className={heading}>Contact</h2>
                <ul className="text-sm">
                  {supportEmail && (
                    <li className="py-1">
                      <a href={`mailto:${supportEmail}`} className={link}>
                        {supportEmail}
                      </a>
                    </li>
                  )}
                  {supportPhone && (
                    <li className="py-1">
                      <a href={`tel:${supportPhone}`} className={link}>
                        {supportPhone}
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </div>
          {categories.length > 0 && (
            <LinkColumn
              title="Shop"
              links={categories.map((category) => ({
                label: category.name,
                to: `/c/${category.slug}`,
              }))}
            />
          )}
          <LinkColumn title="Help" links={[TRACK_ORDER, ...HELP_PAGES]} />
          <LinkColumn title="About" links={ABOUT_PAGES} />
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-wine-100/20 pt-6 text-[13px] text-wine-200">
          <span>
            © {new Date().getFullYear()} {storeName}. All rights reserved.
          </span>
          <nav aria-label="Legal">
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {LEGAL_PAGES.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="text-wine-200 no-underline hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {settings?.tax?.pricesIncludeTax === true && (
            <span>Prices are inclusive of all taxes</span>
          )}
        </div>
      </Container>
    </footer>
  );
}
