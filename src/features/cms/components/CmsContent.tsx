import { useMemo } from 'react';

import { JsonLd } from '@/components/ui/JsonLd';
import { cn } from '@/lib/cn';
import { faqPageJsonLd } from '@/lib/seo';

import { renderRichText } from '../richText';

/** From this many `h2` headings on, a page gets an "On this page" list. */
const CONTENTS_FROM = 3;

/**
 * The body of a CMS page: the rich text at a readable width, with a list of its sections. An FAQ
 * page (`faq`) shows its questions as accordions and describes them for search engines as an
 * `FAQPage` (CUSTOMER_WEBSITE_LAYOUT §19).
 */
export function CmsContent({ html, faq = false }: { html: string; faq?: boolean }) {
  const { content, headings, questions, isEmpty } = useMemo(
    () => renderRichText(html, { faq }),
    [html, faq],
  );
  if (isEmpty) return <p className="text-ink-600">This page has no content yet.</p>;

  const withContents = headings.length >= CONTENTS_FROM;
  return (
    <div className={cn(withContents && 'xl:grid xl:grid-cols-[220px_minmax(0,720px)] xl:gap-12')}>
      {withContents && (
        <nav aria-label="On this page" className="mb-8 xl:sticky xl:top-40 xl:mb-0 xl:self-start">
          <h2 className="mb-3 font-body text-[13px] font-semibold uppercase tracking-[0.14em]">
            On this page
          </h2>
          <ul className="text-sm">
            {headings.map((heading) => (
              <li key={heading.id} className="py-1">
                <a href={`#${heading.id}`} className="text-ink-900 no-underline hover:underline">
                  {heading.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="max-w-[720px] break-words text-[17px] leading-relaxed">{content}</div>
      {faq && <JsonLd data={faqPageJsonLd(questions)} />}
    </div>
  );
}
