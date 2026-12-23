import { Link, useLocation } from 'react-router';

import { cn } from '@/lib/cn';

import { STEPS } from '../useCheckout';

/** Address → Delivery → Payment → Review (D-22). A finished step is a link back to it. */
export function CheckoutSteps({ completed }: { completed: number }) {
  const { pathname } = useLocation();
  const current = STEPS.findIndex((step) => step.path === pathname);
  return (
    <nav aria-label="Checkout steps">
      <ol className="flex flex-wrap gap-x-2 gap-y-1 text-sm">
        {STEPS.map((step, index) => {
          const isCurrent = index === current;
          const reachable = index <= completed && !isCurrent;
          const label = `${index + 1}. ${step.label}`;
          return (
            <li key={step.path} className="flex items-center gap-2">
              {index > 0 && (
                <span aria-hidden="true" className="text-line-400">
                  ›
                </span>
              )}
              {reachable ? (
                <Link to={step.path} className="text-wine-700 underline underline-offset-4">
                  {label}
                </Link>
              ) : (
                <span
                  aria-current={isCurrent ? 'step' : undefined}
                  className={cn(isCurrent ? 'font-semibold text-ink-900' : 'text-ink-600')}
                >
                  {label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
