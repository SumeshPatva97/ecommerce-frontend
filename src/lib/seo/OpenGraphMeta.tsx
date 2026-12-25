import { usePublicSettings } from '@/features/cms';

import { openGraphTags, type OpenGraphInput } from './openGraph';

/**
 * Open Graph and Twitter card tags of a page, next to its `<Seo>`. React 19 moves the `<meta>`
 * elements into `<head>`, updates them when the props change and removes them when the page
 * unmounts, so a client-side navigation leaves exactly one set: the new page's. A page renders
 * this once; `og:site_name` comes from the store settings.
 *
 * Imported from this file, not from `@/lib/seo`: the CMS feature itself uses `@/lib/seo`.
 */
export function OpenGraphMeta(props: Omit<OpenGraphInput, 'siteName'>) {
  const { data: settings } = usePublicSettings();
  const tags = openGraphTags({ ...props, siteName: settings?.store?.name });
  return (
    <>
      {tags.map((tag) =>
        tag.attribute === 'property' ? (
          <meta key={tag.key} property={tag.key} content={tag.content} />
        ) : (
          <meta key={tag.key} name={tag.key} content={tag.content} />
        ),
      )}
    </>
  );
}
