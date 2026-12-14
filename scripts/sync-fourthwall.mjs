#!/usr/bin/env node
/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/sync-fourthwall.mjs
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The catalog synchronizer for `https://store.raggiesoft.com`. It connects to
 *   Fourthwall's public Headless Storefront API (`storefront-api.fourthwall.com`)
 *   and saves a deterministic JSON snapshot (`src/data/fourthwall-catalog.json`)
 *   of all active collections, products, variants, images, and prices.
 *
 * WHY WE SAVE A SNAPSHOT FOR `build.mjs` (WHILE ALSO HYDRATING LIVE IN BROWSER):
 *   1. Offline & Server Build Reliability: During `jenna-sync.sh` and `sarah-deploy.sh`,
 *      our static site build (`npm run build`) reads `src/data/fourthwall-catalog.json`
 *      from disk in milliseconds—so a temporary third-party network blip can never
 *      break a RaggieSoft deployment.
 *   2. Instant Static SEO + Live Browser Cart: Every synced product gets its own
 *      pre-rendered `/products/<slug>/index.html` page with full OpenGraph cards,
 *      while client-side JavaScript (`storefront-app.js`) also checks Fourthwall's
 *      Storefront API live in the browser for real-time inventory and cart checkout!
 *
 * INPUTS & OUTPUTS:
 *   - Inputs: `FOURTHWALL_STOREFRONT_TOKEN` from `raggiesoft-deployment-tools/.env`
 *     (or existing `storefrontToken` in `src/data/fourthwall-catalog.json`), plus
 *     optional `--include-sold-out` flag if you ever want out-of-stock items synced.
 *   - Outputs: Normalized `src/data/fourthwall-catalog.json`.
 * ============================================================================
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Convert ES Module `import.meta.url` (`file:///.../sync-fourthwall.mjs`) into
// standard filesystem directory paths (`__dirname` equivalent in ESM).
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const catalogPath = path.join(projectRoot, 'src/data/fourthwall-catalog.json');
const deployEnvPath = path.resolve(projectRoot, '../../../../raggiesoft-deployment-tools/.env');

// These 4 legacy pre-rebuild Fourthwall Bundle UUIDs have no `/bundles` DELETE
// endpoint in Fourthwall Open API v1.0 (their 22 child album products were all
// archived via `DELETE /open-api/v1.0/products/{id}`). Filtering by exact legacy
// UUID ensures a 100% clean slate while allowing any newly created bundles (which
// receive fresh UUIDs) to appear automatically.
const RETIRED_LEGACY_BUNDLE_IDS = new Set([
  'a9c06b60-0627-48aa-802b-853eff038386',
  '50cbd2ac-d2bc-4adc-88dd-0eeee8bf3fb5',
  '1606a1cb-039f-4690-8dae-fe8320bb43cc',
  'c4f16dff-1b38-4e79-87c1-0a82dd2e4271'
]);

/**
 * Reads `KEY=VALUE` pairs from `.env` if present without printing any values.
 */
function readEnvSilent(envFile) {
  const out = {};
  if (!fs.existsSync(envFile)) return out;
  for (const raw of fs.readFileSync(envFile, 'utf-8').split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const eq = trimmed.indexOf('=');
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return out;
}

/**
 * Fetches JSON over HTTPS using `/usr/bin/curl` (HTTP/2 + standard system TLS)
 * so Cloudflare / Cloud Armor WAFs never reject Node/Python TLS fingerprints.
 */
function fetchJsonViaCurl(url) {
  const cfg = [
    `url = "${url.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`,
    'silent',
    'show-error',
    'header = "Accept: application/json"',
    'write-out = "\\n__HTTP_STATUS__:%{http_code}"'
  ].join('\n');

  const res = spawnSync('curl', ['--max-time', '20', '--config', '-'], {
    input: cfg,
    encoding: 'utf-8'
  });

  const stdout = res.stdout || '';
  const marker = '\n__HTTP_STATUS__:';
  const idx = stdout.lastIndexOf(marker);
  const body = idx >= 0 ? stdout.slice(0, idx) : stdout;
  const status = idx >= 0 ? Number.parseInt(stdout.slice(idx + marker.length).trim(), 10) : 0;

  if (status < 200 || status >= 300) {
    throw new Error(`HTTP ${status} fetching ${url.split('?')[0]}`);
  }
  return JSON.parse(body);
}

/**
 * Normalizes a single Fourthwall Storefront API product record into a clean,
 * stable schema for both static HTML rendering and client-side cart drawers.
 */
function normalizeProduct(raw, collectionSlugs = []) {
  const variants = Array.isArray(raw.variants)
    ? raw.variants.map((v) => ({
        id: String(v.id || ''),
        name: String(v.name || 'Standard'),
        sku: String(v.sku || ''),
        available:
          v?.stock?.type === 'UNLIMITED' ||
          (typeof v?.stock?.inStock === 'number' && v.stock.inStock > 0) ||
          raw?.state?.type === 'AVAILABLE',
        stockType: String(v?.stock?.type || ''),
        inStock: typeof v?.stock?.inStock === 'number' ? v.stock.inStock : null,
        price: Number(v?.unitPrice?.value ?? 0),
        currency: String(v?.unitPrice?.currency || 'USD'),
        compareAtPrice:
          v?.compareAtUnitPrice?.value != null ? Number(v.compareAtUnitPrice.value) : null,
        attributes: v.attributes || {},
        images: Array.isArray(v.images)
          ? v.images
              .filter((im) => im && im.url)
              .map((im) => ({
                url: String(im.url),
                width: Number(im.width || 1200),
                height: Number(im.height || 1200)
              }))
          : []
      }))
    : [];

  const images = Array.isArray(raw.images)
    ? raw.images
        .filter((im) => im && im.url)
        .map((im) => ({
          url: String(im.url),
          width: Number(im.width || 1200),
          height: Number(im.height || 1200)
        }))
    : variants[0]?.images || [];

  const prices = variants.map((v) => v.price).filter((n) => Number.isFinite(n));
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
  const currency = variants[0]?.currency || 'USD';
  const anyVariantAvailable =
    raw?.state?.type === 'AVAILABLE' &&
    (variants.length === 0 || variants.some((v) => v.available));

  return {
    id: String(raw.id || raw.slug || ''),
    slug: String(raw.slug || ''),
    name: String(raw.name || 'Untitled Release'),
    descriptionHtml: String(raw.description || ''),
    state: String(raw?.state?.type || 'AVAILABLE'),
    available: Boolean(anyVariantAvailable),
    minPrice,
    maxPrice,
    currency,
    primaryImage: images[0]?.url || '',
    images,
    variants,
    collections: collectionSlugs,
    updatedAt: String(raw.updatedAt || raw.createdAt || new Date().toISOString())
  };
}

function main() {
  const includeSoldOut = process.argv.includes('--include-sold-out');
  const existing = fs.existsSync(catalogPath)
    ? JSON.parse(fs.readFileSync(catalogPath, 'utf-8'))
    : {};
  const env = readEnvSilent(deployEnvPath);
  const token =
    process.env.FOURTHWALL_STOREFRONT_TOKEN ||
    env.FOURTHWALL_STOREFRONT_TOKEN ||
    '';

  if (!token) {
    throw new Error('Missing FOURTHWALL_STOREFRONT_TOKEN in raggiesoft-deployment-tools/.env');
  }

  // 1. Fetch all collections
  const colUrl = `https://storefront-api.fourthwall.com/v1/collections?storefront_token=${encodeURIComponent(token)}&size=50`;
  const colPayload = fetchJsonViaCurl(colUrl);
  const rawCollections = Array.isArray(colPayload?.results) ? colPayload.results : [];

  // Map each product slug -> list of collection slugs it belongs to
  const productCollectionsMap = new Map();
  const normalizedCollections = [];

  for (const col of rawCollections) {
    const cSlug = String(col.slug || '').trim();
    if (!cSlug) continue;

    let page = 0;
    const memberSlugs = [];
    while (true) {
      const pUrl = `https://storefront-api.fourthwall.com/v1/collections/${encodeURIComponent(cSlug)}/products?storefront_token=${encodeURIComponent(token)}&page=${page}&size=50`;
      const pData = fetchJsonViaCurl(pUrl);
      const batch = Array.isArray(pData?.results) ? pData.results : [];
      for (const item of batch) {
        const pId = String(item.id || '');
        const pSlug = String(item.slug || '');
        if (!pSlug || RETIRED_LEGACY_BUNDLE_IDS.has(pId)) continue;
        // Skip archived/sold-out products when counting active collection items unless requested
        const isAvail = item?.state?.type === 'AVAILABLE';
        if (!isAvail && !includeSoldOut) continue;
        memberSlugs.push(pSlug);
        if (cSlug !== 'all') {
          const cur = productCollectionsMap.get(pSlug) || [];
          if (!cur.includes(cSlug)) cur.push(cSlug);
          productCollectionsMap.set(pSlug, cur);
        }
      }
      if (pData?.paging?.hasNextPage === false || batch.length === 0) break;
      page += 1;
    }

    if (cSlug !== 'all' && memberSlugs.length > 0) {
      normalizedCollections.push({
        id: String(col.id || cSlug),
        slug: cSlug,
        name: String(col.name || cSlug),
        description: String(col.description || ''),
        productCount: memberSlugs.length
      });
    }
  }

  // 2. Fetch all products from the canonical `all` collection
  const rawAllProducts = [];
  let allPage = 0;
  while (true) {
    const allUrl = `https://storefront-api.fourthwall.com/v1/collections/all/products?storefront_token=${encodeURIComponent(token)}&page=${allPage}&size=50`;
    const allData = fetchJsonViaCurl(allUrl);
    const batch = Array.isArray(allData?.results) ? allData.results : [];
    rawAllProducts.push(...batch);
    if (allData?.paging?.hasNextPage === false || batch.length === 0) break;
    allPage += 1;
  }

  const normalizedProducts = rawAllProducts
    .filter((p) => !RETIRED_LEGACY_BUNDLE_IDS.has(String(p?.id || '')))
    .map((p) => normalizeProduct(p, productCollectionsMap.get(String(p.slug || '')) || []))
    .filter((p) => (includeSoldOut ? true : p.available));

  const nextSnapshot = {
    syncedAt: new Date().toISOString(),
    publicLive: Boolean(existing.publicLive ?? false),
    shopName: String(existing.shopName || 'RaggieSoft Official Storefront'),
    fourthwallShopSlug: String(existing.fourthwallShopSlug || 'raggiesoft-shop'),
    checkoutDomain: String(existing.checkoutDomain || 'raggiesoft-shop.fourthwall.com'),
    apiProxyBase: String(existing.apiProxyBase || '/api/fourthwall'),
    collections: normalizedCollections,
    products: normalizedProducts
  };

  fs.mkdirSync(path.dirname(catalogPath), { recursive: true });
  fs.writeFileSync(catalogPath, `${JSON.stringify(nextSnapshot, null, 2)}\n`, 'utf-8');

  console.log(
    `✅ [store.raggiesoft.com] Synced ${normalizedProducts.length} active product(s) across ${normalizedCollections.length} active collection(s) into src/data/fourthwall-catalog.json.`
  );
}

main();
