/**
 * Envelope-shaped fixtures. The shapes follow what the API answered for the demo catalogue on
 * 2026-12-23 (ecommerce-api: catalog.mapper.ts, catalog.service.ts, categories.mapper.ts).
 */
import type { CategoryDetail, CategoryNode, CollectionDetail } from '@/features/catalog';
import type { ProductCardDto, ProductDetail } from '@/features/products';

export function envelope<T>(data: T, meta?: unknown) {
  return {
    success: true as const,
    data,
    ...(meta === undefined ? {} : { meta }),
    requestId: 'req_test',
  };
}

export function errorEnvelope(code: string, message: string) {
  return { success: false as const, error: { code, message }, requestId: 'req_test_error' };
}

export function pageMeta(page: number, limit: number, totalItems: number, extra: object = {}) {
  const totalPages = Math.ceil(totalItems / limit);
  return {
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
    ...extra,
  };
}

/** Variant ids are UUIDs in the API; the guest cart refuses anything else it finds in storage. */
export const VARIANT_1 = '11111111-1111-4111-8111-111111111111';
export const VARIANT_2 = '22222222-2222-4222-8222-222222222222';

export function card(overrides: Partial<ProductCardDto> = {}): ProductCardDto {
  return {
    id: 'p-1',
    slug: 'kundan-pearl-jhumkas',
    name: 'Kundan Pearl Jhumkas',
    productType: 'SIMPLE',
    brand: { id: 'b-1', name: 'Aabha Demo', slug: 'aabha-demo' },
    category: { id: 'c-2', name: 'Jhumkas', slug: 'jhumkas' },
    primaryImage: null,
    hoverImage: null,
    price: {
      min: '1349.00',
      max: '1349.00',
      mrpMin: '1499.00',
      mrpMax: '1499.00',
      hasRange: false,
      discountPercentMax: 10,
      promotionLabel: null,
    },
    availability: { inStock: true, lowStock: false },
    badges: [],
    rating: { average: '0.00', count: 0 },
    swatches: [],
    defaultVariantId: VARIANT_1,
    ...overrides,
  };
}

export const cards: ProductCardDto[] = [
  card(),
  card({
    id: 'p-2',
    slug: 'classic-pearl-studs',
    name: 'Classic Pearl Studs',
    category: { id: 'c-3', name: 'Studs', slug: 'studs' },
    price: {
      min: '799.00',
      max: '799.00',
      mrpMin: '799.00',
      mrpMax: '799.00',
      hasRange: false,
      discountPercentMax: 0,
      promotionLabel: null,
    },
    badges: ['NEW_ARRIVAL'],
  }),
  card({
    id: 'p-3',
    slug: 'rose-gold-plated-studs',
    name: 'Rose Gold Plated Studs',
    availability: { inStock: false, lowStock: false },
  }),
];

export const categoryTree: CategoryNode[] = [
  {
    id: 'c-1',
    name: 'Earrings',
    slug: 'earrings',
    image: null,
    showInMenu: true,
    productCount: 4,
    children: [
      {
        id: 'c-2',
        name: 'Jhumkas',
        slug: 'jhumkas',
        image: null,
        showInMenu: true,
        productCount: 2,
        children: [],
      },
      {
        id: 'c-3',
        name: 'Studs',
        slug: 'studs',
        image: null,
        showInMenu: true,
        productCount: 2,
        children: [],
      },
    ],
  },
  {
    id: 'c-4',
    name: 'Necklaces',
    slug: 'necklaces',
    image: null,
    showInMenu: true,
    productCount: 2,
    children: [],
  },
];

export const earrings: CategoryDetail = {
  id: 'c-1',
  name: 'Earrings',
  slug: 'earrings',
  description: 'Studs and jhumkas.',
  image: null,
  bannerImage: null,
  seo: { title: 'Earrings', description: null },
  productCount: 4,
  breadcrumb: [{ id: 'c-1', name: 'Earrings', slug: 'earrings' }],
  children: [
    { id: 'c-2', name: 'Jhumkas', slug: 'jhumkas', image: null, productCount: 2 },
    { id: 'c-3', name: 'Studs', slug: 'studs', image: null, productCount: 2 },
  ],
  sizeGuideBlockKey: null,
};

export const festivePicks: CollectionDetail = {
  id: 'col-1',
  name: 'Festive Picks',
  slug: 'festive-picks',
  description: null,
  heroImage: null,
  isFeatured: true,
  productCount: 4,
  seo: { title: 'Festive Picks', description: null },
  startsAt: null,
  endsAt: null,
};

export const facets = {
  categories: [
    { slug: 'jhumkas', name: 'Jhumkas', count: 2 },
    { slug: 'studs', name: 'Studs', count: 2 },
  ],
  brands: [
    { slug: 'aabha-demo', name: 'Aabha Demo', count: 2, selected: false },
    { slug: 'meera-demo', name: 'Meera Demo', count: 2, selected: false },
  ],
  collections: [{ slug: 'festive-picks', name: 'Festive Picks', count: 1, selected: false }],
  attributes: [
    {
      slug: 'plating',
      name: 'Plating',
      displayType: 'TEXT',
      values: [
        { slug: 'gold', label: 'Gold', count: 3, selected: false },
        { slug: 'rose-gold', label: 'Rose gold', count: 1, selected: false },
      ],
    },
  ],
  price: { min: '799.00', max: '2499.00', buckets: [] },
  availability: { inStock: 3, all: 4 },
};

export const settings = {
  catalog: { pageSizeDefault: 30 },
  checkout: { codEnabled: false, guestCheckoutEnabled: false, maxQtyPerLine: 5 },
  shipping: { freeShippingThreshold: '999.00' },
  store: { name: 'Demo Jewels', supportEmail: '', supportPhone: '' },
  tax: { pricesIncludeTax: true },
};

export const simpleProduct: ProductDetail = {
  id: 'p-1',
  slug: 'kundan-pearl-jhumkas',
  name: 'Kundan Pearl Jhumkas',
  productType: 'SIMPLE',
  shortDescription: 'Kundan jhumkas with pearl drops. Demo product.',
  description: 'Hand-set stones.\nLight to wear.',
  careInstructions: 'Keep away from water.',
  brand: { id: 'b-1', name: 'Aabha Demo', slug: 'aabha-demo' },
  category: { id: 'c-2', name: 'Jhumkas', slug: 'jhumkas' },
  breadcrumb: [
    { name: 'Earrings', slug: 'earrings' },
    { name: 'Jhumkas', slug: 'jhumkas' },
  ],
  collections: [{ name: 'Festive Picks', slug: 'festive-picks' }],
  specifications: [{ attribute: 'Material', value: 'Brass' }],
  attributeAxes: [],
  variants: [
    {
      id: VARIANT_1,
      sku: 'DEMO-JHU-001',
      name: 'Default',
      options: {},
      mrp: '2499.00',
      sellingPrice: '2249.00',
      effectivePrice: '2249.00',
      discountPercent: 10,
      promotion: null,
      availability: { status: 'IN_STOCK', maxPurchasable: 5 },
      isDefault: true,
      imageIds: [],
    },
  ],
  unavailableCombinations: [],
  images: [],
  selectedVariantId: VARIANT_1,
  rating: { average: '0.00', count: 0, distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 } },
  pricesIncludeTax: true,
  legal: {
    countryOfOrigin: 'India',
    manufacturerName: null,
    manufacturerAddress: null,
    importerName: null,
    importerAddress: null,
  },
  seo: {
    title: 'Kundan Pearl Jhumkas',
    description: 'Kundan jhumkas with pearl drops. Demo product.',
    canonicalPath: '/products/kundan-pearl-jhumkas',
  },
  sizeGuideBlockKey: null,
};

const variantBase = simpleProduct.variants[0]!;

/** Two axes (colour as swatch, size as text). Gold/Large is not sold; Silver/Small is sold out. */
export const variableProduct: ProductDetail = {
  ...simpleProduct,
  id: 'p-9',
  slug: 'meenakari-ring',
  name: 'Meenakari Ring',
  productType: 'VARIABLE',
  attributeAxes: [
    {
      attributeId: 'a-1',
      slug: 'colour',
      name: 'Colour',
      displayType: 'SWATCH',
      values: [
        { valueId: 'av-1', slug: 'gold', label: 'Gold', hex: '#C9A96E' },
        { valueId: 'av-2', slug: 'silver', label: 'Silver', hex: '#C0C0C0' },
      ],
    },
    {
      attributeId: 'a-2',
      slug: 'size',
      name: 'Size',
      displayType: 'TEXT',
      values: [
        { valueId: 'av-3', slug: 'small', label: 'Small' },
        { valueId: 'av-4', slug: 'large', label: 'Large' },
      ],
    },
  ],
  variants: [
    {
      ...variantBase,
      id: 'v-gs',
      sku: 'RING-GLD-S',
      name: 'Gold / Small',
      options: { colour: 'gold', size: 'small' },
      isDefault: true,
    },
    {
      ...variantBase,
      id: 'v-ss',
      sku: 'RING-SLV-S',
      name: 'Silver / Small',
      options: { colour: 'silver', size: 'small' },
      isDefault: false,
      availability: { status: 'OUT_OF_STOCK', maxPurchasable: 0 },
    },
    {
      ...variantBase,
      id: 'v-sl',
      sku: 'RING-SLV-L',
      name: 'Silver / Large',
      options: { colour: 'silver', size: 'large' },
      isDefault: false,
      effectivePrice: '2649.00',
      sellingPrice: '2649.00',
      mrp: '2649.00',
      discountPercent: 0,
      availability: { status: 'LOW_STOCK', maxPurchasable: 2 },
    },
  ],
  unavailableCombinations: [{ colour: 'gold', size: 'large' }],
  selectedVariantId: 'v-gs',
  seo: { title: 'Meenakari Ring', description: null, canonicalPath: '/products/meenakari-ring' },
};

/** `GET /products?variantIds=`: what the catalogue says about the variants in a guest cart. */
export const variantCatalogue = [
  {
    ...card(),
    matchedVariants: [
      {
        variantId: VARIANT_1,
        sku: 'DEMO-JHU-001',
        variantName: 'Default',
        mrp: '2499.00',
        unitPrice: '2249.00',
        availability: { status: 'IN_STOCK', maxPurchasable: 5 },
      },
    ],
  },
  {
    ...card({ id: 'p-2', slug: 'temple-coin-necklace', name: 'Temple Coin Necklace' }),
    matchedVariants: [
      {
        variantId: VARIANT_2,
        sku: 'DEMO-NEC-002',
        variantName: 'Default',
        mrp: '1099.00',
        unitPrice: '1099.00',
        availability: { status: 'LOW_STOCK', maxPurchasable: 2 },
      },
    ],
  },
];
