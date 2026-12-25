import { Menu } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { CartLink } from '@/features/cart';
import { useCategoryTree } from '@/features/catalog';
import { usePublicSettings } from '@/features/cms';
import { CompareLink } from '@/features/compare';
import { WishlistLink } from '@/features/wishlist';

import { AccountLink } from './AccountLink';
import { Container } from './Container';
import { MainNav } from './MainNav';
import { MobileNav } from './MobileNav';
import { SearchForm } from './SearchForm';

export const FALLBACK_STORE_NAME = 'Store';

/**
 * Sticky header: menu button (below desktop), search, wordmark, account, wishlist and cart
 * entries, category navigation.
 */
export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: tree } = useCategoryTree();
  const { data: settings } = usePublicSettings();
  const categories = (tree ?? []).filter((category) => category.showInMenu);
  const storeName = settings?.store?.name?.trim() || FALLBACK_STORE_NAME;

  return (
    <header className="sticky top-0 z-40 border-b border-line-200 bg-white">
      <Container className="grid h-16 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 xl:h-20 xl:grid-cols-[1fr_auto_1fr] xl:gap-3">
        <div className="flex items-center">
          <button
            type="button"
            aria-label="Open menu"
            aria-haspopup="dialog"
            onClick={() => setMenuOpen(true)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-900 hover:bg-wine-50 xl:hidden"
          >
            <Menu aria-hidden="true" className="h-[22px] w-[22px]" />
          </button>
          <SearchForm className="hidden w-full max-w-[340px] xl:block" />
        </div>
        <Link
          to="/"
          aria-label={`${storeName} home`}
          // The vertical padding makes the wordmark a 44 px touch target; it does not show.
          className="justify-self-center truncate py-2 font-display text-lg font-semibold uppercase tracking-[0.08em] text-wine-700 no-underline md:text-[26px] md:tracking-[0.14em]"
        >
          {storeName}
        </Link>
        <div className="flex items-center justify-end">
          <AccountLink />
          <CompareLink />
          <WishlistLink />
          <CartLink />
        </div>
      </Container>
      <Container className="pb-3 xl:hidden">
        <SearchForm />
      </Container>
      <MainNav categories={categories} />
      <MobileNav
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        categories={categories}
        storeName={storeName}
      />
    </header>
  );
}
