import { EmptyState } from '@/components/feedback/EmptyState';
import { Container } from '@/components/layout/Container';
import { Seo } from '@/components/ui/Seo';
import { ProductListing, useListingParams } from '@/features/products';

const MIN_QUERY_LENGTH = 2;

/** `/search?q=` — never indexed. The API searches from two characters on. */
export function SearchPage() {
  const params = useListingParams();
  const q = params.q ?? '';
  const searchable = q.length >= MIN_QUERY_LENGTH;

  return (
    <Container className="pb-12">
      <Seo title={searchable ? `Search: ${q}` : 'Search'} noindex />
      <header className="pb-6 pt-8">
        <h1 className="mb-2">{searchable ? `Results for “${q}”` : 'Search'}</h1>
      </header>
      {searchable ? (
        <ProductListing scope={{}} />
      ) : (
        <EmptyState title="What are you looking for?">
          Type at least two characters in the search box above.
        </EmptyState>
      )}
    </Container>
  );
}
