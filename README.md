# ecommerce-frontend

The customer storefront of the jewellery store: a React single-page application that talks to
`ecommerce-api` over its public REST API (`/api/v1`).

In the project documents this application is called `ecommerce-storefront`; the repository and
folder are named `ecommerce-frontend`.

## Status

Phase 5 was started on 2026-12-23. This repository holds the first slice: the application shell
and the catalogue screens. **Nobody can order yet** — there is no login, cart or checkout.

| Built                                                         | Route                |
| ------------------------------------------------------------- | -------------------- |
| Home (hero banner, categories, collections, new, bestsellers) | `/`                  |
| Category listing with filters, sort and pagination            | `/c/:categorySlug`   |
| Collection listing                                            | `/collections/:slug` |
| Search results                                                | `/search?q=`         |
| Product page (gallery, variants, price, stock, pincode check) | `/p/:productSlug`    |
| Not found and error pages                                     | any other URL        |

Not built yet (roadmap milestones in brackets):

- Login, registration, password reset, account pages (SF-2)
- Cart, wishlist, compare; "Add to cart" is shown but disabled (SF-4)
- Checkout, payment, orders, returns (SF-5)
- CMS pages, writing a review, sitemap, pre-rendering for search engines (SF-6)
- Search suggestions while typing, brand pages, size guide, newsletter, WhatsApp button

Checked so far: type check, lint, unit and page tests against a mocked API, a production build,
and on 2026-12-23 a local run in headless Chrome against the running API with the demo catalogue
(filters, sort, price range, search, pincode check, product page, 404 pages, phone layout at
390 px). Not yet checked: real product images, more than one page of products, a product with
variants, other browsers, accessibility and performance measurements.

## Run it

Needs Node.js 24 and the API running locally on port 4000.

```bash
npm install
npm run dev        # http://localhost:5173
```

In development the Vite server forwards `/api` to `http://localhost:4000`, so the browser makes
same-origin requests and the API needs no CORS entry for it. Point the proxy elsewhere with the
`DEV_API_PROXY_TARGET` variable of the shell that starts `npm run dev`.

| Command                 | What it does                                |
| ----------------------- | ------------------------------------------- |
| `npm run dev`           | Development server with hot reload          |
| `npm run build`         | Type check, then production build to `dist` |
| `npm run preview`       | Serves the production build locally         |
| `npm run typecheck`     | TypeScript without output                   |
| `npm run lint`          | ESLint, warnings count as errors            |
| `npm run format`        | Prettier, writes                            |
| `npm run format:check`  | Prettier, checks only                       |
| `npm test`              | All tests once                              |
| `npm run test:coverage` | Tests with a coverage report                |

## Configuration

Everything the browser bundle reads is public. **Never put a secret in a `VITE_*` variable**: it
ends up in the JavaScript every visitor downloads.

| Variable                 | Development default     | Production                                             |
| ------------------------ | ----------------------- | ------------------------------------------------------ |
| `VITE_APP_ENV`           | `development`           | required: `production` or `staging`                    |
| `VITE_API_BASE_URL`      | `/api/v1`               | required, for example `https://api.example.com/api/v1` |
| `VITE_SITE_URL`          | `http://localhost:5173` | required, the public address of the storefront         |
| `VITE_DEFAULT_PAGE_SIZE` | `30`                    | optional                                               |

Copy `.env.example` to `.env` to override a value locally; `.env` is ignored by Git. A production
build stops at start-up with a message naming every missing or malformed value
(`src/config/env.ts`). Search engines are told not to index anything unless `VITE_APP_ENV` is
`production`, and `public/robots.txt` disallows everything until the launch decision.

## Layout

```
src/
  app/            application wiring: router, query client
  routes/         route table, layouts, one file per page
  features/       catalog, products, cms, shipping — each with api/, components/, types
  components/     shared building blocks: ui/, layout/, feedback/
  lib/            apiClient/, urlState, money, dates
  config/         validated environment
  styles/         design tokens and base styles
tests/            test setup, mocked API (MSW), page tests
```

A feature is imported through its `index.ts` only (`@/features/products`, never a file inside
it); ESLint enforces this.

Rules the code keeps:

- **The API is the source of truth for prices, stock and discounts.** The storefront displays
  what it receives and never calculates a price.
- **Money stays a string** from the API to the screen; `lib/money.ts` only formats it.
- **Listing state lives in the URL**: filters, sort and page. The same filter state always gives
  the same URL, changing a filter goes back to page 1, and parameters the storefront does not
  own (`utm_*` and similar) are kept untouched.
- **Price-carrying data is at most 30 seconds old** in the client cache (FR-PRM-004 allows one
  minute end to end; the API's own cache header accounts for the other 30 seconds).
- Product text from the API is rendered as text, never as HTML.
- No access token is ever written to `localStorage` or `sessionStorage`.

## Tests

Vitest with Testing Library; the API is replaced by MSW handlers in `tests/msw` whose answers
have the shape the real API returned for the demo catalogue. A request no handler covers is
refused and reported as an error; nothing reaches the network. Page tests render the real route table at a URL and assert what the visitor sees, the
resulting URL and which requests were made.

## Differences from `FRONTEND_STRUCTURE.md`

That document marks its library choices as proposed. Where this code differs:

| Proposed                               | Here                                                                 | Why                                                                                                         |
| -------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `react-helmet-async` for page metadata | React 19's built-in `<title>`, `<meta>`, `<link>`                    | one dependency fewer; same result                                                                           |
| ESLint 10                              | ESLint 9                                                             | `eslint-plugin-jsx-a11y` does not support 10 yet                                                            |
| Zustand                                | not installed yet                                                    | nothing needs it before the cart (SF-4)                                                                     |
| Embla carousel                         | CSS scroll snapping                                                  | enough for the product rails                                                                                |
| Catalogue data fresh for 5 minutes     | 30 seconds for anything carrying a price                             | FR-PRM-004                                                                                                  |
| Image URLs built from Cloudinary ids   | the URLs the API returns                                             | the API already sends ready URLs                                                                            |
| Each attribute as its own URL key      | `material`, `gemstone` as keys; others in one `attributes` parameter | attributes are created in the admin panel, so an unknown key cannot be told apart from a campaign parameter |
| Fonts from Google Fonts                | self-hosted through `@fontsource`                                    | no third-party request, works with a strict CSP                                                             |

These are open for the owner to confirm or reverse; none is recorded as a project decision.
