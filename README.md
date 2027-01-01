# ecommerce-frontend

The customer storefront of the jewellery store: a React single-page application that talks to
`ecommerce-api` over its public REST API (`/api/v1`).

In the project documents this application is called `ecommerce-storefront`; the repository and
folder are named `ecommerce-frontend`.

## Status

Phase 5 was started on 2026-12-23 and is in progress; no milestone has been accepted.

| Built                                                                 | Route                                        |
| --------------------------------------------------------------------- | -------------------------------------------- |
| Home built from the admin's homepage blocks (fixed layout fallback)   | `/`                                          |
| Category listing with filters, sort and pagination                    | `/c/:categorySlug`                           |
| Collection listing                                                    | `/collections/:slug`                         |
| Search results; suggestions while typing in the header                | `/search?q=`                                 |
| Product page (gallery, variants, price, stock, pincode, add to cart)  | `/p/:productSlug`                            |
| Zoom view of product images: swipe, arrow keys, pinch and click zoom  | `/p/:productSlug`                            |
| Product reviews: read, write (from the product or a delivered order)  | `/p/:productSlug`, `/account/reviews`        |
| Recently viewed (guest in the browser, signed-in on the account)      | home and product pages                       |
| Compare up to 4 pieces of one category                                | `/compare`                                   |
| Compare tray at the bottom of the window while the list has pieces    | every page except `/compare` and checkout    |
| Brand pages                                                           | `/brands/:slug`                              |
| Content pages (policies, about, FAQ, contact) from the CMS            | `/pages/:slug`                               |
| FAQ questions as accordions, with `FAQPage` JSON-LD                   | `/pages/faq`                                 |
| Sign in, register, forgot and reset password, verify email            | `/login`, `/register`, `/forgot-password`, … |
| Account: overview, profile and password, addresses, devices, messages | `/account`, `/account/*`                     |
| Cart (guest and signed-in), coupon                                    | `/cart`                                      |
| Wishlist                                                              | `/wishlist`                                  |
| Checkout: address, delivery, payment, review                          | `/checkout/*`                                |
| Payment status and order confirmation                                 | `/checkout/payment-status/:orderNumber`, …   |
| Orders: list, detail, tracking, invoice download, cancellation        | `/account/orders`, `/orders/:orderNumber`    |
| Not found and error pages                                             | any other URL                                |

**Online payment cannot be completed yet.** Which payment gateway the shop uses is an open
project question (OQ-06), and the API runs its test provider until then. A test payment cannot be
proven from a browser, so an online order is placed, stays unpaid, and the payment page says
plainly that online payment is not connected and that nothing was charged. Cash on delivery works
from cart to confirmation where the API offers it (it is switched off in the settings by
default). The gateway has one place in the code: `src/features/checkout/gateway.ts`.

When the API says that the store takes no online payment, "Pay online" is not shown and an order
can only be placed with cash on delivery. If cash on delivery is refused too (pincode, delivery
option, or an order above the limit), the payment step gives the reason and the ways out.

Structured data for search engines (JSON-LD) is on the home page (organisation, website) and the
product page (product, breadcrumb), and the FAQ page (`FAQPage`). CMS text is rebuilt from an allow-list of tags in
`src/features/cms/richText.ts`; nothing from the API is inserted as raw HTML.

**Homepage blocks (2026-12-25).** The home page is built from `GET /cms/home` in the order the
admin set (`src/features/cms/home.ts` reads each block field by field and drops what it cannot
use). Shown block types: HERO_CAROUSEL (HOME_HERO banners), CATEGORY_TILES, COLLECTION_TILES,
PRODUCT_RAIL (new arrivals, best sellers or featured; the storefront asks `/products` itself, as
the API does not fill rails yet, OQ-50), PROMO_BANNER (HOME_MID banners) and RICH_TEXT (the same
allow-list rebuild as CMS pages). Other types (price bands, brand story, testimonials, UGC grid,
trust badges, newsletter, size guide, menu) are skipped for now. With no usable block, or when the
call fails, the earlier fixed layout is shown, so the page is never empty. Banners now also show for
HOME_PROMO_STRIP (top of home), HOME_MID and CATEGORY_TOP (category pages, the category's own
banners only); links are limited to paths of this site and https addresses. ANNOUNCEMENT,
MEGA_MENU and CART banners are not placed yet.

**Product gallery (2026-12-25).** Left and right arrow keys move between images while the gallery
has the focus; a finger swipes between them (a mostly vertical move still scrolls the page). The
large image opens a zoom view (a modal dialog: Escape or Close returns the focus): click or
Enter zooms 2.5× on that point, the mouse moves the zoomed image, a finger drags it and two fingers
pinch between 1× and 4×. Checked in headless Chrome on
2026-12-29 with real touch events; not yet on a physical phone.

**Sharing tags and accessibility (2026-12-25).** Home, category, collection, brand, product and CMS
pages carry Open Graph and Twitter tags (`src/lib/seo/openGraph.ts`): `og:type` is `product` on
product pages, `og:url` is the canonical URL, no prices (SEO_RENDERING_STRATEGY §7); search, cart
and account pages carry none, as that document says. Link previews (WhatsApp, Facebook) only see
them once pre-rendering exists. The category menu now has a disclosure button per category
(`aria-expanded`, Down arrow opens, Escape closes and returns the focus), the phone menu returns
the focus on Escape, and the search box, menu rows and logo are 44 px targets. Left for the owner or
UX: the account link's name differs from its visible "Hi, name" text, footer links are below
44 px apart, the form placeholder colour is below 4.5:1 contrast, and forms have no error summary.

Not built yet: returns, size guide, newsletter, WhatsApp button, recent and trending searches, a
sitemap and pre-rendering for search engines (the last two wait for the hosting decisions OQ-70
and OQ-104).

**FAQ accordions.** The API's rich-text allow-list has no tag for a question, so the FAQ page
follows a writing convention: in the admin panel, write each question as a level-3 heading (`h3`)
and its answer below it; level-2 headings (`h2`) can group the questions and still make the "On
this page" list. Every `h3` with what follows it, up to the next `h2` or `h3`, becomes a closed
accordion item (a heading holding a button with `aria-expanded`, `src/components/ui/Accordion.tsx`),
and the questions with their answers as plain text are given to search engines as `FAQPage`
JSON-LD. A page is read this way when its type is `FAQ` or its slug is `faq`; a question without
an answer stays a plain heading. Nothing is inserted as HTML: the same allow-list rebuild as every
CMS page (`src/features/cms/richText.ts`). The product page's details, care and legal sections
were already collapsible and are unchanged.

**Compare tray.** While the compare list has pieces, a bar sticks to the bottom of the window on
every page except `/compare` and checkout, and comes to rest above the footer at the end of the
page: "Compare (n of 4)", a thumbnail and the name of each piece (from the catalogue, through the
same cache as the product and compare pages; the list itself still holds slugs only), a button to
take each one off, "Clear all", and "Compare now" from two pieces on ("View list" with one). On a
phone the pieces scroll sideways inside the tray, never the page (checked at 390 px in headless
Chrome on 2026-12-25). After a piece is taken off, the focus goes to the tray's heading; when the
tray goes away, to the page.

Checked so far: type check, lint, unit and page tests against a mocked API, a production build,
and on 2026-12-23 two local runs in headless Chrome against the running API with the demo
catalogue — the catalogue screens (filters, sort, price range, search, pincode check, product
page, 404 pages, phone layout at 390 px) and the guest cart (add, change quantity, reload,
remove, sign-in redirects of the protected pages). On 2026-12-24 a third run covered the guest
side of part E: search suggestions, JSON-LD and canonical URL, compare, recently viewed, brand
pages, the CMS 404, the review sign-in link and phone layout at 390 px.

A fourth run on 2026-12-24 covered the signed-in side with test customers registered through the
storefront: register, email verification (the link taken from the API's local fake email
outbox), sign in, guest cart merged into the account cart, profile, adding an address, devices,
notifications, empty orders and reviews pages, wishlist, the review form refused by the API for a
customer who has not received the piece, sign out, and phone layout at 390 px of the account,
cart and checkout pages (this run found and fixed a sideways scroll on the account pages).

After the development shop's seller GST state was set (2026-12-24, test value 27 Maharashtra), a
fifth run placed an online order through all four checkout steps against the real API: the
payment page says that online payment is not connected and nothing was charged, the cart is
empty afterwards, and the order list, the order page and the `/account/orders/:orderNumber`
alias work.

With cash on delivery switched on in the development settings (setting and demo delivery
method, 2026-12-24), a sixth run placed a cash-on-delivery order, saw the confirmation page,
cancelled it from the order page and saw it listed as cancelled.

A seventh run on 2026-12-29 (headless Chrome, production build, 19 of 19 checks) covered the home
page without blocks and from CMS blocks in the admin's order, banners of the home and category
pages, a published FAQ page, sharing tags across in-app navigation, the category menu by keyboard,
the gallery and zoom view with keyboard, mouse and touch, the password reset, and a delivered
two-parcel order: tracking, history and the invoice PDF. A review written from that order, hidden
until approved and then shown on the product page, was checked on the development server the same
day. The product images were placeholders put in by the check, as the demo data has none. The run
found and fixed: the zoom view closed itself at once on the development server (StrictMode); order
steps recorded at the same moment could show "Delivered" before "Out for delivery"; and tracking
updates did not name their status.

**Not checked against the real API:** real product images, more than one page of products, a product with variants, other browsers, accessibility
and performance measurements.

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
  features/       catalog, products, cms, shipping, auth, account, cart, wishlist, checkout,
                  orders — each with api/, components/, types
  stores/         session state (who is signed in; never the token)
  components/     shared building blocks: ui/, layout/, feedback/
  lib/            apiClient/, urlState, money, dates, forms, returnTo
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

## Sign-in and session

- The access token lives in memory only. The API keeps the session in an `httpOnly` cookie the
  page cannot read; when the application starts it asks `POST /auth/refresh` once to learn
  whether a session exists. For a visitor who is not signed in that request answers 401 — the
  browser console shows it; it is the expected answer, not a fault.
- An expired access token is renewed once and the request repeated once; several requests failing
  together share one renewal, and tabs coordinate so only one of them renews.
- Signing out, or a session that ended, removes every cached answer that belongs to the customer
  (query keys starting with `me`, `cart`, `wishlist`, `orders`, `checkout`). Other tabs follow.
- `returnTo` after sign-in accepts same-site paths only.
- Route guards (`src/routes/guards`) decide what is shown; the API authorises every request on
  its own.

## Cart and checkout

- **Guest cart:** variant ids and quantities in `localStorage` (`sf.guestCart.v1`) — no prices,
  no names. What is shown is fetched from the catalogue each time, and the one amount on the
  page is labelled as today's prices, not a total.
- **Signing in** moves the guest lines to the customer's cart (`POST /cart/merge`); they are
  cleared from the browser only after the API accepted them.
- **Customer cart:** every line, discount and total is the API's.
- **Checkout** has four steps (address, delivery, payment, review). The choices are kept in
  `sessionStorage` (`sf.checkoutDraft.v1`: ids only), changing an earlier step forgets the later
  ones, and opening a step out of order leads to the earliest one not done.
- **Placing the order** sends the fingerprint of the quote on screen. If a price or the stock
  moved, the API refuses and the new quote is shown instead. One random `Idempotency-Key` is used
  per attempt and kept until the API answers, so a double click or a lost connection cannot
  create a second order.
- Content read back from browser storage is validated; anything unexpected is dropped.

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
| Embla carousel                         | CSS scroll snapping                                                  | enough for the product rails                                                                                |
| Catalogue data fresh for 5 minutes     | 30 seconds for anything carrying a price                             | FR-PRM-004                                                                                                  |
| Image URLs built from Cloudinary ids   | the URLs the API returns                                             | the API already sends ready URLs                                                                            |
| Each attribute as its own URL key      | `material`, `gemstone` as keys; others in one `attributes` parameter | attributes are created in the admin panel, so an unknown key cannot be told apart from a campaign parameter |
| Fonts from Google Fonts                | self-hosted through `@fontsource`                                    | no third-party request, works with a strict CSP                                                             |

These are open for the owner to confirm or reverse; none is recorded as a project decision.
