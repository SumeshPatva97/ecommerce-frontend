import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Accordion, AccordionItem } from './Accordion';

function show() {
  render(
    <Accordion>
      <AccordionItem title="How long does delivery take?">
        <p>Three to six working days.</p>
      </AccordionItem>
      <AccordionItem title="Can I pay on delivery?" level={4} defaultOpen>
        <p>Where the courier offers it.</p>
      </AccordionItem>
    </Accordion>,
  );
  return userEvent.setup();
}

describe('Accordion', () => {
  it('keeps each question a heading with a button that says whether its answer is shown', () => {
    show();
    const delivery = screen.getByRole('button', { name: 'How long does delivery take?' });
    expect(delivery.closest('h3')).not.toBeNull();
    expect(delivery).toHaveAttribute('aria-expanded', 'false');
    const panel = document.getElementById(delivery.getAttribute('aria-controls') ?? '');
    expect(panel).toHaveTextContent('Three to six working days.');
    expect(panel).not.toBeVisible();

    // The level is the caller's; an item can start open.
    const cod = screen.getByRole('heading', { level: 4, name: 'Can I pay on delivery?' });
    expect(screen.getByRole('button', { name: 'Can I pay on delivery?' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(cod).toBeInTheDocument();
    expect(screen.getByText('Where the courier offers it.')).toBeVisible();
  });

  it('opens and closes with a click, Enter or Space, one item at a time', async () => {
    const user = show();
    const delivery = screen.getByRole('button', { name: 'How long does delivery take?' });

    await user.click(delivery);
    expect(delivery).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Three to six working days.')).toBeVisible();
    // Opening one leaves the others as they were.
    expect(screen.getByText('Where the courier offers it.')).toBeVisible();

    await user.keyboard('{Enter}');
    expect(delivery).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Three to six working days.')).not.toBeVisible();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Can I pay on delivery?' })).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByText('Where the courier offers it.')).not.toBeVisible();
  });
});
