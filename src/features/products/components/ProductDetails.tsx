import type { ReactNode } from 'react';

import type { ProductDetail } from '../types';

function Section({
  title,
  children,
  open = false,
}: {
  title: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details open={open} className="group/detail border-b border-line-200">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-medium">
        {title}
        <span aria-hidden="true" className="text-xl text-ink-600 group-open/detail:hidden">
          +
        </span>
        <span aria-hidden="true" className="hidden text-xl text-ink-600 group-open/detail:inline">
          –
        </span>
      </summary>
      <div className="pb-4 text-[15px] text-ink-600">{children}</div>
    </details>
  );
}

/**
 * Description, specifications, care and the legal particulars of the product. Text from the API
 * is rendered as plain text (line breaks kept); no HTML from the API is inserted into the page.
 */
export function ProductDetails({ product }: { product: ProductDetail }) {
  const legal = [
    ['Country of origin', product.legal.countryOfOrigin],
    [
      'Manufacturer',
      [product.legal.manufacturerName, product.legal.manufacturerAddress]
        .filter(Boolean)
        .join(', '),
    ],
    [
      'Importer',
      [product.legal.importerName, product.legal.importerAddress].filter(Boolean).join(', '),
    ],
  ].filter((row): row is [string, string] => typeof row[1] === 'string' && row[1] !== '');

  const hasDetails = Boolean(product.description) || product.specifications.length > 0;
  if (!hasDetails && !product.careInstructions && legal.length === 0) return null;

  const table = (rows: [string, string][]): ReactNode => (
    <table className="w-full text-left text-sm">
      <tbody>
        {rows.map(([name, value]) => (
          <tr key={name} className="border-t border-line-200 first:border-t-0">
            <th scope="row" className="w-2/5 py-2 pr-4 font-medium text-ink-900">
              {name}
            </th>
            <td className="py-2">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <section aria-label="Product information" className="max-w-3xl border-t border-line-200">
      {hasDetails && (
        <Section title="Product details" open>
          {product.description && <p className="mb-4 whitespace-pre-line">{product.description}</p>}
          {product.specifications.length > 0 &&
            table(product.specifications.map((spec) => [spec.attribute, spec.value]))}
        </Section>
      )}
      {product.careInstructions && (
        <Section title="Care instructions">
          <p className="whitespace-pre-line">{product.careInstructions}</p>
        </Section>
      )}
      {legal.length > 0 && <Section title="More information">{table(legal)}</Section>}
    </section>
  );
}
