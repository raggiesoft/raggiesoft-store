#!/usr/bin/env node
/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/build.mjs
 * Property: https://store.raggiesoft.com (RaggieSoft Official Storefront)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The complete zero-dependency Node.js ES Module Static Site Generator (SSG)
 *   for `https://store.raggiesoft.com`. Using only Node.js built-in modules
 *   (`node:child_process`, `node:crypto`, `node:fs`, `node:http`, `node:path`,
 *   `node:url`), it compiles pure static HTML, CSS, JS, JSON, and XML into
 *   `dist/` with zero third-party `npm` supply-chain surface.
 *
 * INPUTS & OUTPUTS:
 *   - Inputs:
 *       1. `src/data/fourthwall-catalog.json` (synced from Fourthwall's API)
 *       2. `raggiesoft-assets/engine-room-records/catalog.json` (used to build
 *          5-part Engine Room Records Lossless Studio Master layout samples)
 *       3. `src/styles.css` & `src/storefront-app.js`
 *   - Outputs (`dist/`):
 *       1. `dist/index.html` (Public "Coming Soon" Gate + `?preview=1` Live Storefront)
 *       2. `dist/support/index.html` (Order Support & Fourthwall Merchant-of-Record Info)
 *       3. `dist/products/<slug>/index.html` (Static SEO product pages for synced items)
 *       4. `dist/404.html`, `dist/api/catalog.json`, `dist/sitemap.xml`,
 *          `dist/robots.txt`, and `dist/726167676965736f6674696e6465786e.txt`
 * ============================================================================
 */

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const srcRoot = path.join(projectRoot, 'src');
const distRoot = path.join(projectRoot, 'dist');
const catalogJsonPath = path.join(srcRoot, 'data/fourthwall-catalog.json');
const errCatalogPath = path.resolve(
  projectRoot,
  '../../../raggiesoft-assets/engine-room-records/catalog.json'
);
const ogScriptPath = path.join(__dirname, 'generate-og-cards.py');

const SITE_ORIGIN = 'https://store.raggiesoft.com';
const CDN_ORIGIN = 'https://assets.raggiesoft.com';
const INDEXNOW_KEY = '726167676965736f6674696e6465786e';
const NETWORK_ASSET_VERSION = '20261213b';
const GA_MEASUREMENT_ID = 'G-P9RG9JVYB6';

const OG_HOME_IMAGE = `${CDN_ORIGIN}/raggiesoft-store/images/og/og-store-home.jpg`;
const OG_SUPPORT_IMAGE = `${CDN_ORIGIN}/raggiesoft-store/images/og/og-store-support.jpg`;

// Automatic zero-sparkle & consumer-friendly language guardrails
const BANNED_SPARKLE_REGEX =
  /(?:\bph-(?:sparkles?|magic-wand)\b|\bfa-(?:[a-z0-9-]+-)?sparkles?\b|\bfa-stars\b|\bbi-stars\b|\blucide-sparkles?\b|\u2728)/u;
const BANNED_CONSUMER_JARGON_REGEX =
  /\b(?:AMD64|ARM64|x86_64|Inno\s+Setup|WebVTT|HUMAN_VERIFIED|Named\s+Pipes|Zero-Database|Flat-File|WCAG|Section\s+508|localStorage|prefers-color-scheme|Choose\s+Your\s+Own\s+Adventure|CYOA)\b/i;

/**
 * Escapes HTML special characters (`&`, `<`, `>`, `"`, `'`).
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Clamps OpenGraph `<title>` (`<= 60` chars) and `description` (`<= 155` chars)
 * cleanly on word boundaries so SEO validators pass 100% of the time.
 */
function clampMeta(raw, maxLen) {
  const clean = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[.,;:—–-\s]+$/, '')}…`;
}

/**
 * Computes an 8-character SHA-256 content hash for immutable cache-busting
 * asset filenames (`styles.<hash>.css`, `storefront-app.<hash>.js`).
 */
function shortHash(content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 8);
}

/**
 * Builds 2 interactive 5-part Engine Room Records Lossless Studio Master
 * sample cards (`Crimson Node` & `Starfield Calibration`) from `catalog.json`
 * so `?preview=1` lets Michael inspect the exact preserved 5-part editorial
 * layout even when Fourthwall has 0 active products published!
 */
function buildBlueprintSamples() {
  if (!fs.existsSync(errCatalogPath)) return [];
  let errAlbums = [];
  try {
    errAlbums = JSON.parse(fs.readFileSync(errCatalogPath, 'utf-8'));
  } catch {
    return [];
  }

  const targetSlugs = ['2002-crimson-node', '2011-starfield-calibration'];
  const samples = [];

  for (const slug of targetSlugs) {
    const album = errAlbums.find((a) => a.slug === slug);
    if (!album) continue;
    const playable = (album.tracks || []).filter((t) => t.isPlayable);
    const olItems = playable
      .map(
        (t) =>
          `<li><strong>${escapeHtml(t.title)}${t.version ? ` (${escapeHtml(t.version)})` : ''}</strong> &ndash; ${escapeHtml(t.duration || '0:00')}</li>`
      )
      .join('');

    const descHtml = [
      `<p><strong>Engine Room Records: Lossless Audio Division</strong></p>`,
      `<p>Experience <em>${escapeHtml(album.title)}</em> exactly as it sounded on the studio monitors. This vault release contains the uncompressed, pristine studio master files for ${escapeHtml(album.artist)}&rsquo;s ${escapeHtml(album.year || '')} album.</p>`,
      `<p>${escapeHtml(album.description || '')}</p>`,
      `<p><strong>OFFICIAL TRACKLISTING</strong></p>`,
      `<ol>${olItems}</ol>`,
      `<p><strong>THE AUDIOPHILE PAYLOAD</strong></p>`,
      `<ul>`,
      `<li><strong>Lossless Masters:</strong> Pure, uncompressed WAV files for all ${playable.length} tracks, preserving the exact bit-depth and sample rate of the original studio masters.</li>`,
      `<li><strong>The Master Booklet:</strong> Digital booklet featuring complete lyrics, liner notes, and production details.</li>`,
      `<li><strong>Gallery Art:</strong> High-resolution 4K digital cover art.</li>`,
      `</ul>`,
      `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
      `<p><em><strong>In-Universe:</strong> ${escapeHtml(album.artist)} is a fictional musical project operating within the narrative universe of RaggieSoft.<br><strong>Real-World:</strong> Original digital audio release (2026) by Michael P. Ragsdale under Engine Room Records, co-produced using a commercial Suno license.</em></p>`
    ].join('\n');

    samples.push({
      id: `sample-${album.slug}`,
      slug: `${album.slug}-studio-master-archive-wav`,
      name: `${album.title} - Studio Master Archive (.wav)`,
      descriptionHtml: descHtml,
      available: true,
      minPrice: 15,
      currency: 'USD',
      primaryImage: album.artwork || '',
      variants: [{ id: '', name: 'Lossless WAV Archive', available: true, price: 15, currency: 'USD' }],
      collections: [],
      isSampleBlueprint: true
    });
  }

  return samples;
}

/**
 * Renders the complete HTML5 document shell including:
 *   - OpenGraph & Twitter Card metadata (`<= 60` char title, `<= 155` char desc)
 *   - Shared RaggieSoft Network Bar (`raggiesoft-network.{css,js}`)
 *   - Single-row mobile header (`<header class="site-header" data-theme="dark">`)
 *     with `>= 44x44px` `.rs-mobile-header-toggle` and `#header-navigation-panel`
 *   - Slide-out Fourthwall Shopping Bag drawer & Product Detail modal
 *   - Mandatory Fictitious Persons & Entities legal disclaimer
 */
function renderDocumentShell({
  title,
  description,
  canonicalPath,
  ogImage = OG_HOME_IMAGE,
  robots = 'index, follow',
  currentNav = 'home',
  bodyHtml,
  cssHref,
  jsHref,
  clientConfigJson
}) {
  const safeTitle = clampMeta(title, 60);
  const safeDesc = clampMeta(description, 155);
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath === '/' ? '' : canonicalPath}`;

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: 'RaggieSoft Official Storefront',
    url: SITE_ORIGIN,
    description: safeDesc,
    brand: {
      '@type': 'Brand',
      name: 'RaggieSoft & Engine Room Records'
    }
  });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)}</title>
  <meta name="description" content="${escapeHtml(safeDesc)}" />
  <meta name="robots" content="${escapeHtml(robots)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />

  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="RaggieSoft Storefront" />
  <meta property="og:title" content="${escapeHtml(safeTitle)}" />
  <meta property="og:description" content="${escapeHtml(safeDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(safeTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(safeDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />

  <link rel="icon" type="image/png" href="${CDN_ORIGIN}/common/images/favicon.png" />
  <link rel="stylesheet" href="${CDN_ORIGIN}/common/css/raggiesoft-network.css?v=${NETWORK_ASSET_VERSION}" />
  <link rel="stylesheet" href="${escapeHtml(cssHref)}" />

  <script async src="https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    (function () {
      var cfg = { anonymize_ip: true };
      var socialEvt = null;
      try {
        var u = new URL(window.location.href);
        var sp = u.searchParams;
        var ref = (document.referrer || '').toLowerCase();
        var fbSrc = ref.indexOf('instagram.com') !== -1 ? 'instagram' : (ref.indexOf('threads.net') !== -1 ? 'threads' : 'facebook');
        var clickMap = [['fbclid', fbSrc, 'social'], ['mibextid', 'facebook', 'social'], ['sfnsn', 'facebook', 'social'], ['fb_source', 'facebook', 'social'], ['fb_ref', 'facebook', 'social'], ['igshid', 'instagram', 'social'], ['igsh', 'instagram', 'social'], ['ttclid', 'tiktok', 'social'], ['li_fat_id', 'linkedin', 'social'], ['twclid', 'x', 'social'], ['rdt_cid', 'reddit', 'social'], ['msclkid', 'bing', 'cpc']];
        for (var i = 0; i < clickMap.length; i++) {
          if (sp.has(clickMap[i][0])) {
            if (!sp.has('utm_source')) cfg.campaign_source = clickMap[i][1];
            if (!sp.has('utm_medium')) cfg.campaign_medium = clickMap[i][2];
            if (!sp.has('utm_campaign')) cfg.campaign_name = clickMap[i][1] + '_share';
            socialEvt = { social_network: clickMap[i][1], click_id_param: clickMap[i][0], landing_path: u.pathname || '/' };
            break;
          }
        }
        var noiseKeys = ['fbclid', 'mibextid', 'sfnsn', 'fb_action_ids', 'fb_action_types', 'fb_source', 'fb_ref', 'igshid', 'igsh', 'ttclid', 'li_fat_id', 'twclid', 'rdt_cid', 'msclkid'];
        var stripped = false;
        for (var j = 0; j < noiseKeys.length; j++) { if (sp.has(noiseKeys[j])) { sp.delete(noiseKeys[j]); stripped = true; } }
        if (stripped) {
          var cleanQuery = sp.toString();
          var cleanRel = u.pathname + (cleanQuery ? '?' + cleanQuery : '') + u.hash;
          cfg.page_location = u.origin + cleanRel;
          var cleanBar = function () { try { if (window.history && typeof window.history.replaceState === 'function') window.history.replaceState(window.history.state, '', cleanRel); } catch (e2) {} };
          if (document.readyState === 'complete') cleanBar(); else window.addEventListener('load', cleanBar, { once: true });
        }
      } catch (e) {}
      gtag('config', '${GA_MEASUREMENT_ID}', cfg);
      if (socialEvt) gtag('event', 'social_click_arrival', socialEvt);
    })();
  </script>
  <script type="application/ld+json">${jsonLd}</script>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>

  <nav class="rs-network-bar" aria-label="RaggieSoft Ecosystem Network">
    <div class="rs-network-bar-inner">
      <span class="rs-network-label">RaggieSoft Network:</span>
      <ul class="rs-network-links">
        <li><a href="https://raggiesoft.com">🌐 Hub</a></li>
        <li><a href="https://store.raggiesoft.com" aria-current="page" class="is-active">🛍️ Store</a></li>
        <li><a href="https://music.raggiesoft.com">🎧 Music</a></li>
        <li><a href="https://books.raggiesoft.com">📚 Books</a></li>
        <li><a href="https://engineroom.raggiesoft.com">⚙️ Engine Room</a></li>
        <li><a href="https://updates.raggiesoft.com">📰 Updates</a></li>
      </ul>
    </div>
  </nav>

  <header class="site-header" data-theme="dark">
    <div class="header-inner">
      <a href="/" class="brand-link">
        <span class="brand-badge" aria-hidden="true">RS</span>
        <span>RaggieSoft Store</span>
      </a>

      <div class="header-actions-mobile">
        <button type="button" class="bag-trigger-btn" data-open-bag hidden aria-label="Open Shopping Bag">
          <span>Bag</span>
          <span class="bag-count-pill" data-bag-count>0</span>
        </button>

        <button
          type="button"
          class="rs-mobile-header-toggle"
          data-rs-mobile-toggle
          aria-expanded="false"
          aria-controls="header-navigation-panel"
          aria-label="Toggle site navigation menu"
        >
          <svg class="rs-icon-bars" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
          <svg class="rs-icon-close" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
            <line x1="6" y1="6" x2="18" y2="18"></line>
            <line x1="6" y1="18" x2="18" y2="6"></line>
          </svg>
        </button>
      </div>

      <div id="header-navigation-panel" class="nav-panel" data-rs-collapsible="true">
        <ul class="nav-list">
          <li><a href="/" class="nav-link" ${currentNav === 'home' ? 'aria-current="page"' : ''}>Storefront</a></li>
          <li><a href="/support" class="nav-link" ${currentNav === 'support' ? 'aria-current="page"' : ''}>Order Support &amp; FAQ</a></li>
          <li><a href="https://music.raggiesoft.com" class="nav-link">Stream Free in The Listening Room ↗</a></li>
        </ul>
      </div>
    </div>
  </header>

  <div id="store-preview-ribbon" class="preview-ribbon" hidden role="region" aria-label="Storefront Preview Mode">
    <div class="preview-ribbon-inner">
      <div>
        <strong>Preview Mode Active:</strong> You are viewing the live dynamic Fourthwall storefront while the public sees Coming Soon.
        <span id="preview-sync-status" style="opacity:0.9;margin-left:0.35rem;"></span>
      </div>
      <div class="preview-ribbon-actions">
        <button type="button" class="preview-mini-btn" data-action="refresh-fw-api">Refresh Fourthwall Feed</button>
        <button type="button" class="preview-mini-btn" data-exit-preview>Exit Preview</button>
      </div>
    </div>
  </div>

  <main id="main-content" class="main-container">
    ${bodyHtml}
  </main>

  <div id="product-detail-backdrop" class="overlay-backdrop" hidden role="dialog" aria-modal="true" aria-label="Release Details">
    <div id="product-detail-content" class="detail-dialog"></div>
  </div>

  <div id="cart-drawer-backdrop" class="cart-drawer-backdrop" hidden role="dialog" aria-modal="true" aria-label="Shopping Bag">
    <aside class="cart-drawer">
      <div class="cart-header" style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;">
        <h2 style="margin:0;font-size:1.15rem;">Your Shopping Bag</h2>
        <button type="button" class="btn" style="min-height:36px;padding:0.35rem 0.75rem;" data-close-bag aria-label="Close Shopping Bag">&times; Close</button>
      </div>
      <div id="cart-items-mount" class="cart-items"></div>
      <div id="cart-footer-mount" class="cart-footer"></div>
    </aside>
  </div>

  <footer class="site-footer">
    <div class="footer-inner">
      <div>
        <strong>RaggieSoft</strong>, <strong>RaggieSoft Media</strong>, <strong>Engine Room Records</strong>, <strong>Ocean View Archives</strong>, and <strong>RaggieSoft Story Crossroads</strong> are unincorporated personal brand names of <strong>Michael P. Ragsdale</strong>.
      </div>
      <div>
        <strong>Merchant of Record Notice:</strong> All physical merchandise and paid digital master orders placed through this storefront are processed, taxed, fulfilled, and supported directly by <strong>Fourthwall Inc.</strong> as the independent legal Merchant of Record. RaggieSoft never collects or stores payment card numbers.
      </div>
      <div>
        <strong>Work of Fiction Disclaimer:</strong> All characters, bands (including The Stardust Engine, Crimson Node, Fractured Prisms, The Paper Wall, Mana Canvas, Firelight, The Arctic Symphony Project, and The Hoshizora Ensemble), biographies, universities (CPI, VDU), corporations (Apex Records, OmniCorp), transit agencies, and narrative events across RaggieSoft works are fictitious. Any resemblance to actual persons, living or dead, or actual organizations is purely coincidental.
      </div>
      <div>
        <a href="/">Storefront</a> &bull;
        <a href="/support">Order Support &amp; Returns</a> &bull;
        <a href="https://music.raggiesoft.com">The Listening Room</a> &bull;
        <a href="https://raggiesoft.com/about/privacy">Privacy Policy</a> &bull;
        <a href="https://raggiesoft.com/about/terms">Terms of Use</a>
      </div>
    </div>
  </footer>

  <script>window.__RS_STORE_CONFIG__ = ${clientConfigJson};</script>
  <script src="${escapeHtml(jsHref)}" defer></script>
  <script src="${CDN_ORIGIN}/common/js/raggiesoft-network.js?v=${NETWORK_ASSET_VERSION}" defer></script>
</body>
</html>
`;

  if (BANNED_SPARKLE_REGEX.test(html)) {
    throw new Error(`Banned sparkle glyph detected while rendering ${canonicalPath}`);
  }
  const bodyWithoutScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '');
  if (BANNED_CONSUMER_JARGON_REGEX.test(bodyWithoutScripts)) {
    throw new Error(`Banned technical jargon detected in consumer HTML on ${canonicalPath}`);
  }

  return html;
}

function renderHomeBody() {
  return `
    <section id="store-coming-soon-view" aria-labelledby="coming-soon-heading">
      <div class="hero-card">
        <span class="eyebrow">RaggieSoft &amp; Engine Room Records • Official Storefront</span>
        <h1 id="coming-soon-heading" class="hero-title">A Brand-New Storefront Is Coming Soon</h1>
        <p class="hero-lead">
          We are rebuilding the official RaggieSoft &amp; Engine Room Records shop from the ground up with fresh lossless studio master archives and physical apparel. While the new shelves are being stocked, every single album streams <strong>100% free in High Quality</strong> right inside The Listening Room.
        </p>
        <div class="btn-row">
          <a href="https://music.raggiesoft.com" class="btn btn-primary">
            Stream All 40 Albums Free in High Quality ↗
          </a>
          <a href="https://books.raggiesoft.com" class="btn">
            Read Companion Novels in Book Reader ↗
          </a>
          <a href="/support" class="btn">
            Need Help With a Previous Order?
          </a>
        </div>
      </div>

      <div class="info-grid">
        <article class="info-card">
          <h2>Free High-Quality Music Streaming</h2>
          <p>
            All eight Engine Room Records bands now stream free in crisp 320 kbps High Quality (with automatic Data Saver protection on mobile connections) alongside synchronized lyrics and Story Cinema artwork at <a href="https://music.raggiesoft.com">music.raggiesoft.com</a>.
          </p>
        </article>
        <article class="info-card">
          <h2>Lossless Studio Master Vault (In Preparation)</h2>
          <p>
            Our upcoming Audiophile Vault releases pair uncompressed studio WAV masters with full digital lyric and lore booklets and 4K cover artwork—fulfilled directly via Fourthwall.
          </p>
        </article>
        <article class="info-card">
          <h2>Previous Order Support</h2>
          <p>
            Placed an order before our storefront refresh? All historical digital downloads, shipping tracking, and returns remain fully supported through our <a href="/support">Order Support &amp; FAQ</a> page.
          </p>
        </article>
      </div>
    </section>

    <section id="store-live-catalog-view" hidden aria-labelledby="live-catalog-heading">
      <div class="hero-card">
        <span class="eyebrow">Engine Room Records &amp; RaggieSoft • Direct-to-Fan Catalog</span>
        <h1 id="live-catalog-heading" class="hero-title">Official Merchandise &amp; Lossless Studio Vault</h1>
        <p class="hero-lead">
          Every full album already streams free in High Quality inside <a href="https://music.raggiesoft.com">The Listening Room</a>. Here you can collect uncompressed 24-bit/16-bit Studio Master (.wav) vault editions and official band apparel—fulfilled securely by Fourthwall as Merchant of Record.
        </p>
      </div>

      <div id="dynamic-catalog-mount"></div>
    </section>
  `;
}

function renderSupportBody(checkoutDomain) {
  return `
    <section class="hero-card" aria-labelledby="support-heading">
      <span class="eyebrow">Customer Care • Fourthwall Merchant of Record</span>
      <h1 id="support-heading" class="hero-title">Order Support, Digital Downloads &amp; Returns FAQ</h1>
      <p class="hero-lead">
        All physical merchandise and paid digital master archives ordered through <strong>store.raggiesoft.com</strong> are processed, taxed, shipped, and supported directly by <strong>Fourthwall Inc.</strong> as the legal Merchant of Record.
      </p>
      <div class="btn-row">
        <a href="https://${escapeHtml(checkoutDomain)}/contact" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
          Contact Fourthwall Order Support ↗
        </a>
        <a href="https://${escapeHtml(checkoutDomain)}/pages/returns-faq" target="_blank" rel="noopener noreferrer" class="btn">
          Fourthwall Returns &amp; Shipping FAQ ↗
        </a>
        <a href="/" class="btn">
          &larr; Back to Storefront
        </a>
      </div>
    </section>

    <div class="info-grid">
      <article class="info-card">
        <h2>Where is my digital download link?</h2>
        <p>
          Fourthwall sends an instant download receipt straight to the email address entered at checkout. If you need a fresh download link resent, reach out via Fourthwall Order Support above with your order number.
        </p>
      </article>
      <article class="info-card">
        <h2>Zero Payment Data on RaggieSoft Servers</h2>
        <p>
          Checkout happens exclusively on Fourthwall&rsquo;s encrypted checkout host. Michael P. Ragsdale never collects, views, or stores credit card numbers, billing addresses, or payment instruments.
        </p>
      </article>
      <article class="info-card">
        <h2>Looking for free MP3 streaming &amp; downloads?</h2>
        <p>
          You never need to buy anything to enjoy our music! Every playable song streams free in 320 kbps High Quality—with free CC BY-SA 4.0 MP3 downloads—anytime at <a href="https://music.raggiesoft.com">The Listening Room</a>.
        </p>
      </article>
    </div>
  `;
}

function renderProductPageBody(product) {
  const priceLabel = `$${Number(product.minPrice || 0).toFixed(2)} ${product.currency || 'USD'}`;
  const firstVar = product.variants?.[0];
  return `
    <nav aria-label="Breadcrumb" style="margin-bottom:1rem;font-size:0.88rem;">
      <a href="/">Storefront</a> &rsaquo; <strong>${escapeHtml(product.name)}</strong>
    </nav>
    <article class="hero-card">
      <div class="detail-layout">
        <div>
          ${
            product.primaryImage
              ? `<img src="${escapeHtml(product.primaryImage)}" alt="${escapeHtml(product.name)}" style="width:100%;border-radius:0.85rem;border:1px solid var(--border-subtle);" />`
              : ''
          }
          <p style="font-size:1.35rem;font-weight:800;color:var(--brand-emerald);margin:0.9rem 0;">${escapeHtml(priceLabel)}</p>
          ${
            firstVar?.id
              ? `<button type="button" class="btn btn-primary" style="width:100%;" data-quick-add="${escapeHtml(firstVar.id)}">Add to Shopping Bag</button>`
              : ''
          }
        </div>
        <div>
          <span class="eyebrow">Official Release • Fulfilled by Fourthwall</span>
          <h1 style="margin:0 0 1rem;font-size:1.75rem;">${escapeHtml(product.name)}</h1>
          <div class="detail-description" style="margin-top:0;border-top:0;padding-top:0;">
            ${product.descriptionHtml || ''}
          </div>
        </div>
      </div>
    </article>
  `;
}

function render404Body() {
  return `
    <section class="hero-card" aria-labelledby="not-found-heading">
      <span class="eyebrow">HTTP 404 • Shelf Not Found</span>
      <h1 id="not-found-heading" class="hero-title">We Couldn&rsquo;t Find That Store Page</h1>
      <p class="hero-lead">
        That product link may have been retired during our storefront refresh. Head back to the main storefront or stream our complete music catalog free in High Quality in The Listening Room.
      </p>
      <div class="btn-row">
        <a href="/" class="btn btn-primary">Return to Storefront Home</a>
        <a href="https://music.raggiesoft.com" class="btn">Open The Listening Room ↗</a>
      </div>
    </section>
  `;
}

function buildSite() {
  const t0 = Date.now();

  // 1. Render deterministic 1200x630 OpenGraph cards if Python + Pillow are available
  if (fs.existsSync(ogScriptPath)) {
    spawnSync('python3', [ogScriptPath], { stdio: 'inherit' });
  }

  // 2. Load Fourthwall catalog snapshot + 5-part blueprint preview samples
  const snapshot = fs.existsSync(catalogJsonPath)
    ? JSON.parse(fs.readFileSync(catalogJsonPath, 'utf-8'))
    : {
        publicLive: false,
        apiProxyBase: '/api/fourthwall',
        checkoutDomain: 'raggiesoft-shop.fourthwall.com',
        collections: [],
        products: []
      };

  const blueprintSamples = buildBlueprintSamples();

  // 3. Clean & scaffold `dist/`
  fs.rmSync(distRoot, { recursive: true, force: true });
  fs.mkdirSync(path.join(distRoot, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(distRoot, 'support'), { recursive: true });
  fs.mkdirSync(path.join(distRoot, 'api'), { recursive: true });

  // 4. Write content-hashed CSS & JS bundles
  const rawCss = fs.readFileSync(path.join(srcRoot, 'styles.css'), 'utf-8');
  const rawJs = fs.readFileSync(path.join(srcRoot, 'storefront-app.js'), 'utf-8');
  const cssFile = `styles.${shortHash(rawCss)}.css`;
  const jsFile = `storefront-app.${shortHash(rawJs)}.js`;
  fs.writeFileSync(path.join(distRoot, 'assets', cssFile), rawCss, 'utf-8');
  fs.writeFileSync(path.join(distRoot, 'assets', jsFile), rawJs, 'utf-8');

  const cssHref = `/assets/${cssFile}`;
  const jsHref = `/assets/${jsFile}`;

  const clientConfigJson = JSON.stringify({
    publicLive: Boolean(snapshot.publicLive),
    apiProxyBase: snapshot.apiProxyBase || '/api/fourthwall',
    checkoutDomain: snapshot.checkoutDomain || 'raggiesoft-shop.fourthwall.com',
    initialCollections: snapshot.collections || [],
    initialProducts: snapshot.products || [],
    blueprintSamples
  }).replace(/<\//g, '<\\/');

  // 5. Render `/` (Storefront Home / Coming Soon + ?preview=1 Live Storefront)
  const sitemapRoutes = ['/', '/support'];

  fs.writeFileSync(
    path.join(distRoot, 'index.html'),
    renderDocumentShell({
      title: snapshot.publicLive
        ? 'RaggieSoft Storefront | Official Merch & Studio Masters'
        : 'Official Storefront (Coming Soon) | RaggieSoft',
      description:
        'Official RaggieSoft & Engine Room Records storefront for lossless WAV studio master archives and apparel, fulfilled by Fourthwall.',
      canonicalPath: '/',
      ogImage: OG_HOME_IMAGE,
      currentNav: 'home',
      bodyHtml: renderHomeBody(),
      cssHref,
      jsHref,
      clientConfigJson
    }),
    'utf-8'
  );

  // 6. Render `/support`
  fs.writeFileSync(
    path.join(distRoot, 'support/index.html'),
    renderDocumentShell({
      title: 'Order Support & Returns FAQ | RaggieSoft Storefront',
      description:
        'Order tracking, digital download help, and returns FAQ for RaggieSoft Storefront purchases fulfilled by Fourthwall Inc.',
      canonicalPath: '/support',
      ogImage: OG_SUPPORT_IMAGE,
      currentNav: 'support',
      bodyHtml: renderSupportBody(snapshot.checkoutDomain || 'raggiesoft-shop.fourthwall.com'),
      cssHref,
      jsHref,
      clientConfigJson
    }),
    'utf-8'
  );

  // 7. Pre-render `/products/<slug>/index.html` for any active synced products
  for (const prod of snapshot.products || []) {
    if (!prod.slug) continue;
    const pDir = path.join(distRoot, 'products', prod.slug);
    fs.mkdirSync(pDir, { recursive: true });
    const routePath = `/products/${prod.slug}`;
    if (snapshot.publicLive) sitemapRoutes.push(routePath);
    fs.writeFileSync(
      path.join(pDir, 'index.html'),
      renderDocumentShell({
        title: `${prod.name} | RaggieSoft Store`,
        description: `Official Engine Room Records & RaggieSoft release: ${prod.name}, fulfilled securely via Fourthwall.`,
        canonicalPath: routePath,
        ogImage: prod.primaryImage || OG_HOME_IMAGE,
        robots: snapshot.publicLive ? 'index, follow' : 'noindex, nofollow',
        currentNav: 'home',
        bodyHtml: renderProductPageBody(prod),
        cssHref,
        jsHref,
        clientConfigJson
      }),
      'utf-8'
    );
  }

  // 8. Render `/404.html` (`noindex, follow`)
  fs.writeFileSync(
    path.join(distRoot, '404.html'),
    renderDocumentShell({
      title: 'Page Not Found | RaggieSoft Storefront',
      description: 'The requested RaggieSoft Storefront page could not be found.',
      canonicalPath: '/404',
      robots: 'noindex, follow',
      currentNav: '',
      bodyHtml: render404Body(),
      cssHref,
      jsHref,
      clientConfigJson
    }),
    'utf-8'
  );

  // 9. Emit `/api/catalog.json`, `sitemap.xml`, `robots.txt`, and IndexNow key
  fs.writeFileSync(
    path.join(distRoot, 'api/catalog.json'),
    JSON.stringify(
      {
        publicLive: Boolean(snapshot.publicLive),
        syncedAt: snapshot.syncedAt,
        productCount: (snapshot.products || []).length,
        collectionCount: (snapshot.collections || []).length,
        collections: snapshot.collections || [],
        products: snapshot.products || []
      },
      null,
      2
    ),
    'utf-8'
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapRoutes.map(
      (r) =>
        `  <url><loc>${SITE_ORIGIN}${r === '/' ? '/' : r}</loc><lastmod>${todayIso}</lastmod></url>`
    ),
    '</urlset>'
  ].join('\n');
  fs.writeFileSync(path.join(distRoot, 'sitemap.xml'), `${sitemapXml}\n`, 'utf-8');

  fs.writeFileSync(
    path.join(distRoot, 'robots.txt'),
    `User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
    'utf-8'
  );
  fs.writeFileSync(path.join(distRoot, `${INDEXNOW_KEY}.txt`), `${INDEXNOW_KEY}\n`, 'utf-8');

  console.log(
    `✅ [store.raggiesoft.com] Built ${sitemapRoutes.length} canonical route(s) (${(snapshot.products || []).length} active Fourthwall product(s), ${blueprintSamples.length} blueprint sample(s)) into dist/ in ${Date.now() - t0}ms.`
  );
}

function startLocalServer(port = 4188) {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8'
  };
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    let rel = decodeURIComponent(u.pathname);
    let candidate = path.join(distRoot, rel);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      candidate = path.join(candidate, 'index.html');
    } else if (!fs.existsSync(candidate) && fs.existsSync(`${candidate}.html`)) {
      candidate = `${candidate}.html`;
    } else if (!fs.existsSync(candidate) && fs.existsSync(path.join(candidate, 'index.html'))) {
      candidate = path.join(candidate, 'index.html');
    }
    if (!fs.existsSync(candidate)) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fs.readFileSync(path.join(distRoot, '404.html')));
      return;
    }
    const ext = path.extname(candidate).toLowerCase();
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
    res.end(fs.readFileSync(candidate));
  });
  srv.listen(port, '127.0.0.1', () => {
    console.log(`🛍️  Local preview live at http://127.0.0.1:${port}/?preview=1`);
  });
}

buildSite();
if (process.argv.includes('--serve')) {
  startLocalServer();
}
