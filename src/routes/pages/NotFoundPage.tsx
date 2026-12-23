import { Link } from 'react-router';

import { Container } from '@/components/layout/Container';
import { buttonClasses } from '@/components/ui/Button';
import { Seo } from '@/components/ui/Seo';
import { useCategoryTree } from '@/features/catalog';

type Props = { title?: string; message?: string };

/** Used for unknown URLs and for a category, collection or product the API does not know. */
export function NotFoundContent({
  title = 'Page not found',
  message = 'The page you are looking for does not exist or has moved.',
}: Props) {
  const { data: tree } = useCategoryTree();
  const categories = (tree ?? []).filter((category) => category.showInMenu).slice(0, 6);
  return (
    <Container className="py-16 text-center">
      <Seo title={title} noindex />
      <h1>{title}</h1>
      <p className="mx-auto mt-3 max-w-md text-ink-600">{message}</p>
      <Link to="/" className={`${buttonClasses({ variant: 'primary' })} mt-6`}>
        Go to the home page
      </Link>
      {categories.length > 0 && (
        <nav aria-label="Popular categories" className="mt-10">
          <ul className="flex flex-wrap justify-center gap-2">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  to={`/c/${category.slug}`}
                  className="inline-flex h-8 items-center rounded-full border border-line-400 bg-white px-3 text-[13px] text-ink-900 no-underline hover:border-wine-700 hover:text-wine-700"
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </Container>
  );
}

export function NotFoundPage() {
  return <NotFoundContent />;
}
