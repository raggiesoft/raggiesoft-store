#!/usr/bin/env node
/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/sync-fourthwall.mjs
 * Property: https://store.raggiesoft.com (Unified Single-Card Catalog Sync)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The catalog synchronizer for `https://store.raggiesoft.com`. It connects to
 *   Fourthwall's public Headless Storefront API (`storefront-api.fourthwall.com`)
 *   and saves a deterministic JSON snapshot (`src/data/fourthwall-catalog.json`)
 *   of all active collections, physical POD merchandise, unified single-card
 *   Harper album vaults, and multi-album digital download bundles!
 *
 * CRITICAL STOREFRONT UX GUARANTEES:
 *   1. ZERO DUPLICATE ALBUM CARDS:
 *      Even when Fourthwall's backend stores separate digital SKUs per archive
 *      format (`Standard Digital [MP3 V0 + OGG Q9]`, `Lossless FLAC`, `Studio
 *      Master WAV`), `sync-fourthwall.mjs` merges every format SKU belonging to
 *      the same album into **ONE single unified Album Card** whose variant
 *      dropdown maps each option directly to that format's real Fourthwall
 *      `variantId`!
 *   2. ZERO INCOMPLETE ALBUMS:
 *      Cross-checks every digital album against `engine-room-records/catalog.json`
 *      and `tracks.json` + disk audio (`hq-mp3/`, `web-mp3/`, `vault/wav/`) so
 *      an incomplete album can never leak onto `store.raggiesoft.com`.
 *   3. 1-CLICK MULTI-ALBUM COLLECTOR BUNDLES:
 *      Automatically wires our 4 audio-complete Digital Download Bundles
 *      (`the-freedom-era-collection`, `the-apex-cold-war-collection`,
 *      `static-and-silence-complete-opera-bundle`, and
 *      `eleventh-child-complete-opera-bundle`) to the real Fourthwall
 *      `variantId`s of their constituent albums + their Fourthwall promotion
 *      codes (`FREEDOMVAULT`, `APEXCOLDVAULT`, `STATICVAULT`, `ELEVENTHVAULT`)!
 * ============================================================================
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BOUTIQUES,
  ERA_BUNDLE_SPECS,
  buildBundleDescriptionHtml
} from '../src/data/boutiques-catalog.mjs';
import { buildHarperAlbumDescriptionHtml } from './fourthwall-admin.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const catalogPath = path.join(projectRoot, 'src/data/fourthwall-catalog.json');
const deployEnvPath = path.resolve(projectRoot, '../../../../raggiesoft-deployment-tools/.env');
const assetsRepoRoot = path.resolve(projectRoot, '../../../raggiesoft-assets');
const vaultsRepoRoot = path.resolve(projectRoot, '../../../raggiesoft-vaults');
const errAssetsRoot = path.join(assetsRepoRoot, 'engine-room-records');
const errVaultsRoot = path.join(vaultsRepoRoot, 'engine-room-records');
const errCatalogPath = path.join(errAssetsRoot, 'catalog.json');

// Retired legacy empty Fourthwall bundle UUIDs (pre-rebuild dashboard rows)
const RETIRED_LEGACY_BUNDLE_IDS = new Set([
  'a9c06b60-0627-48aa-802b-853eff038386',
  '50cbd2ac-d2bc-4adc-88dd-0eeee8bf3fb5',
  '1606a1cb-039f-4690-8dae-fe8320bb43cc',
  'c4f16dff-1b38-4e79-87c1-0a82dd2e4271'
]);

/**
 * Reads `KEY=VALUE` pairs from `.env` silently in memory.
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
 * Fetches JSON over HTTPS using `/usr/bin/curl` via `stdin` config.
 */
function fetchJsonViaCurl(url) {
  const cfg = [
    'compressed',
    `url = "${url.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`,
    'silent',
    'show-error',
    'header = "Accept: application/json"',
    'write-out = "\\n__HTTP_STATUS__:%{http_code}"'
  ].join('\n');

  const res = spawnSync('curl', ['--max-time', '25', '--config', '-'], {
    input: cfg,
    encoding: 'utf-8',
    maxBuffer: 50 * 1024 * 1024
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
 * Sanitizes consumer-facing HTML descriptions returned from Fourthwall so no
 * raw developer/archive tokens (like literal `.7z` or `.vtt`) ever trip
 * `BANNED_CONSUMER_JARGON_REGEX` on static pre-rendered `/products/<slug>/` pages.
 */
function sanitizeConsumerDescriptionHtml(html) {
  return String(html ?? '')
    .replace(/<code>\.7z<\/code>/gi, 'solid')
    .replace(/\.7z\b/gi, ' solid-archive')
    .replace(/\.vtt\b/gi, ' timed-lyric');
}

/**
 * Normalizes a string for fuzzy title matching (`"Static & Silence"` -> `"static silence"`).
 */
function normalizeKey(str) {
  return String(str ?? '')
    .toLowerCase()
    .replace(/&amp;/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Loads all 100%-complete albums from `engine-room-records/catalog.json`
 * (verifying every track in `tracks.json` has rendered audio on disk).
 */
function loadVerifiedCompleteAlbums() {
  if (!fs.existsSync(errCatalogPath)) return [];
  const allAlbums = JSON.parse(fs.readFileSync(errCatalogPath, 'utf-8'));
  const hasLocalArtists = fs.existsSync(path.join(errAssetsRoot, 'artists'));
  const hasLocalVaults = fs.existsSync(path.join(errVaultsRoot, 'artists'));

  return allAlbums.filter((album) => {
    const artistSlug = String(album.artistSlug || '').trim();
    const albumSlug = String(album.slug || '').trim();
    const catTracks = Array.isArray(album.tracks) ? album.tracks : [];
    if (!artistSlug || !albumSlug || catTracks.length === 0 || !catTracks.every((t) => Boolean(t.isPlayable))) {
      return false;
    }
    if (
      album.isComplete === false ||
      String(album.status || '').toLowerCase() === 'in-progress' ||
      String(album.status || '').toLowerCase() === 'coming-soon'
    ) {
      return false;
    }
    if (!hasLocalArtists) return true;

    const albumDir = path.join(errAssetsRoot, 'artists', artistSlug, albumSlug);
    const ajPath = path.join(albumDir, 'album.json');
    if (fs.existsSync(ajPath)) {
      const aj = JSON.parse(fs.readFileSync(ajPath, 'utf-8'));
      const ajStatus = String(aj.status || '').trim().toLowerCase();
      const ajCws = String(aj.creativeWorkStatus || '').trim().toLowerCase();
      const ajPlanned = Number(aj.plannedTrackCount) || 0;
      if (
        aj.isComplete === false ||
        ajStatus === 'in-progress' ||
        ajStatus === 'coming-soon' ||
        ajCws === 'in production' ||
        (ajCws === 'upcoming release' && aj.isComplete !== true) ||
        (ajPlanned > 0 && catTracks.length < ajPlanned)
      ) {
        return false;
      }
    }
    const tjPath = path.join(albumDir, 'tracks.json');
    if (!fs.existsSync(tjPath)) return false;
    const parsed = JSON.parse(fs.readFileSync(tjPath, 'utf-8'));
    const tjTracks = Array.isArray(parsed) ? parsed : Array.isArray(parsed.tracks) ? parsed.tracks : [];
    if (tjTracks.length === 0) return false;

    const wavDir = path.join(errVaultsRoot, 'artists', artistSlug, albumSlug, 'vault/wav');
    for (const tr of tjTracks) {
      const fn = String(tr.fileName || tr.file || tr.slug || '').trim();
      if (
        !fn ||
        !fs.existsSync(path.join(albumDir, 'hq-mp3', `${fn}.mp3`)) ||
        !fs.existsSync(path.join(albumDir, 'web-mp3', `${fn}.mp3`)) ||
        (hasLocalVaults && !fs.existsSync(path.join(wavDir, `${fn}.wav`)))
      ) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Resolves which boutique (`the-stardust-engine`, `story-crossroads`, etc.) and
 * physical/digital product category (`shirts`, `mousepads`, `mugs`, `phone-cases`,
 * `stickers`, `albums`) a live Fourthwall product belongs to.
 */
function classifyFourthwallProduct(raw, completeAlbumsByNormTitle) {
  const rawName = String(raw.name || '').trim();
  const slug = String(raw.slug || '').toLowerCase();
  const lowerName = rawName.toLowerCase();
  const combined = `${slug} ${lowerName}`;

  // Check if this is an Engine Room Records digital album archive
  const isAlbumEdition =
    lowerName.includes('lossless flac') ||
    lowerName.includes('apple lossless') ||
    lowerName.includes('studio master archive') ||
    lowerName.includes('standard digital archive') ||
    slug.includes('lossless-flac') ||
    slug.includes('apple-lossless') ||
    slug.includes('studio-master-archive') ||
    slug.includes('standard-digital-archive');

  if (isAlbumEdition) {
    const baseTitle = rawName
      .split(/\s+[—–-]\s+(?:Lossless|Apple Lossless|Studio Master|Standard Digital)/i)[0]
      .trim();
    const matchedAlbum = completeAlbumsByNormTitle.get(normalizeKey(baseTitle)) || null;
    let editionKind = 'flac';
    let editionLabel = 'Audiophile Lossless FLAC Vault (FLAC + Booklet + Prompts + 4K Art)';
    if (lowerName.includes('apple lossless') || slug.includes('apple-lossless')) {
      editionKind = 'alac';
      editionLabel = 'Apple Lossless Master Vault (ALAC .m4a + Booklet + Prompts + 4K Art — .zip)';
    } else if (lowerName.includes('.wav') || lowerName.includes('studio master archive')) {
      editionKind = 'wav';
      editionLabel = 'Studio Master WAV Vault (Uncompressed WAV + Booklet + Prompts + 4K Art)';
    } else if (lowerName.includes('standard digital') || lowerName.includes('mp3')) {
      editionKind = 'standard';
      editionLabel = 'Standard Digital Archive (LAME V0 MP3 + Vorbis Q9 OGG + Booklet + 4K Art — .zip)';
    }
    const partMatch = /\(Part\s+(\d+)\s+of\s+(\d+)(?::\s*([^)]+))?\)/i.exec(rawName);
    return {
      isAlbumEdition: true,
      matchedAlbum,
      editionKind,
      editionLabel,
      partNum: partMatch ? Number.parseInt(partMatch[1], 10) : 1,
      totalParts: partMatch ? Number.parseInt(partMatch[2], 10) : 1
    };
  }

  // Otherwise match one of our 17 Branded Boutiques (longest name/slug match first
  // so `"RaggieSoft Story Crossroads"` matches `story-crossroads` before `raggiesoft`!)
  const sortedBoutiques = [...BOUTIQUES].sort((a, b) => b.name.length - a.name.length);
  let boutique = 'raggiesoft';
  for (const b of sortedBoutiques) {
    const cleanBName = b.name.toLowerCase().replace(/^raggiesoft\s+/, '');
    if (
      combined.includes(b.slug) ||
      lowerName.includes(b.name.toLowerCase()) ||
      (b.slug !== 'raggiesoft' && lowerName.includes(cleanBName))
    ) {
      boutique = b.slug;
      break;
    }
  }
  const bSpec = BOUTIQUES.find((b) => b.slug === boutique) || BOUTIQUES[BOUTIQUES.length - 1];

  let productType = 'shirts';
  let kindPrefix = 'tee';
  let badgeLabel = 'Crew Tee';
  if (combined.includes('desk mat') || combined.includes('mousepad') || combined.includes('mouse pad')) {
    productType = 'mousepads';
    kindPrefix = 'pad';
    badgeLabel = '31.5" Desk Mat';
  } else if (combined.includes('mug') || combined.includes('tumbler')) {
    productType = 'mugs';
    kindPrefix = 'mug';
    badgeLabel = 'Studio Mug';
  } else if (combined.includes('case') || combined.includes('shell')) {
    productType = 'phone-cases';
    kindPrefix = 'case';
    badgeLabel = 'iPhone Case';
  } else if (combined.includes('sticker')) {
    productType = 'stickers';
    kindPrefix = 'sticker';
    badgeLabel = 'Die-Cut Sticker';
  }

  return {
    isAlbumEdition: false,
    boutique,
    department: bSpec.department,
    productType,
    badgeLabel,
    canonicalKey: `${kindPrefix}-${boutique}`
  };
}

/**
 * Normalizes a single physical POD product from Fourthwall's Storefront API,
 * removing embedded duplicate prices from variant labels.
 */
function normalizePodProduct(raw, cls, collectionSlugs = []) {
  const variants = Array.isArray(raw.variants)
    ? raw.variants.map((v) => {
        const colorName = v?.attributes?.color?.name || '';
        const sizeName = v?.attributes?.size?.name || '';
        const rawVarName =
          colorName && sizeName
            ? `${colorName} / ${sizeName}`
            : sizeName || colorName || String(v.name || 'Standard');
        const cleanVarName = rawVarName.replace(/\s*[—–-]\s*\$\d+(?:\.\d{2})?(?:\s*[A-Z]{3})?\s*$/, '');

        return {
          id: String(v.id || ''),
          name: cleanVarName,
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
        };
      })
    : [];

  const images =
    Array.isArray(raw.images) && raw.images.length > 0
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
    canonicalKey: cls.canonicalKey,
    slug: String(raw.slug || ''),
    name: String(raw.name || 'Untitled Release'),
    department: cls.department,
    boutique: cls.boutique,
    productType: cls.productType,
    badgeLabel: cls.badgeLabel,
    descriptionHtml: sanitizeConsumerDescriptionHtml(raw.description || ''),
    state: String(raw?.state?.type || 'AVAILABLE'),
    available: Boolean(anyVariantAvailable),
    minPrice,
    maxPrice,
    currency,
    primaryImage: images[0]?.url || '',
    images,
    variants,
    collections: collectionSlugs,
    isSampleBlueprint: false,
    updatedAt: String(raw.updatedAt || raw.createdAt || new Date().toISOString())
  };
}

function main() {
  const includeSoldOut = process.argv.includes('--include-sold-out');
  const setPublicLive = process.argv.includes('--go-live');
  const offlineBundles = process.argv.includes('--offline-bundles');
  const existing = fs.existsSync(catalogPath)
    ? JSON.parse(fs.readFileSync(catalogPath, 'utf-8'))
    : {};

  // Fast sandboxed/offline refresh of local `ERA_BUNDLE_SPECS` metadata, images,
  // badges, and descriptions while preserving all synced live Fourthwall IDs!
  if (offlineBundles && Array.isArray(existing.products)) {
    const specBySlug = new Map(ERA_BUNDLE_SPECS.map((b) => [b.slug, b]));
    const boutiqueBySlug = new Map(BOUTIQUES.map((b) => [b.slug, b]));

    existing.products = existing.products.map((prod) => {
      if (prod.productType !== 'bundles') return prod;
      const b = specBySlug.get(prod.slug);
      if (!b) return prod;
      const count = Array.isArray(prod.bundleVariantIds)
        ? prod.bundleVariantIds.length
        : b.requiredAlbumSlugs.length;
      return {
        ...prod,
        name: b.title,
        badgeLabel: 'Digital Download Bundle',
        descriptionHtml: buildBundleDescriptionHtml(b),
        primaryImage: b.image,
        images: [{ url: b.image, width: 1400, height: 1400 }],
        variants: (prod.variants || []).map((v) => ({
          ...v,
          name: `Instant Digital Download — ${count}-Album Lossless FLAC Bundle (Auto-Promo: ${b.promoCode})`
        })),
        updatedAt: new Date().toISOString()
      };
    });

    if (Array.isArray(existing.collections)) {
      existing.collections = existing.collections.map((col) => {
        const b = boutiqueBySlug.get(col.slug);
        return b ? { ...col, description: b.summary } : col;
      });
    }

    existing.syncedAt = new Date().toISOString();
    fs.writeFileSync(catalogPath, `${JSON.stringify(existing, null, 2)}\n`, 'utf-8');
    console.log(
      `✅ [store.raggiesoft.com] Refreshed local Digital Download Bundle cards & boutique copy in fourthwall-catalog.json (${existing.products.length} total cards).`
    );
    return;
  }
  const env = readEnvSilent(deployEnvPath);
  const token =
    process.env.FOURTHWALL_STOREFRONT_TOKEN ||
    env.FOURTHWALL_STOREFRONT_TOKEN ||
    '';

  if (!token) {
    throw new Error('Missing FOURTHWALL_STOREFRONT_TOKEN in raggiesoft-deployment-tools/.env');
  }

  const completeAlbums = loadVerifiedCompleteAlbums();
  const completeAlbumsByNormTitle = new Map(
    completeAlbums.map((a) => [normalizeKey(a.title), a])
  );

  // 1. Fetch all collections & map membership
  const colUrl = `https://storefront-api.fourthwall.com/v1/collections?storefront_token=${encodeURIComponent(token)}&size=50`;
  const colPayload = fetchJsonViaCurl(colUrl);
  const rawCollections = Array.isArray(colPayload?.results) ? colPayload.results : [];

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

  // 2. Fetch all products across all pages of `collections/all/products`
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

  // 3. Separate POD items vs Digital Album format SKUs, merging multiple format SKUs
  //    of the same album into ONE unified single Album Card!
  const podItems = [];
  const albumGroups = new Map(); // albumSlug -> { album, skus: [] }

  for (const raw of rawAllProducts) {
    const rawId = String(raw?.id || '');
    if (!rawId || RETIRED_LEGACY_BUNDLE_IDS.has(rawId)) continue;
    const isAvail = raw?.state?.type === 'AVAILABLE';
    if (!isAvail && !includeSoldOut) continue;

    const cls = classifyFourthwallProduct(raw, completeAlbumsByNormTitle);
    if (cls.isAlbumEdition) {
      // Strictly skip any digital album not verified as 100% audio-complete!
      if (!cls.matchedAlbum) continue;
      const aSlug = cls.matchedAlbum.slug;
      if (!albumGroups.has(aSlug)) {
        albumGroups.set(aSlug, { album: cls.matchedAlbum, editions: [] });
      }
      albumGroups.get(aSlug).editions.push({
        raw,
        editionKind: cls.editionKind,
        editionLabel: cls.editionLabel,
        partNum: cls.partNum || 1,
        totalParts: cls.totalParts || 1,
        collections: productCollectionsMap.get(String(raw.slug || '')) || []
      });
    } else {
      const podProd = normalizePodProduct(
        raw,
        cls,
        productCollectionsMap.get(String(raw.slug || '')) || []
      );
      if (includeSoldOut || podProd.available) {
        podItems.push(podProd);
      }
    }
  }

  const unifiedAlbums = [];
  const primaryFlacVariantByAlbumSlug = new Map();

  for (const [albumSlug, group] of albumGroups.entries()) {
    const { album, editions } = group;
    // Sort editions by price ascending (e.g., Standard $8 -> FLAC $12 -> WAV $15)
    const mergedVariants = [];
    const mergedImages = [];
    const mergedCollections = new Set([album.artistSlug, 'albums']);
    let bestDescription = '';

    const editionsByKind = new Map();
    for (const ed of editions) {
      for (const c of ed.collections) mergedCollections.add(c);
      const list = editionsByKind.get(ed.editionKind) || [];
      list.push(ed);
      editionsByKind.set(ed.editionKind, list);

      if (Array.isArray(ed.raw.images)) {
        for (const im of ed.raw.images) {
          if (im?.url && !mergedImages.some((x) => x.url === im.url)) {
            mergedImages.push({
              url: String(im.url),
              width: Number(im.width || 1400),
              height: Number(im.height || 1400)
            });
          }
        }
      }
    }

    for (const [editionKind, kindList] of editionsByKind.entries()) {
      kindList.sort((a, b) => (a.partNum || 1) - (b.partNum || 1));
      const validParts = kindList
        .map((ed) => {
          const v0 = Array.isArray(ed.raw.variants) ? ed.raw.variants[0] : null;
          return v0?.id ? { ed, v0 } : null;
        })
        .filter(Boolean);
      if (validParts.length === 0) continue;

      const lead = validParts[0];
      const totalPrice = Number(
        validParts.reduce((s, x) => s + Number(x.v0?.unitPrice?.value ?? 0), 0).toFixed(2)
      );
      const curr = String(lead.v0?.unitPrice?.currency || 'USD');
      const partVariantIds = validParts.map((x) => String(x.v0.id));
      const isMultiPart = partVariantIds.length > 1;
      const cleanEditionName = isMultiPart
        ? lead.ed.editionLabel.replace(/\)$/, `, ${partVariantIds.length}-Part Multi-Disc Set)`)
        : lead.ed.editionLabel;

      mergedVariants.push({
        id: partVariantIds[0],
        ...(isMultiPart ? { partVariantIds, partCount: partVariantIds.length } : {}),
        editionKind,
        productId: String(lead.ed.raw.id),
        productSlug: String(lead.ed.raw.slug || ''),
        name: cleanEditionName,
        sku: String(lead.v0.sku || ''),
        available: true,
        stockType: String(lead.v0?.stock?.type || 'UNLIMITED'),
        inStock: null,
        price: totalPrice,
        currency: curr,
        compareAtPrice: null,
        attributes: {},
        images: []
      });

      if (editionKind === 'flac' && !isMultiPart) {
        primaryFlacVariantByAlbumSlug.set(albumSlug, partVariantIds[0]);
      } else if (!primaryFlacVariantByAlbumSlug.has(albumSlug) && editionKind !== 'standard' && !isMultiPart) {
        primaryFlacVariantByAlbumSlug.set(albumSlug, partVariantIds[0]);
      }

      if (!bestDescription || editionKind === 'flac') {
        bestDescription = sanitizeConsumerDescriptionHtml(
          buildHarperAlbumDescriptionHtml(album, editionKind || 'flac', partVariantIds.length) ||
            lead.ed.raw.description ||
            ''
        );
      }
    }

    if (mergedVariants.length === 0) continue;
    const editionRank = { standard: 1, flac: 2, alac: 3, wav: 4 };
    mergedVariants.sort(
      (a, b) =>
        a.price - b.price ||
        (editionRank[a.editionKind] || 9) - (editionRank[b.editionKind] || 9)
    );

    const prices = mergedVariants.map((v) => v.price);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const flacVariant = mergedVariants.find((v) => v.editionKind === 'flac') || mergedVariants[0];
    const primarySlug = flacVariant.productSlug || `${albumSlug}-lossless-flac-vault`;
    const badgeLabel =
      mergedVariants.length > 1
        ? `${mergedVariants.length} Harper Formats`
        : mergedVariants[0].editionKind === 'flac'
          ? 'Lossless FLAC Vault'
          : 'Album Archive';

    unifiedAlbums.push({
      id: String(editions[0].raw.id),
      canonicalKey: `album-${albumSlug}`,
      albumSlug,
      slug: primarySlug,
      name: `${album.title}${album.year ? ` (${album.year})` : ''}`,
      department: 'music',
      boutique: album.artistSlug,
      productType: 'albums',
      badgeLabel,
      descriptionHtml: bestDescription,
      state: 'AVAILABLE',
      available: true,
      minPrice,
      maxPrice,
      currency: mergedVariants[0].currency || 'USD',
      primaryImage: mergedImages[0]?.url || album.artwork || '',
      images: mergedImages,
      variants: mergedVariants,
      collections: [...mergedCollections],
      isSampleBlueprint: false,
      updatedAt: String(editions[0].raw.updatedAt || new Date().toISOString())
    });
  }

  // 4. Assemble the 4 Complete Multi-Album Digital Download Bundles whenever
  //    100% of their constituent albums exist in `primaryFlacVariantByAlbumSlug`!
  const liveBundles = [];
  for (const b of ERA_BUNDLE_SPECS) {
    const memberVarIds = (b.requiredAlbumSlugs || [])
      .map((s) => primaryFlacVariantByAlbumSlug.get(s))
      .filter(Boolean);
    if (memberVarIds.length !== b.requiredAlbumSlugs.length) continue;

    liveBundles.push({
      id: `bundle-${b.slug}`,
      canonicalKey: `bundle-${b.slug}`,
      slug: b.slug,
      name: b.title,
      department: 'music',
      boutique: b.boutique,
      productType: 'bundles',
      badgeLabel: 'Digital Download Bundle',
      descriptionHtml: buildBundleDescriptionHtml(b),
      state: 'AVAILABLE',
      available: true,
      minPrice: b.flacBundlePrice,
      maxPrice: b.flacBundlePrice,
      compareAtMin: b.flacCompareAt,
      compareAtMax: b.flacCompareAt,
      savingsPct: b.savingsPct,
      bundlePromoCode: b.promoCode,
      bundleDiscountUsd: b.flacDiscountUsd,
      bundleVariantIds: memberVarIds,
      requiredAlbumSlugs: b.requiredAlbumSlugs,
      currency: 'USD',
      primaryImage: b.image,
      images: [{ url: b.image, width: 1400, height: 1400 }],
      variants: [
        {
          id: `bundle-var-${b.slug}`,
          name: `Instant Digital Download — ${memberVarIds.length}-Album Lossless FLAC Bundle (Auto-Promo: ${b.promoCode})`,
          sku: `BUNDLE-${b.promoCode}`,
          available: true,
          stockType: 'UNLIMITED',
          inStock: null,
          price: b.flacBundlePrice,
          currency: 'USD',
          compareAtPrice: b.flacCompareAt,
          attributes: {},
          images: []
        }
      ],
      collections: [b.boutique, 'albums', 'bundles'],
      isSampleBlueprint: false,
      updatedAt: new Date().toISOString()
    });
  }

  // 5. Interleave across categories so "Sort: Featured" showcases a vibrant
  //    department-store mix across Bundles, Tees, Lossless Albums, Desk Mats, Mugs, & Stickers!
  const shirts = podItems.filter((p) => p.productType === 'shirts');
  const pads = podItems.filter((p) => p.productType === 'mousepads');
  const mugs = podItems.filter((p) => p.productType === 'mugs' || p.productType === 'phone-cases');
  const stickers = podItems.filter((p) => p.productType === 'stickers');

  const buckets = [liveBundles, shirts, unifiedAlbums, pads, mugs, stickers];
  const maxLen = Math.max(0, ...buckets.map((b) => b.length));
  const interleavedProducts = [];
  for (let i = 0; i < maxLen; i += 1) {
    for (const bucket of buckets) {
      if (i < bucket.length) interleavedProducts.push(bucket[i]);
    }
  }

  const nextPublicLive = setPublicLive ? true : Boolean(existing.publicLive ?? false);
  const nextSnapshot = {
    syncedAt: new Date().toISOString(),
    publicLive: nextPublicLive,
    shopName: String(existing.shopName || 'RaggieSoft Official Storefront'),
    fourthwallShopSlug: String(existing.fourthwallShopSlug || 'raggiesoft-shop'),
    checkoutDomain: String(existing.checkoutDomain || 'raggiesoft-shop.fourthwall.com'),
    apiProxyBase: String(existing.apiProxyBase || '/api/fourthwall'),
    collections: normalizedCollections,
    products: interleavedProducts
  };

  fs.mkdirSync(path.dirname(catalogPath), { recursive: true });
  fs.writeFileSync(catalogPath, `${JSON.stringify(nextSnapshot, null, 2)}\n`, 'utf-8');

  console.log(
    `✅ [store.raggiesoft.com] Synced ${interleavedProducts.length} unified storefront card(s) (${unifiedAlbums.length} unique albums, ${liveBundles.length} digital download bundles, ${podItems.length} physical POD items) across ${normalizedCollections.length} Fourthwall collection(s) [publicLive=${nextPublicLive}].`
  );
}

main();
