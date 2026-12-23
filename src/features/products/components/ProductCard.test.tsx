import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { card } from '../../../../tests/msw/fixtures';
import type { ProductCardDto } from '../types';
import { ProductCard } from './ProductCard';

const show = (product: ProductCardDto) =>
  render(
    <MemoryRouter>
      <ProductCard product={product} />
    </MemoryRouter>,
  );

describe('ProductCard', () => {
  it('shows name, price, MRP and discount as the API sent them, and links to the product page', () => {
    show(card());
    expect(screen.getByRole('heading', { name: 'Kundan Pearl Jhumkas' })).toBeInTheDocument();
    expect(screen.getByText('₹1,349')).toBeInTheDocument();
    expect(screen.getByText('₹1,499')).toBeInTheDocument();
    expect(screen.getByText('10% off')).toBeInTheDocument();
    expect(screen.getByText('10% Off')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kundan Pearl Jhumkas' })).toHaveAttribute(
      'href',
      '/p/kundan-pearl-jhumkas',
    );
    expect(
      screen.getByRole('link', { name: 'View details: Kundan Pearl Jhumkas' }),
    ).toHaveAttribute('href', '/p/kundan-pearl-jhumkas');
  });

  it('shows no MRP and no discount when the price is not reduced', () => {
    const base = card();
    show(
      card({
        price: {
          ...base.price,
          min: '799.00',
          max: '799.00',
          mrpMin: '799.00',
          mrpMax: '799.00',
          discountPercentMax: 0,
        },
      }),
    );
    expect(screen.getByText('₹799')).toBeInTheDocument();
    expect(screen.queryByText(/% off/i)).not.toBeInTheDocument();
    expect(screen.queryByText('MRP')).not.toBeInTheDocument();
  });

  it('says "From" and hides the MRP for a product whose variants differ in price', () => {
    const base = card();
    show(card({ price: { ...base.price, min: '1899.00', max: '2499.00', hasRange: true } }));
    expect(screen.getByText('From')).toBeInTheDocument();
    expect(screen.getByText('₹1,899')).toBeInTheDocument();
    expect(screen.queryByText('₹1,499')).not.toBeInTheDocument();
  });

  it('marks a sold-out product and shows no other badge on it', () => {
    show(
      card({
        availability: { inStock: false, lowStock: false },
        badges: ['NEW_ARRIVAL', 'BEST_SELLER'],
      }),
    );
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.queryByText('New')).not.toBeInTheDocument();
    expect(screen.queryByText('Bestseller')).not.toBeInTheDocument();
    expect(screen.queryByText('10% Off')).not.toBeInTheDocument();
  });

  it('shows the new, bestseller and low-stock badges and the promotion label', () => {
    const base = card();
    show(
      card({
        badges: ['NEW_ARRIVAL', 'BEST_SELLER'],
        availability: { inStock: true, lowStock: true },
        price: { ...base.price, promotionLabel: 'Festive offer' },
      }),
    );
    expect(screen.getByText('New')).toBeInTheDocument();
    expect(screen.getByText('Bestseller')).toBeInTheDocument();
    expect(screen.getByText('Low stock')).toBeInTheDocument();
    expect(screen.getByText('Festive offer')).toBeInTheDocument();
  });

  it('shows the rating only when there are reviews', () => {
    const { unmount } = show(card());
    expect(screen.queryByText(/out of 5/)).not.toBeInTheDocument();
    unmount();
    show(card({ rating: { average: '4.56', count: 23 } }));
    expect(screen.getByText('4.6')).toBeInTheDocument();
    expect(screen.getByText('23 reviews')).toBeInTheDocument();
  });

  it('uses the image when there is one and the placeholder otherwise', () => {
    const { container, unmount } = show(
      card({ primaryImage: { url: 'https://img.test/a.jpg', altText: null } }),
    );
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://img.test/a.jpg');
    unmount();
    const second = show(card());
    expect(second.container.querySelector('img')).toBeNull();
  });
});
