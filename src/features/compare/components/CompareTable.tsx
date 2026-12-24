import { X } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import { Button, buttonClasses } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { Price } from '@/components/ui/Price';
import { Rating } from '@/components/ui/Rating';
import { Skeleton } from '@/components/ui/Skeleton';
import { imagesFor, initialVariant, type ProductDetail } from '@/features/products';
import { isNotFound } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import { toPaise } from '@/lib/money';

import { useComparedProducts } from '../api/compareQueries';
import { compareStore, type CompareEntry } from '../compareStore';

/** What is known about one compared product right now. */
type Column =
  | { slug: string; state: 'ready'; product: ProductDetail }
  | { slug: string; state: 'loading' }
  | { slug: string; state: 'gone' }
  | { slug: string; state: 'failed'; retry: () => void };

/** A cell: what is shown, and the plain text two products are told apart by. */
type Cell = { text: string; node: ReactNode };
type Row = { label: string; cell: (product: ProductDetail) => Cell };

const none: Cell = {
  text: '',
  node: (
    <span className="text-ink-600">
      <span aria-hidden="true">—</span>
      <span className="sr-only">Not specified</span>
    </span>
  ),
};

const plain = (value: string | undefined): Cell =>
  value === undefined || value.trim() === '' ? none : { text: value, node: value };

/**
 * The lowest price among the variants, as the API sent it, with "From" when they differ — what
 * a product card shows. Nothing is calculated: amounts are only compared.
 */
function priceCell(product: ProductDetail): Cell {
  let lowest: { variant: ProductDetail['variants'][number]; paise: number } | null = null;
  let differ = false;
  for (const variant of product.variants) {
    const paise = toPaise(variant.effectivePrice);
    if (paise === null) continue;
    if (lowest !== null && paise !== lowest.paise) differ = true;
    if (lowest === null || paise < lowest.paise) lowest = { variant, paise };
  }
  if (lowest === null) return none;
  const { variant } = lowest;
  return {
    text: `${differ ? 'from ' : ''}${variant.effectivePrice}`,
    node: (
      <Price
        now={variant.effectivePrice}
        mrp={differ ? null : variant.mrp}
        discountPercent={differ ? 0 : variant.discountPercent}
        from={differ}
      />
    ),
  };
}

function ratingCell(product: ProductDetail): Cell {
  const { average, count } = product.rating;
  if (count <= 0) return { text: '', node: <span className="text-ink-600">No reviews yet</span> };
  return { text: average, node: <Rating average={average} count={count} className="text-sm" /> };
}

function brandCell(product: ProductDetail): Cell {
  const brand = product.brand;
  if (brand === null) return none;
  return {
    text: brand.name,
    node: (
      <Link to={`/brands/${brand.slug}`} className="text-ink-900 underline underline-offset-4">
        {brand.name}
      </Link>
    ),
  };
}

/** The stock state of the product as a whole; the exact stock is never sent by the API. */
function availabilityCell(product: ProductDetail): Cell {
  const inStock = product.variants
    .map((variant) => variant.availability.status)
    .filter((status) => status !== 'OUT_OF_STOCK');
  if (inStock.length === 0) {
    return { text: 'Sold out', node: <span className="text-ink-600">Sold out</span> };
  }
  if (inStock.every((status) => status === 'LOW_STOCK')) {
    return {
      text: 'Only a few left',
      node: <span className="text-warning-700">Only a few left</span>,
    };
  }
  return { text: 'In stock', node: <span className="text-success-600">In stock</span> };
}

/** A specification of the product, or the options it comes in (sizes, colours). */
function attributeCell(product: ProductDetail, name: string): Cell {
  const specification = product.specifications.find((item) => item.attribute === name);
  if (specification !== undefined) return plain(specification.value);
  const axis = product.attributeAxes.find((item) => item.name === name);
  return plain(axis?.values.map((value) => value.label).join(', '));
}

/** Price, rating and brand, then every attribute any of the products has, then the stock. */
function rowsFor(products: ProductDetail[]): Row[] {
  // Nothing loaded (yet), or nothing left in the shop: no rows of empty cells.
  if (products.length === 0) return [];
  const names: string[] = [];
  for (const product of products) {
    for (const name of [
      ...product.specifications.map((item) => item.attribute),
      ...product.attributeAxes.map((item) => item.name),
    ]) {
      if (!names.includes(name)) names.push(name);
    }
  }
  return [
    { label: 'Price', cell: priceCell },
    { label: 'Rating', cell: ratingCell },
    ...(products.some((product) => product.brand !== null)
      ? [{ label: 'Brand', cell: brandCell }]
      : []),
    ...names.map((name) => ({
      label: name,
      cell: (product: ProductDetail) => attributeCell(product, name),
    })),
    { label: 'Availability', cell: availabilityCell },
  ];
}

const removeClasses =
  'absolute right-1 top-1 inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-600 hover:bg-wine-50 hover:text-wine-700';

function ColumnHeader({ column }: { column: Column }) {
  const remove = (label: string): ReactNode => (
    <button
      type="button"
      aria-label={label}
      className={removeClasses}
      onClick={() => compareStore.remove(column.slug)}
    >
      <X aria-hidden="true" className="h-4 w-4" />
    </button>
  );

  if (column.state === 'ready') {
    const { product } = column;
    const image = imagesFor(product, initialVariant(product, null))[0];
    return (
      <>
        {remove(`Remove ${product.name} from compare`)}
        <Link to={`/p/${product.slug}`} tabIndex={-1} aria-hidden="true" className="block w-24">
          <Media src={image?.thumbUrl} alt="" sizes="96px" />
        </Link>
        <Link
          to={`/p/${product.slug}`}
          className="mt-2 block font-medium text-ink-900 no-underline hover:text-wine-700"
        >
          {product.name}
        </Link>
      </>
    );
  }
  if (column.state === 'loading') {
    return (
      <div role="status" aria-label="Loading product">
        <Skeleton className="aspect-[4/5] w-24" />
        <Skeleton className="mt-2 h-4 w-32" />
      </div>
    );
  }
  return (
    <>
      {remove(`Remove ${column.slug} from compare`)}
      <p className="pr-9 font-medium text-ink-900">
        {column.state === 'gone' ? 'No longer available' : 'Could not be loaded'}
      </p>
      <p className="mt-1 text-[13px] text-ink-600">
        {column.state === 'gone'
          ? 'This piece has been removed from the shop.'
          : 'Please check your connection.'}
      </p>
      {column.state === 'failed' && (
        <Button variant="secondary" size="sm" className="mt-2" onClick={column.retry}>
          Try again
        </Button>
      )}
    </>
  );
}

const labelCell =
  'sticky left-0 z-10 w-24 min-w-24 border-b border-line-200 bg-ivory-50 px-2 py-3 text-left align-top text-[13px] font-medium text-ink-600 md:w-40 md:min-w-40 md:px-3';
const valueCell = 'min-w-[9.5rem] border-b border-line-200 px-3 py-3 text-left align-top';

/**
 * The comparison itself (CUSTOMER_WEBSITE_LAYOUT §13): one column per product, one row per
 * attribute. On a narrow screen the table scrolls sideways and the row names stay in place.
 */
export function CompareTable({ entries }: { entries: readonly CompareEntry[] }) {
  const queries = useComparedProducts(entries.map((entry) => entry.slug));
  const [highlight, setHighlight] = useState(false);
  const highlightId = useId();

  const columns: Column[] = entries.map((entry, index) => {
    const query = queries[index];
    if (query?.data !== undefined) {
      return { slug: entry.slug, state: 'ready', product: query.data };
    }
    if (query?.isError === true) {
      return isNotFound(query.error)
        ? { slug: entry.slug, state: 'gone' }
        : { slug: entry.slug, state: 'failed', retry: () => void query.refetch() };
    }
    return { slug: entry.slug, state: 'loading' };
  });
  const products = columns.flatMap((column) => (column.state === 'ready' ? [column.product] : []));
  const rows = rowsFor(products);

  return (
    <div>
      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Product comparison</caption>
          <thead>
            <tr>
              <td className={cn(labelCell, 'border-b-2')} />
              {columns.map((column) => (
                <th
                  key={column.slug}
                  scope="col"
                  className={cn(valueCell, 'relative border-b-2 font-normal')}
                >
                  <ColumnHeader column={column} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => {
              const cells = columns.map((column) =>
                column.state === 'ready' ? row.cell(column.product) : null,
              );
              const texts = cells.flatMap((cell) => (cell === null ? [] : [cell.text]));
              const differs = new Set(texts).size > 1;
              const marked = highlight && differs;
              return (
                // An attribute may carry the name of a fixed row, so the label alone is no key.
                <tr key={`${rowIndex}:${row.label}`}>
                  <th scope="row" className={cn(labelCell, marked && 'bg-gold-100 text-ink-900')}>
                    {row.label}
                  </th>
                  {columns.map((column, index) => (
                    <td key={column.slug} className={cn(valueCell, marked && 'bg-gold-100')}>
                      {cells[index]?.node}
                    </td>
                  ))}
                </tr>
              );
            })}
            <tr>
              <td className={cn(labelCell, 'border-b-0')} />
              {columns.map((column) => (
                <td key={column.slug} className={cn(valueCell, 'border-b-0')}>
                  {column.state === 'ready' && (
                    <Link
                      to={`/p/${column.product.slug}`}
                      aria-label={`View product: ${column.product.name}`}
                      className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                    >
                      View product
                    </Link>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {products.length > 1 && (
        <label
          htmlFor={highlightId}
          className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm"
        >
          <input
            id={highlightId}
            type="checkbox"
            checked={highlight}
            onChange={(event) => setHighlight(event.target.checked)}
            className="h-[18px] w-[18px] accent-wine-700"
          />
          Highlight differences
        </label>
      )}
    </div>
  );
}
