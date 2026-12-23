import { env } from '@/config/env';

type Props = {
  title: string;
  description?: string | null;
  /** Path of the canonical URL, e.g. "/c/earrings". Leave out on pages that must not have one. */
  canonicalPath?: string;
  /** Filtered listings, search and error pages: "noindex,follow" (SEO_RENDERING_STRATEGY §6). */
  noindex?: boolean;
};

/**
 * Document metadata. React 19 moves `<title>`, `<meta>` and `<link>` into `<head>` by itself, so
 * no extra library is used (FRONTEND_STRUCTURE.md §3 proposed react-helmet-async). Outside
 * production every page is `noindex`.
 */
export function Seo({ title, description, canonicalPath, noindex = false }: Props) {
  const blocked = noindex || env.appEnv !== 'production';
  return (
    <>
      <title>{title}</title>
      {description ? <meta name="description" content={description} /> : null}
      <meta name="robots" content={blocked ? 'noindex,follow' : 'index,follow'} />
      {canonicalPath !== undefined && !noindex ? (
        <link rel="canonical" href={`${env.siteUrl}${canonicalPath}`} />
      ) : null}
    </>
  );
}
