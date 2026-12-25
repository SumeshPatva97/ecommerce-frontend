/**
 * Catalogue answers with images, for the link-preview (Open Graph) tests. The image addresses
 * have the shape ecommerce-api `media/cloudinary.ts` (`deliveryUrl`) builds.
 */
import type { CategoryDetail, CollectionDetail } from '@/features/catalog';
import type { ProductDetail } from '@/features/products';

import { earrings, envelope, festivePicks, simpleProduct } from './fixtures';
import { API, http, HttpResponse, server } from './server';

export const CLOUD = 'https://res.cloudinary.com/demo-cloud/image/upload';
/** What the share image of SEO_RENDERING_STRATEGY §11.2 makes of a Cloudinary public id. */
export const shareUrl = (publicId: string): string =>
  `${CLOUD}/f_jpg,q_auto,w_1200,h_630,c_pad,b_rgb:FBF8F2/${publicId}`;

export const earringsWithImages: CategoryDetail = {
  ...earrings,
  seo: { title: 'Earrings for Women', description: 'Studs, jhumkas and hoops.' },
  image: { url: `${CLOUD}/f_auto,q_auto,w_600/categories/earrings-tile` },
  bannerImage: { url: `${CLOUD}/f_auto,q_auto/categories/earrings-banner` },
};

export const festivePicksWithHero: CollectionDetail = {
  ...festivePicks,
  description: 'Pieces for the festive season.',
  heroImage: { url: 'https://img.test/festive-hero.jpg' },
};

export const jhumkasWithImages: ProductDetail = {
  ...simpleProduct,
  images: [1, 2].map((n) => ({
    id: `img-${n}`,
    variantId: null,
    publicId: `products/kundan-pearl-jhumkas-${n}`,
    url: `${CLOUD}/f_auto,q_auto,w_1000/products/kundan-pearl-jhumkas-${n}`,
    thumbUrl: `${CLOUD}/f_auto,q_auto,w_160/products/kundan-pearl-jhumkas-${n}`,
    zoomUrl: `${CLOUD}/f_auto,q_auto,w_2000/products/kundan-pearl-jhumkas-${n}`,
    altText: null,
    sortOrder: n - 1,
  })),
};

/** `GET /categories/earrings`, `/collections/festive-picks` and the jhumkas, with their images. */
export function catalogueWithImages() {
  server.use(
    http.get(`${API}/categories/earrings`, () => HttpResponse.json(envelope(earringsWithImages))),
    http.get(`${API}/collections/festive-picks`, () =>
      HttpResponse.json(envelope(festivePicksWithHero)),
    ),
    http.get(`${API}/products/${simpleProduct.slug}`, () =>
      HttpResponse.json(envelope(jhumkasWithImages)),
    ),
  );
}
