# RaggieSoft Official Storefront (`https://store.raggiesoft.com`)

Zero-dependency Node.js ES Module Static Site Generator (SSG) and dynamic Vanilla JavaScript Headless Fourthwall Storefront for **RaggieSoft** and **Engine Room Records**.

## Architecture Highlights
- **Zero Third-Party `npm` Dependencies:** Compiles pure static HTML, CSS, JS, JSON, and XML Sitemaps into `dist/` using only Node.js built-in modules (`node:fs`, `node:path`, `node:crypto`, `node:http`, `node:child_process`).
- **Public "Coming Soon" Gate + `?preview=1` Live Storefront Unlock:** Public visitors see a calm, native RaggieSoft **Coming Soon** holding page directing listeners to free `320 kbps` High-Quality streaming in [RaggieSoft Engine Room](https://music.raggiesoft.com), while appending `?preview=1` unlocks the full dynamic Fourthwall catalog, collection filters, product detail drawers, and working Shopping Bag checkout in your browser tab (`sessionStorage`).
- **Fourthwall Merchant-of-Record Checkout:** All shopping carts and payments are processed via Fourthwall's Storefront API (`storefront-api.fourthwall.com`) and hosted checkout (`checkout.raggiesoft.com` / `raggiesoft-shop.fourthwall.com`), so Michael P. Ragsdale never collects or stores payment card data.

## Commands
- `npm run sync` — Pull published Fourthwall collections & products into `src/data/fourthwall-catalog.json`
- `npm run build` — Compile static HTML, assets, OpenGraph cards, and `sitemap.xml` into `dist/`
- `npm run preview` — Build and serve `dist/` locally on `http://127.0.0.1:4188`
- `npm run fw -- status` — Verify Fourthwall Platform Open API & Storefront API status via `.env`
