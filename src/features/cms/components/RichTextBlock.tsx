import { useMemo, type ReactNode } from 'react';

import { Container } from '@/components/layout/Container';

import { renderRichText } from '../richText';

/**
 * A `RICH_TEXT` homepage block: the same allow-list rebuild as a CMS page (`richText.ts`), at a
 * readable width, without the page's "On this page" list. Nothing at all — no section, no heading
 * — when the text has no content once rebuilt.
 */
export function RichTextBlock({
  html,
  heading,
  className,
}: {
  html: string;
  heading?: ReactNode;
  className?: string;
}) {
  const { content, isEmpty } = useMemo(() => renderRichText(html), [html]);
  if (isEmpty) return null;
  return (
    <section className={className}>
      <Container>
        {heading}
        <div className="max-w-[720px] break-words text-[17px] leading-relaxed">{content}</div>
      </Container>
    </section>
  );
}
