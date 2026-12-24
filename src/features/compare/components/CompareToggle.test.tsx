import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';

import { COMPARE_KEY, compareStore } from '../compareStore';
import { CompareLink } from './CompareLink';
import { CompareToggle } from './CompareToggle';

const earrings = { slug: 'earrings', name: 'Earrings' };
const necklaces = { slug: 'necklaces', name: 'Necklaces' };

const slugs = (): string[] => compareStore.entries().map((entry) => entry.slug);

/** The product page's button for the jhumkas, with the header link beside it. */
function show(category: typeof earrings | null = earrings) {
  render(
    <MemoryRouter>
      <CompareLink />
      <CompareToggle slug="kundan-pearl-jhumkas" name="Kundan Pearl Jhumkas" category={category} />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

afterEach(() => {
  window.localStorage.clear();
  compareStore.resetCache();
});

describe('CompareToggle', () => {
  it('adds the product, says how full the list is and links to it', async () => {
    const user = show();
    const button = screen.getByRole('button', { name: 'Add to compare' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('link', { name: /Compare,/ })).not.toBeInTheDocument();

    await user.click(button);
    expect(screen.getByRole('button', { name: 'Added to compare' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText(/1 of 4 in your compare list/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View compare list' })).toHaveAttribute(
      'href',
      '/compare',
    );
    expect(JSON.parse(window.localStorage.getItem(COMPARE_KEY) ?? 'null')).toEqual([
      { slug: 'kundan-pearl-jhumkas', category: earrings },
    ]);
    // The header entry appears with the count.
    expect(screen.getByRole('link', { name: 'Compare, 1 item' })).toHaveAttribute(
      'href',
      '/compare',
    );
  });

  it('takes the product off the list again', async () => {
    compareStore.add('kundan-pearl-jhumkas', earrings);
    compareStore.add('classic-pearl-studs', earrings);
    const user = show();
    expect(screen.getByRole('link', { name: 'Compare, 2 items' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Added to compare' }));
    expect(screen.getByRole('button', { name: 'Add to compare' })).toBeInTheDocument();
    expect(slugs()).toEqual(['classic-pearl-studs']);
  });

  it('says that four is the limit and replaces the oldest piece only when asked', async () => {
    for (const slug of ['a', 'b', 'c', 'd']) compareStore.add(slug, earrings);
    const user = show();

    await user.click(screen.getByRole('button', { name: 'Add to compare' }));
    expect(screen.getByText(/Your compare list is full \(4 of 4\)/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'compare list' })).toHaveAttribute('href', '/compare');
    expect(screen.getByRole('button', { name: 'Add to compare' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(slugs()).toEqual(['a', 'b', 'c', 'd']);

    await user.click(screen.getByRole('button', { name: 'Replace the oldest' }));
    expect(slugs()).toEqual(['b', 'c', 'd', 'kundan-pearl-jhumkas']);
    expect(screen.getByRole('button', { name: 'Added to compare' })).toBeInTheDocument();
    expect(screen.queryByText(/Your compare list is full/)).not.toBeInTheDocument();
    expect(screen.getByText(/4 of 4 in your compare list/)).toBeInTheDocument();
  });

  it('drops the "full" message once there is room again', async () => {
    for (const slug of ['a', 'b', 'c', 'd']) compareStore.add(slug, earrings);
    const user = show();
    await user.click(screen.getByRole('button', { name: 'Add to compare' }));
    expect(screen.getByText(/Your compare list is full/)).toBeInTheDocument();

    // Removed on the compare page, or in another tab.
    act(() => compareStore.remove('a'));
    expect(screen.getByRole('link', { name: 'Compare, 3 items' })).toBeInTheDocument();
    expect(screen.queryByText(/Your compare list is full/)).not.toBeInTheDocument();
  });

  it('keeps a comparison within one category and offers to start a new one', async () => {
    compareStore.add('temple-necklace', necklaces);
    const user = show();

    await user.click(screen.getByRole('button', { name: 'Add to compare' }));
    expect(screen.getByText('Your compare list is for Necklaces only.')).toBeInTheDocument();
    expect(slugs()).toEqual(['temple-necklace']);

    await user.click(
      screen.getByRole('button', { name: 'Start a new comparison with Kundan Pearl Jhumkas' }),
    );
    expect(slugs()).toEqual(['kundan-pearl-jhumkas']);
    expect(screen.getByRole('button', { name: 'Added to compare' })).toBeInTheDocument();
    expect(screen.queryByText(/only\./)).not.toBeInTheDocument();
  });

  it('adds a product without a category to any list', async () => {
    compareStore.add('temple-necklace', necklaces);
    const user = show(null);
    await user.click(screen.getByRole('button', { name: 'Add to compare' }));
    expect(slugs()).toEqual(['temple-necklace', 'kundan-pearl-jhumkas']);
  });
});
