# Bijoux Tasnim — Cloudflare Pages + D1

The project is in this `bijoux-tasnim/` directory. Run the commands below from this directory. The storefront supports French and Arabic (RTL), cash-on-delivery orders, and WhatsApp ordering; the admin dashboard is designed for mobile use.

**Deployment is not configured or live yet.** `wrangler.toml` still needs the D1 `database_id`, and Cloudflare secrets must be set by the owner. No deployment or live test is claimed.

## Deploy

You need a Cloudflare account and Node.js/npm locally. Wrangler is run with `npx`; this project intentionally has no npm dependencies or package manifest.

1. `npx wrangler login` and approve access in the browser.
2. Create the database: `npx wrangler d1 create bijoux-tasnim`. Copy its `database_id` into `wrangler.toml`, replacing `REPLACE_WITH_D1_ID`.
3. Initialize the database: `npx wrangler d1 execute bijoux-tasnim --remote --file=schema.sql`.
4. Create the Pages project: `npx wrangler pages project create bijoux-tasnim --production-branch=main`.
5. Set the required secrets by entering values only into Wrangler's secure prompt; never put them in project files or chat:
   - `npx wrangler pages secret put ADMIN_PASSWORD`
   - `npx wrangler pages secret put SESSION_SECRET` (use a long, random value)
   - `IMAGEKIT_PRIVATE_KEY` is optional, but required for admin image uploads: `npx wrangler pages secret put IMAGEKIT_PRIVATE_KEY` (from ImageKit's Developer options).
6. Deploy from this directory: `npx wrangler pages deploy public --project-name=bijoux-tasnim`. The `functions/` directory is alongside `public/` and is used by Pages.
7. Test the live `*.pages.dev` site before launch: `/api/store`; admin login (wrong and correct password); product price/stock editing; image upload if configured; COD ordering; order visibility/status changes; stock updates; and rejection of an invalid phone number.

## Admin and store setup

On iPhone, open `/admin/` and sign in. **Produits** supports product details, photos, main-photo selection, price, stock, and visibility. **Commandes** shows customer/order details and status controls. **Réglages** configures WhatsApp (international format, e.g. `2126XXXXXXXX`), delivery fees, free-delivery threshold, logo/banner URLs, social links, and French/Arabic page text. Products cannot be ordered until a price and stock are set.

## Cost and known limitations

Cloudflare Pages, Functions, and D1 have free tiers with usage limits; ImageKit also has a free tier for image uploads. A custom `.ma` domain costs extra; the `*.pages.dev` address is free. Check current provider limits before launch.

There is no sitemap or server-rendered product page, no email notifications, and analytics are limited to admin order counts. The content policy, logo, product photos, prices, WhatsApp number, fees, and store policies are placeholders that must be completed by the owner. The admin login throttle is per-IP in D1 and has not been battle-tested.
