import { serializeJsonLd, type JsonLdNode } from '@/lib/seo';

/**
 * One block of structured data for search engines. Renders nothing for `null`, so a page can
 * pass a builder's result straight in. The text is the serialised object with `<`, `>` and `&`
 * escaped — product text cannot end the script element — and a JSON-LD script is data: the
 * browser never runs it.
 */
export function JsonLd({ data }: { data: JsonLdNode | null | undefined }) {
  if (data === null || data === undefined) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
