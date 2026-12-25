import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ProductDetail } from '@/features/products';

import { envelope, variableProduct } from '../msw/fixtures';
import { API, http, HttpResponse, server } from '../msw/server';
import { renderApp } from '../renderApp';

type ProductImage = ProductDetail['images'][number];

function image(id: string, altText: string, variantId: string | null): ProductImage {
  return {
    id,
    variantId,
    publicId: `demo/${id}`,
    url: `https://img.test/m/${id}.jpg`,
    thumbUrl: `https://img.test/t/${id}.jpg`,
    zoomUrl: `https://img.test/z/${id}.jpg`,
    altText,
    sortOrder: 0,
  };
}

/** The ring with its own pictures: two for gold, one for silver. */
const ringWithImages: ProductDetail = {
  ...variableProduct,
  images: [
    image('gold-front', 'Gold ring, front', 'v-gs'),
    image('gold-side', 'Gold ring, side', 'v-gs'),
    image('silver-front', 'Silver ring, front', 'v-ss'),
  ],
  variants: variableProduct.variants.map((variant) => ({
    ...variant,
    imageIds: variant.options.colour === 'gold' ? ['gold-front', 'gold-side'] : ['silver-front'],
  })),
};

describe('product page gallery', () => {
  it("shows the chosen variant's images and starts again at the first one for a new variant", async () => {
    server.use(
      http.get(`${API}/products/${ringWithImages.slug}`, () =>
        HttpResponse.json(envelope(ringWithImages)),
      ),
    );
    const { user, location } = renderApp('/p/meenakari-ring?variant=RING-GLD-S');
    const gallery = await screen.findByRole('region', { name: 'Product images' });

    const goldFront = await within(gallery).findByRole('button', {
      name: 'Open the zoom view: Gold ring, front',
    });
    expect(within(gallery).getByText('1 / 2')).toBeInTheDocument();
    goldFront.focus();
    await user.keyboard('{ArrowRight}');
    expect(
      within(gallery).getByRole('button', { name: 'Open the zoom view: Gold ring, side' }),
    ).toHaveFocus();

    const summary = screen.getByRole('region', { name: 'Product summary' });
    await user.click(within(summary).getByRole('button', { name: 'Colour Silver (sold out)' }));
    await waitFor(() => expect(location()).toContain('variant=RING-SLV-S'));
    expect(
      await within(gallery).findByRole('button', {
        name: 'Open the zoom view: Silver ring, front',
      }),
    ).toBeInTheDocument();
    expect(within(gallery).queryByRole('button', { name: 'Next image' })).not.toBeInTheDocument();

    await user.click(
      within(gallery).getByRole('button', { name: 'Open the zoom view: Silver ring, front' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Meenakari Ring – zoom view' });
    expect(within(dialog).getByRole('img', { name: 'Silver ring, front' })).toHaveAttribute(
      'src',
      'https://img.test/z/silver-front.jpg',
    );
  });
});
