import { Container } from '@/components/layout/Container';
import { Button } from '@/components/ui/Button';

/** Shown when a page fails to render or its code cannot be loaded. */
export function RouteErrorPage() {
  return (
    <Container className="py-16 text-center">
      <title>Something went wrong</title>
      <meta name="robots" content="noindex,follow" />
      <h1>Something went wrong</h1>
      <p className="mx-auto mt-3 max-w-md text-ink-600">
        This page could not be shown. Please reload; if it keeps happening, try again a little
        later.
      </p>
      <Button className="mt-6" onClick={() => window.location.reload()}>
        Reload the page
      </Button>
    </Container>
  );
}
