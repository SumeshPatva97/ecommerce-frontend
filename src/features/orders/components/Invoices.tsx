import { useMutation } from '@tanstack/react-query';

import { FormAlert } from '@/components/feedback/FormAlert';
import { formatDate } from '@/lib/dates';
import { saveBlob } from '@/lib/download';
import { toProblem } from '@/lib/forms';

import { downloadInvoice } from '../api/ordersApi';
import type { OrderDetail } from '../types';

const NAMES = { TAX_INVOICE: 'Tax invoice', CREDIT_NOTE: 'Credit note' } as const;

/** The order's invoices and credit notes, each a PDF fetched with the customer's session. */
export function Invoices({ order }: { order: OrderDetail }) {
  const download = useMutation({
    mutationFn: async (doc: OrderDetail['invoices'][number]) => {
      const blob = await downloadInvoice(order.orderNumber, doc.invoiceNumber, doc.type);
      saveBlob(blob, `${doc.invoiceNumber.replaceAll('/', '-')}.pdf`);
    },
  });
  if (order.invoices.length === 0) return null;
  return (
    <section aria-labelledby="invoices-title" className="mt-8">
      <h2 id="invoices-title" className="mb-2 text-xl">
        Invoices
      </h2>
      <ul className="divide-y divide-line-200 border-y border-line-200">
        {order.invoices.map((doc) => (
          <li key={doc.invoiceNumber} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
            <span className="text-sm text-ink-900">
              {NAMES[doc.type]} {doc.invoiceNumber}
              <span className="text-ink-600"> · {formatDate(doc.issuedAt)}</span>
            </span>
            <button
              type="button"
              disabled={download.isPending}
              onClick={() => download.mutate(doc)}
              aria-label={`Download ${NAMES[doc.type].toLowerCase()} ${doc.invoiceNumber}`}
              className="ml-auto min-h-11 text-sm text-wine-700 underline underline-offset-4 disabled:opacity-50"
            >
              {download.isPending && download.variables === doc ? 'Preparing…' : 'Download PDF'}
            </button>
          </li>
        ))}
      </ul>
      {download.isError && <FormAlert className="mt-2" problem={toProblem(download.error)} />}
    </section>
  );
}
