#!/usr/bin/env node
/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/build.mjs
 * Property: https://store.raggiesoft.com (9-Language, 17-Boutique Storefront)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The complete zero-dependency Node.js ES Module Static Site Generator (SSG)
 *   for `https://store.raggiesoft.com`. Using only Node.js built-in modules
 *   (`node:child_process`, `node:crypto`, `node:fs`, `node:http`, `node:path`,
 *   `node:url`), it compiles pure static HTML, CSS, JS, JSON, and XML into
 *   `dist/` with zero third-party `npm` supply-chain surface.
 *
 * KEY ARCHITECTURAL CAPABILITIES:
 *   1. 9-Language RaggieSoft Network Synchronization:
 *      Pre-renders root English (`en-us`) plus localized `/<locale>/` routes
 *      for all 9 RaggieSoft Network languages (`en-us`, `x-valdauran`, `fr-ca`,
 *      `en-gb`, `en-ca`, `de`, `fr`, `cs`, `la`), wired directly into the top
 *      RaggieSoft Network Bar flag selector (`rs_valdaura_locale` cookie +
 *      live `rs:locale-change` DOM events).
 *   2. 17 Branded Artist & Universe Boutiques:
 *      Pre-renders direct sub-store entry routes (`/boutique/<slug>/`) for all
 *      9 Engine Room Records music acts, 5 literary/Crossroads worlds, and 3
 *      games/ecosystem boutiques—each with its own emblem, accent theme, and
 *      hero artwork.
 *   3. Shared Content-Hashed Catalog Payload (`storefront-data.<hash>.js`):
 *      Packs the 9-locale dictionary, 17-boutique taxonomy, and ~151-item
 *      Preview Showcase Catalog into a single browser-cached asset instead of
 *      repeating it inside every HTML file, keeping each HTML page ~14 KB!
 * ============================================================================
 */

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SUPPORTED_LOCALE_CODES, STORE_LOCALES } from '../src/data/i18n-locales.mjs';
import { BOUTIQUES, buildPreviewShowcaseCatalog } from '../src/data/boutiques-catalog.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const srcRoot = path.join(projectRoot, 'src');
const distRoot = path.join(projectRoot, 'dist');
const catalogJsonPath = path.join(srcRoot, 'data/fourthwall-catalog.json');
const assetsRepoRoot = path.resolve(projectRoot, '../../../raggiesoft-assets');
const vaultsRepoRoot = path.resolve(projectRoot, '../../../raggiesoft-vaults');
const errAssetsRoot = path.join(assetsRepoRoot, 'engine-room-records');
const errVaultsRoot = path.join(vaultsRepoRoot, 'engine-room-records');
const errCatalogPath = path.join(errAssetsRoot, 'catalog.json');
const ogScriptPath = path.join(__dirname, 'generate-og-cards.py');
const mockupsScriptPath = path.join(__dirname, 'generate-preview-mockups.py');

const SITE_ORIGIN = 'https://store.raggiesoft.com';
const CDN_ORIGIN = 'https://assets.raggiesoft.com';
const INDEXNOW_KEY = '726167676965736f6674696e6465786e';
const NETWORK_ASSET_VERSION = '20261213d';
const GA_MEASUREMENT_ID = 'G-P9RG9JVYB6';

const OG_HOME_REL = 'raggiesoft-store/images/og/og-store-home.jpg';
const OG_SUPPORT_REL = 'raggiesoft-store/images/og/og-store-support.jpg';
const STORE_HOME_ICON_REL = 'raggiesoft-store/images/store-home-icon.png';
const STORE_LOGO_512_REL = 'raggiesoft-store/images/store-home-logo-512.png';

const OG_LOCALE_MAP = {
  'en-us': 'en_US',
  'en-gb': 'en_GB',
  'en-ca': 'en_CA',
  'fr-ca': 'fr_CA',
  fr: 'fr_FR',
  de: 'de_DE',
  cs: 'cs_CZ',
  la: 'la_VA',
  'x-valdauran': 'en_US'
};

// Automatic zero-sparkle, consumer-friendly language, & zero-secret guardrails
const BANNED_SPARKLE_REGEX =
  /(?:\bph-(?:sparkles?|magic-wand)\b|\bfa-(?:[a-z0-9-]+-)?sparkles?\b|\bfa-stars\b|\bbi-stars\b|\blucide-sparkles?\b|\u2728)/u;
const BANNED_CONSUMER_JARGON_REGEX =
  /\b(?:AMD64|ARM64|x86_64|Inno\s+Setup|WebVTT|HUMAN_VERIFIED|Named\s+Pipes|Zero-Database|Flat-File|WCAG|Section\s+508|localStorage|prefers-color-scheme|Choose\s+Your\s+Own\s+Adventure|CYOA|\.7z)\b/i;
const LEAKED_TOKEN_REGEX = /ptkn_[0-9a-f-]{16,}/i;

/**
 * Escapes HTML special characters (`&`, `<`, `>`, `"`, `'`) so dynamic text
 * can never break HTML attributes or introduce XSS vectors.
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
 * asset filenames (`styles.<hash>.css`, `storefront-data.<hash>.js`,
 * `storefront-app.<hash>.js`).
 */
function shortHash(content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 8);
}

/**
 * Resolves a CDN URL in `raggiesoft-assets/<relPath>` with an 8-character SHA-256
 * `?v=<hash>` content cache-buster so social platforms (iMessage, Discord, Slack,
 * X, Facebook) immediately refresh updated OpenGraph cards and logos!
 */
function cdnAssetUrlWithHash(relPath) {
  const cleanRel = String(relPath || '').replace(/^\/+/, '');
  const diskPath = path.join(assetsRepoRoot, cleanRel);
  if (fs.existsSync(diskPath)) {
    const buf = fs.readFileSync(diskPath);
    return `${CDN_ORIGIN}/${cleanRel}?v=${shortHash(buf)}`;
  }
  return `${CDN_ORIGIN}/${cleanRel}?v=${NETWORK_ASSET_VERSION}`;
}

/**
 * Strict Album Completeness Gate (`filterCompleteAlbumsOnly`):
 *   An album MUST NEVER be listed on `store.raggiesoft.com` or pushed to
 *   Fourthwall if ANY entry in its `tracks.json` lacks rendered audio files!
 *   - Reads `artists/<artistSlug>/<albumSlug>/tracks.json` directly on disk.
 *   - Verifies `tracks.length > 0` and every track entry has its `.mp3` files
 *     in `hq-mp3/` and `web-mp3/` (plus `vault/wav/<fileName>.wav` when the
 *     local `raggiesoft-vaults` repository is mounted).
 */
function filterCompleteAlbumsOnly(errAlbums) {
  const hasLocalVaults = fs.existsSync(path.join(errVaultsRoot, 'artists'));
  const hasLocalArtistDirs = fs.existsSync(path.join(errAssetsRoot, 'artists'));

  return errAlbums.filter((album) => {
    const artistSlug = String(album.artistSlug || '').trim();
    const albumSlug = String(album.slug || '').trim();
    if (!artistSlug || !albumSlug) return false;

    const catTracks = Array.isArray(album.tracks) ? album.tracks : [];
    if (catTracks.length === 0 || !catTracks.every((t) => Boolean(t.isPlayable))) {
      return false;
    }

    if (!hasLocalArtistDirs) {
      return true;
    }

    const albumAssetsDir = path.join(errAssetsRoot, 'artists', artistSlug, albumSlug);
    const tracksJsonPath = path.join(albumAssetsDir, 'tracks.json');
    if (!fs.existsSync(tracksJsonPath)) return false;

    let tjTracks = [];
    try {
      const parsed = JSON.parse(fs.readFileSync(tracksJsonPath, 'utf-8'));
      tjTracks = Array.isArray(parsed) ? parsed : Array.isArray(parsed.tracks) ? parsed.tracks : [];
    } catch {
      return false;
    }
    if (tjTracks.length === 0) return false;

    const vaultWavDir = path.join(errVaultsRoot, 'artists', artistSlug, albumSlug, 'vault', 'wav');
    for (const tr of tjTracks) {
      const fn = String(tr.fileName || tr.file || tr.slug || '').trim();
      if (!fn) return false;
      const hqMp3Path = path.join(albumAssetsDir, 'hq-mp3', `${fn}.mp3`);
      const webMp3Path = path.join(albumAssetsDir, 'web-mp3', `${fn}.mp3`);
      if (!fs.existsSync(hqMp3Path) || !fs.existsSync(webMp3Path)) {
        return false;
      }
      if (hasLocalVaults && !fs.existsSync(path.join(vaultWavDir, `${fn}.wav`))) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Builds `<link rel="alternate" hreflang="..." href="...">` tags for localized
 * storefront routes (`/` and `/support`) so international search engines index
 * all 8 standard language editions alongside `x-default`.
 */
function renderHreflangLinks(baseRouteSuffix = '') {
  const cleanSuffix = baseRouteSuffix === '/' ? '' : baseRouteSuffix;
  const tags = [];
  for (const code of SUPPORTED_LOCALE_CODES) {
    if (code === 'x-valdauran') continue; // Private-use conlang tag omitted from standard search hreflang
    const spec = STORE_LOCALES[code];
    const hrefPath = code === 'en-us' ? cleanSuffix || '/' : `/${code}${cleanSuffix}`;
    tags.push(
      `  <link rel="alternate" hreflang="${escapeHtml(spec.htmlLang || code)}" href="${SITE_ORIGIN}${hrefPath}" />`
    );
  }
  tags.push(
    `  <link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}${cleanSuffix || '/'}" />`
  );
  return tags.join('\n');
}

/**
 * Renders the complete HTML5 document shell including:
 *   - OpenGraph & Twitter Card metadata (`<= 60` char title, `<= 155` char desc)
 *   - Social Click-ID (`fbclid`, `igshid`, `ttclid`, etc.) GA4 attribution block
 *   - Shared RaggieSoft Network Bar (`raggiesoft-network.{css,js}`)
 *   - Single-row responsive header (`<header class="site-header" data-theme="dark">`)
 *     with dynamic Boutique Emblem swap slots, `>= 44x44px` `.rs-mobile-header-toggle`,
 *     and collapsible `#header-navigation-panel`
 *   - Slide-out Fourthwall Shopping Bag drawer & Product Detail modal
 *   - Mandatory Fictitious Persons & Entities legal disclaimer
 */
function renderDocumentShell({
  localeCode = 'en-us',
  title,
  description,
  canonicalPath,
  hreflangSuffix = null,
  ogType = 'website',
  ogImage,
  ogImageAlt,
  storeHomeIconUrl,
  storeLogoUrl,
  robots = 'index, follow',
  currentNav = 'home',
  bodyHtml,
  cssHref,
  dataJsHref,
  appJsHref,
  pageConfig = {}
}) {
  const loc = STORE_LOCALES[localeCode] || STORE_LOCALES['en-us'];
  const safeTitle = clampMeta(title, 60);
  const safeDesc = clampMeta(description, 155);
  const safeOgAlt = clampMeta(
    ogImageAlt || `${safeTitle} — Official RaggieSoft & Engine Room Records Storefront`,
    140
  );
  const ogLocale = OG_LOCALE_MAP[localeCode] || 'en_US';
  const resolvedOgImage = ogImage || cdnAssetUrlWithHash(OG_HOME_REL);
  const resolvedIconUrl = storeHomeIconUrl || cdnAssetUrlWithHash(STORE_HOME_ICON_REL);
  const resolvedLogoUrl = storeLogoUrl || cdnAssetUrlWithHash(STORE_LOGO_512_REL);
  const ogMimeType = /\.png(?:\?|$)/i.test(resolvedOgImage) ? 'image/png' : 'image/jpeg';
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath === '/' ? '' : canonicalPath}`;
  const homeHref = localeCode === 'en-us' ? '/' : `/${localeCode}`;
  const supportHref = localeCode === 'en-us' ? '/support' : `/${localeCode}/support`;
  const hreflangBlock = hreflangSuffix !== null ? `\n${renderHreflangLinks(hreflangSuffix)}` : '';

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: loc.brandTitle || 'RaggieSoft Official Storefront',
    url: canonicalUrl,
    logo: resolvedLogoUrl,
    image: resolvedOgImage,
    inLanguage: loc.htmlLang || localeCode,
    description: safeDesc,
    brand: {
      '@type': 'Brand',
      name: 'RaggieSoft & Engine Room Records',
      logo: resolvedLogoUrl
    }
  });

  const pageConfigJson = JSON.stringify({
    defaultLocale: localeCode,
    ...pageConfig
  }).replace(/<\//g, '<\\/');

  const htmlAttrs = [
    `lang="${escapeHtml(loc.htmlLang || localeCode)}"`,
    loc.suppressTranslate ? 'translate="no"' : '',
    `data-site-locale="${escapeHtml(localeCode)}"`,
    localeCode === 'en-us' ? 'data-is-root-default="true"' : ''
  ]
    .filter(Boolean)
    .join(' ');

  const html = `<!DOCTYPE html>
<html ${htmlAttrs}>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)}</title>
  <meta name="description" content="${escapeHtml(safeDesc)}" />
  <meta name="robots" content="${escapeHtml(robots)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />${hreflangBlock}

  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:site_name" content="RaggieSoft Storefront" />
  <meta property="og:locale" content="${escapeHtml(ogLocale)}" />
  <meta property="og:title" content="${escapeHtml(safeTitle)}" />
  <meta property="og:description" content="${escapeHtml(safeDesc)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:logo" content="${escapeHtml(resolvedLogoUrl)}" />
  <meta property="og:image" content="${escapeHtml(resolvedOgImage)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(resolvedOgImage)}" />
  <meta property="og:image:type" content="${escapeHtml(ogMimeType)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeHtml(safeOgAlt)}" />

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(safeTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(safeDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(resolvedOgImage)}" />
  <meta name="twitter:image:alt" content="${escapeHtml(safeOgAlt)}" />

  <link rel="icon" type="image/png" href="${escapeHtml(resolvedLogoUrl)}" />
  <link rel="apple-touch-icon" href="${escapeHtml(resolvedLogoUrl)}" />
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
      <div class="brand-group">
        <a href="${escapeHtml(homeHref)}" class="brand-link" data-reset-all>
          <img id="site-brand-badge" class="brand-home-icon-img" src="${escapeHtml(resolvedIconUrl)}" alt="" width="34" height="34" aria-hidden="true" />
          <img id="site-brand-logo-img" class="brand-logo-img" src="" alt="" width="96" height="36" hidden />
          <span class="brand-text-stack">
            <span id="site-brand-title" class="brand-title-main">${escapeHtml(loc.brandTitle)}</span>
            <span id="site-brand-sub" class="brand-sub-pill" hidden>${escapeHtml(loc.officialStoreSuffix)}</span>
          </span>
        </a>
        <button type="button" id="header-back-all-stores" class="back-all-stores-btn" data-reset-all hidden>${escapeHtml(loc.backToAllStores)}</button>
      </div>

      <div class="header-actions-mobile">
        <button type="button" class="bag-trigger-btn" data-open-bag ${pageConfig.publicLive ? '' : 'hidden'} aria-label="Open Shopping Bag">
          <span data-i18n="bagLabel">${escapeHtml(loc.bagLabel)}</span>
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
          <li><a href="${escapeHtml(homeHref)}" class="nav-link" data-reset-all data-i18n="navStorefront" ${currentNav === 'home' ? 'aria-current="page"' : ''}>${escapeHtml(loc.navStorefront)}</a></li>
          <li><a href="${escapeHtml(supportHref)}" class="nav-link" data-i18n="navSupport" ${currentNav === 'support' ? 'aria-current="page"' : ''}>${escapeHtml(loc.navSupport)}</a></li>
          <li><a href="https://music.raggiesoft.com" class="nav-link" data-i18n="navListeningRoom">${escapeHtml(loc.navListeningRoom)}</a></li>
        </ul>
      </div>
    </div>
  </header>

  <div id="store-retail-subbar" class="retail-subbar" ${pageConfig.publicLive ? '' : 'hidden'} role="search" aria-label="Storefront Search and Departments"></div>

  <div id="store-preview-ribbon" class="preview-ribbon" hidden role="region" aria-label="Storefront Preview Mode">
    <div class="preview-ribbon-inner">
      <div>
        <strong data-i18n="previewRibbonLabel">${escapeHtml(loc.previewRibbonLabel)}</strong>
        <span id="preview-mode-desc" style="margin-left:0.3rem;">${escapeHtml(loc.previewRibbonShowcase)}</span>
      </div>
      <div class="preview-ribbon-actions">
        <button type="button" id="preview-toggle-source-btn" class="preview-mini-btn" data-action="toggle-catalog-source">${escapeHtml(loc.btnShowLiveFw)}</button>
        <button type="button" class="preview-mini-btn" data-action="refresh-fw-api">&#8635; Fourthwall API</button>
        <button type="button" class="preview-mini-btn" data-exit-preview data-i18n="btnExitPreview">${escapeHtml(loc.btnExitPreview)}</button>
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
        <h2 style="margin:0;font-size:1.15rem;" data-i18n="bagTitle">${escapeHtml(loc.bagTitle)}</h2>
        <button type="button" class="btn" style="min-height:36px;padding:0.35rem 0.75rem;" data-close-bag aria-label="Close Shopping Bag">&times; <span data-i18n="btnClose">${escapeHtml(loc.btnClose)}</span></button>
      </div>
      <div id="cart-items-mount" class="cart-items"></div>
      <div id="cart-footer-mount" class="cart-footer"></div>
    </aside>
  </div>

  <footer class="site-footer">
    <div class="footer-inner">
      <div data-i18n="footerBrandNotice">${escapeHtml(loc.footerBrandNotice)}</div>
      <div data-i18n="footerMorNotice">${escapeHtml(loc.footerMorNotice)}</div>
      <div data-i18n="footerFictionNotice">${escapeHtml(loc.footerFictionNotice)}</div>
      <div>
        <a href="${escapeHtml(homeHref)}" data-i18n="navStorefront">${escapeHtml(loc.navStorefront)}</a> &bull;
        <a href="${escapeHtml(supportHref)}" data-i18n="navSupport">${escapeHtml(loc.navSupport)}</a> &bull;
        <a href="https://music.raggiesoft.com">The Listening Room</a> &bull;
        <a href="https://raggiesoft.com/about/privacy">Privacy Policy</a> &bull;
        <a href="https://raggiesoft.com/about/terms">Terms of Use</a>
      </div>
    </div>
  </footer>

  <script>window.__RS_STORE_PAGE__ = ${pageConfigJson};</script>
  <script src="${escapeHtml(dataJsHref)}" defer></script>
  <script src="${escapeHtml(appJsHref)}" defer></script>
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
  if (LEAKED_TOKEN_REGEX.test(html)) {
    throw new Error(`Storefront token detected in rendered HTML on ${canonicalPath}`);
  }

  return html;
}

/**
 * Renders the dual-mode Storefront Home body:
 *   1. `#store-coming-soon-view` (visible to the public while `publicLive: false`,
 *      fully tagged with `data-i18n` so clicking any Network Bar flag translates it live!)
 *   2. `#store-live-catalog-view` (unlocked via `?preview=1` or `publicLive: true`,
 *      mounting the 17-Boutique header/hero banner and filtered merchandise shelves).
 */
function renderHomeBody(loc, supportHref = '/support', isPublicLive = false) {
  return `
    <section id="store-coming-soon-view" ${isPublicLive ? 'hidden' : ''} aria-labelledby="coming-soon-heading">
      <div class="hero-card">
        <span class="eyebrow" data-i18n="comingSoonEyebrow">${escapeHtml(loc.comingSoonEyebrow)}</span>
        <h1 id="coming-soon-heading" class="hero-title" data-i18n="comingSoonTitle">${escapeHtml(loc.comingSoonTitle)}</h1>
        <p class="hero-lead" data-i18n="comingSoonLead">${escapeHtml(loc.comingSoonLead)}</p>
        <div class="btn-row">
          <a href="https://music.raggiesoft.com" class="btn btn-primary" data-i18n="ctaStreamFree">${escapeHtml(loc.ctaStreamFree)}</a>
          <a href="https://books.raggiesoft.com" class="btn" data-i18n="ctaReadBooks">${escapeHtml(loc.ctaReadBooks)}</a>
          <a href="${escapeHtml(supportHref)}" class="btn" data-i18n="ctaOrderHelp">${escapeHtml(loc.ctaOrderHelp)}</a>
        </div>
      </div>

      <div class="info-grid">
        <article class="info-card">
          <h2 data-i18n="card1Title">${escapeHtml(loc.card1Title)}</h2>
          <p data-i18n="card1Body">${escapeHtml(loc.card1Body)}</p>
        </article>
        <article class="info-card">
          <h2 data-i18n="card2Title">${escapeHtml(loc.card2Title)}</h2>
          <p data-i18n="card2Body">${escapeHtml(loc.card2Body)}</p>
        </article>
        <article class="info-card">
          <h2 data-i18n="card3Title">${escapeHtml(loc.card3Title)}</h2>
          <p data-i18n="card3Body">${escapeHtml(loc.card3Body)}</p>
        </article>
      </div>
    </section>

    <section id="store-live-catalog-view" ${isPublicLive ? '' : 'hidden'} aria-label="Official Storefront Catalog">
      <div id="dynamic-hero-mount"></div>
      <div id="dynamic-catalog-mount"></div>
    </section>
  `;
}

/**
 * Renders the Order Support, Digital Downloads & Merchant-of-Record FAQ page.
 */
function renderSupportBody(checkoutDomain, loc, homeHref = '/') {
  return `
    <section class="hero-card" aria-labelledby="support-heading">
      <span class="eyebrow" data-i18n="supportEyebrow">${escapeHtml(loc.supportEyebrow)}</span>
      <h1 id="support-heading" class="hero-title" data-i18n="supportTitle">${escapeHtml(loc.supportTitle)}</h1>
      <p class="hero-lead" data-i18n="supportLead">${escapeHtml(loc.supportLead)}</p>
      <div class="btn-row">
        <a href="https://${escapeHtml(checkoutDomain)}/contact" target="_blank" rel="noopener noreferrer" class="btn btn-primary" data-i18n="supportBtnContact">${escapeHtml(loc.supportBtnContact)}</a>
        <a href="https://${escapeHtml(checkoutDomain)}/pages/returns-faq" target="_blank" rel="noopener noreferrer" class="btn" data-i18n="supportBtnFaq">${escapeHtml(loc.supportBtnFaq)}</a>
        <a href="${escapeHtml(homeHref)}" class="btn" data-i18n="supportBtnBack">${escapeHtml(loc.supportBtnBack)}</a>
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
  const priceLabel =
    product.maxPrice && product.maxPrice > product.minPrice
      ? `$${Number(product.minPrice || 0).toFixed(2)} – $${Number(product.maxPrice || 0).toFixed(2)} ${product.currency || 'USD'}`
      : `$${Number(product.minPrice || 0).toFixed(2)} ${product.currency || 'USD'}`;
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
              ? `<button type="button" class="btn btn-primary" style="width:100%;" data-quick-add-id="${escapeHtml(product.id)}">Add to Shopping Bag</button>`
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

/**
 * Resolves a guaranteed `1200x630` JPEG OpenGraph card URL on `assets.raggiesoft.com`
 * with an 8-character SHA-256 `?v=<hash>` cache-buster for any product page
 * (preferring the album's dedicated `1200x630` `social-preview.jpg` when present,
 * otherwise falling back to that product's branded `1200x630` Boutique OG card!).
 */
function resolveProductOgCardUrl(prod, fallbackHomeOgUrl) {
  if (prod.albumSlug && prod.boutique) {
    const albumOgRel = `engine-room-records/artists/${prod.boutique}/${prod.albumSlug}/social-preview.jpg`;
    if (fs.existsSync(path.join(assetsRepoRoot, albumOgRel))) {
      return cdnAssetUrlWithHash(albumOgRel);
    }
  }
  if (prod.boutique) {
    const boutOgRel = `raggiesoft-store/images/og/og-boutique-${prod.boutique}.jpg`;
    if (fs.existsSync(path.join(assetsRepoRoot, boutOgRel))) {
      return cdnAssetUrlWithHash(boutOgRel);
    }
  }
  return fallbackHomeOgUrl;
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

  // 1. Ensure deterministic OpenGraph cards & Boutique/POD mockups exist in `raggiesoft-assets`
  const ogSampleDiskPath = path.join(
    assetsRepoRoot,
    'raggiesoft-store/images/og/og-boutique-raggiesoft.jpg'
  );
  if (
    fs.existsSync(ogScriptPath) &&
    (!fs.existsSync(ogSampleDiskPath) || process.argv.includes('--regen-assets'))
  ) {
    spawnSync('python3', [ogScriptPath], { stdio: 'inherit' });
  }
  const sampleLogoDiskPath = path.join(
    assetsRepoRoot,
    'raggiesoft-store/images/boutique-logos/raggiesoft.png'
  );
  if (
    fs.existsSync(mockupsScriptPath) &&
    (!fs.existsSync(sampleLogoDiskPath) || process.argv.includes('--regen-assets'))
  ) {
    spawnSync('python3', [mockupsScriptPath], { stdio: 'inherit' });
  }

  // 2. Load Fourthwall catalog snapshot + Engine Room Records master discography
  const snapshot = fs.existsSync(catalogJsonPath)
    ? JSON.parse(fs.readFileSync(catalogJsonPath, 'utf-8'))
    : {
        publicLive: false,
        apiProxyBase: '/api/fourthwall',
        checkoutDomain: 'raggiesoft-shop.fourthwall.com',
        collections: [],
        products: []
      };

  let errAlbums = [];
  if (fs.existsSync(errCatalogPath)) {
    try {
      errAlbums = JSON.parse(fs.readFileSync(errCatalogPath, 'utf-8'));
    } catch {
      errAlbums = [];
    }
  }
  const completeErrAlbums = filterCompleteAlbumsOnly(errAlbums);
  console.log(
    `🎵 [Album Completeness Gate] ${completeErrAlbums.length} complete album(s) eligible for Fourthwall (${errAlbums.length - completeErrAlbums.length} incomplete album(s) excluded).`
  );
  const showcaseCatalog = buildPreviewShowcaseCatalog(completeErrAlbums);

  // Hard Build-Time Gate: Verify zero duplicate album cards exist in `snapshot.products`!
  const seenAlbumSlugs = new Set();
  for (const prod of snapshot.products || []) {
    if (prod.productType === 'albums' && prod.albumSlug) {
      if (seenAlbumSlugs.has(prod.albumSlug)) {
        throw new Error(`Duplicate album card detected in fourthwall-catalog.json: ${prod.albumSlug}`);
      }
      seenAlbumSlugs.add(prod.albumSlug);
    }
  }

  // Guardrail check on dynamic catalog descriptions before emitting bundle
  const serializedCatalogCheck = JSON.stringify({
    STORE_LOCALES,
    BOUTIQUES,
    showcaseCatalog,
    liveProducts: snapshot.products || []
  });
  if (BANNED_SPARKLE_REGEX.test(serializedCatalogCheck)) {
    throw new Error('Banned sparkle glyph detected inside i18n-locales or boutiques-catalog!');
  }
  if (BANNED_CONSUMER_JARGON_REGEX.test(serializedCatalogCheck)) {
    throw new Error('Banned technical jargon detected inside i18n-locales or boutiques-catalog!');
  }
  if (LEAKED_TOKEN_REGEX.test(serializedCatalogCheck)) {
    throw new Error('Storefront token detected inside catalog data!');
  }

  // 3. Clean & scaffold `dist/`
  fs.rmSync(distRoot, { recursive: true, force: true });
  fs.mkdirSync(path.join(distRoot, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(distRoot, 'support'), { recursive: true });
  fs.mkdirSync(path.join(distRoot, 'api'), { recursive: true });

  // 4. Write content-hashed CSS, Shared Data Bundle, & App Controller JS
  const rawCss = fs.readFileSync(path.join(srcRoot, 'styles.css'), 'utf-8');
  const rawAppJs = fs.readFileSync(path.join(srcRoot, 'storefront-app.js'), 'utf-8');

  const sharedConfigPayload = JSON.stringify({
    publicLive: Boolean(snapshot.publicLive),
    defaultLocale: 'en-us',
    initialBoutique: 'all',
    initialDepartment: 'all',
    initialType: 'all',
    apiProxyBase: snapshot.apiProxyBase || '/api/fourthwall',
    checkoutDomain: snapshot.checkoutDomain || 'raggiesoft-shop.fourthwall.com',
    locales: STORE_LOCALES,
    boutiques: BOUTIQUES,
    initialProducts: snapshot.products || [],
    showcaseCatalog
  }).replace(/<\//g, '<\\/');

  const rawDataJs = `/* Generated by subdomains/store/scripts/build.mjs — Shared 9-Locale + 17-Boutique Catalog Data */\nwindow.__RS_STORE_CONFIG__ = Object.assign(${sharedConfigPayload}, window.__RS_STORE_PAGE__ || {});\n`;

  const cssFile = `styles.${shortHash(rawCss)}.css`;
  const dataJsFile = `storefront-data.${shortHash(rawDataJs)}.js`;
  const appJsFile = `storefront-app.${shortHash(rawAppJs)}.js`;

  fs.writeFileSync(path.join(distRoot, 'assets', cssFile), rawCss, 'utf-8');
  fs.writeFileSync(path.join(distRoot, 'assets', dataJsFile), rawDataJs, 'utf-8');
  fs.writeFileSync(path.join(distRoot, 'assets', appJsFile), rawAppJs, 'utf-8');

  const cssHref = `/assets/${cssFile}`;
  const dataJsHref = `/assets/${dataJsFile}`;
  const appJsHref = `/assets/${appJsFile}`;
  const checkoutDomain = snapshot.checkoutDomain || 'raggiesoft-shop.fourthwall.com';
  const ogHomeUrl = cdnAssetUrlWithHash(OG_HOME_REL);
  const ogSupportUrl = cdnAssetUrlWithHash(OG_SUPPORT_REL);
  const storeHomeIconUrl = cdnAssetUrlWithHash(STORE_HOME_ICON_REL);
  const storeLogoUrl = cdnAssetUrlWithHash(STORE_LOGO_512_REL);

  // 5. Render Home & Support across all 9 RaggieSoft Network Locales
  const sitemapRoutes = [];

  for (const localeCode of SUPPORTED_LOCALE_CODES) {
    const loc = STORE_LOCALES[localeCode];
    const isRoot = localeCode === 'en-us';
    const homeRoute = isRoot ? '/' : `/${localeCode}`;
    const supportRoute = isRoot ? '/support' : `/${localeCode}/support`;
    const homeOutDir = isRoot ? distRoot : path.join(distRoot, localeCode);
    const supportOutDir = path.join(homeOutDir, 'support');

    fs.mkdirSync(homeOutDir, { recursive: true });
    fs.mkdirSync(supportOutDir, { recursive: true });

    sitemapRoutes.push(homeRoute, supportRoute);

    fs.writeFileSync(
      path.join(homeOutDir, 'index.html'),
      renderDocumentShell({
        localeCode,
        title: snapshot.publicLive
          ? `${loc.brandTitle} | ${loc.officialStoreSuffix}`
          : `${loc.comingSoonTitle} | RaggieSoft`,
        description: loc.comingSoonLead,
        canonicalPath: homeRoute,
        hreflangSuffix: '/',
        ogImage: ogHomeUrl,
        ogImageAlt: `${loc.brandTitle} — Official Merchandise & Lossless Studio Master Storefront`,
        storeHomeIconUrl,
        storeLogoUrl,
        currentNav: 'home',
        bodyHtml: renderHomeBody(loc, supportRoute, Boolean(snapshot.publicLive)),
        cssHref,
        dataJsHref,
        appJsHref,
        pageConfig: {
          publicLive: Boolean(snapshot.publicLive),
          initialBoutique: 'all',
          initialDepartment: 'all',
          initialType: 'all'
        }
      }),
      'utf-8'
    );

    fs.writeFileSync(
      path.join(supportOutDir, 'index.html'),
      renderDocumentShell({
        localeCode,
        title: `${loc.navSupport} | ${loc.brandTitle}`,
        description: loc.supportLead,
        canonicalPath: supportRoute,
        hreflangSuffix: '/support',
        ogImage: ogSupportUrl,
        ogImageAlt: `${loc.navSupport} — ${loc.brandTitle} Customer Care & Policies`,
        storeHomeIconUrl,
        storeLogoUrl,
        currentNav: 'support',
        bodyHtml: renderSupportBody(checkoutDomain, loc, homeRoute),
        cssHref,
        dataJsHref,
        appJsHref,
        pageConfig: { publicLive: Boolean(snapshot.publicLive) }
      }),
      'utf-8'
    );
  }

  // 6. Pre-render `/boutique/<slug>/index.html` for all 17 Branded Artist & Universe Boutiques
  for (const boutique of BOUTIQUES) {
    const bDir = path.join(distRoot, 'boutique', boutique.slug);
    fs.mkdirSync(bDir, { recursive: true });
    const bRoute = `/boutique/${boutique.slug}`;
    const bOgUrl = cdnAssetUrlWithHash(
      `raggiesoft-store/images/og/og-boutique-${boutique.slug}.jpg`
    );
    if (snapshot.publicLive) sitemapRoutes.push(bRoute);

    fs.writeFileSync(
      path.join(bDir, 'index.html'),
      renderDocumentShell({
        localeCode: 'en-us',
        title: `${boutique.name} • Official Store | RaggieSoft`,
        description: boutique.summary,
        canonicalPath: bRoute,
        ogImage: bOgUrl,
        ogImageAlt: `${boutique.name} • Official Storefront — ${boutique.tagline}`,
        storeHomeIconUrl,
        storeLogoUrl,
        robots: snapshot.publicLive ? 'index, follow' : 'noindex, follow',
        currentNav: 'home',
        bodyHtml: renderHomeBody(STORE_LOCALES['en-us'], '/support', Boolean(snapshot.publicLive)),
        cssHref,
        dataJsHref,
        appJsHref,
        pageConfig: {
          publicLive: Boolean(snapshot.publicLive),
          initialBoutique: boutique.slug,
          initialDepartment: boutique.department,
          initialType: 'all'
        }
      }),
      'utf-8'
    );
  }

  // 7. Pre-render `/products/<slug>/index.html` for any active synced Fourthwall products
  for (const prod of snapshot.products || []) {
    if (!prod.slug) continue;
    const pDir = path.join(distRoot, 'products', prod.slug);
    fs.mkdirSync(pDir, { recursive: true });
    const routePath = `/products/${prod.slug}`;
    if (snapshot.publicLive) sitemapRoutes.push(routePath);
    fs.writeFileSync(
      path.join(pDir, 'index.html'),
      renderDocumentShell({
        localeCode: 'en-us',
        title: `${prod.name} | RaggieSoft Store`,
        description: `Official Engine Room Records & RaggieSoft release: ${prod.name}, fulfilled securely via Fourthwall.`,
        canonicalPath: routePath,
        ogType: 'product',
        ogImage: resolveProductOgCardUrl(prod, ogHomeUrl),
        ogImageAlt: `${prod.name} — Official RaggieSoft Storefront Release`,
        storeHomeIconUrl,
        storeLogoUrl,
        robots: snapshot.publicLive ? 'index, follow' : 'noindex, nofollow',
        currentNav: 'home',
        bodyHtml: renderProductPageBody(prod),
        cssHref,
        dataJsHref,
        appJsHref,
        pageConfig: { publicLive: Boolean(snapshot.publicLive) }
      }),
      'utf-8'
    );
  }

  // 8. Render `/404.html` (`noindex, follow`)
  fs.writeFileSync(
    path.join(distRoot, '404.html'),
    renderDocumentShell({
      localeCode: 'en-us',
      title: 'Page Not Found | RaggieSoft Storefront',
      description: 'The requested RaggieSoft Storefront page could not be found.',
      canonicalPath: '/404',
      ogImage: ogHomeUrl,
      ogImageAlt: 'RaggieSoft Official Storefront',
      storeHomeIconUrl,
      storeLogoUrl,
      robots: 'noindex, follow',
      currentNav: '',
      bodyHtml: render404Body(),
      cssHref,
      dataJsHref,
      appJsHref,
      pageConfig: {}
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
        supportedLocales: SUPPORTED_LOCALE_CODES,
        boutiqueCount: BOUTIQUES.length,
        showcaseItemCount: showcaseCatalog.length,
        liveProductCount: (snapshot.products || []).length,
        boutiques: BOUTIQUES,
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

  // 10. Automated Build-Time OpenGraph, Twitter Card & SEO Audit across ALL HTML pages
  const auditedHtmlCount = validateAllRenderedPages(distRoot);

  console.log(
    `✅ [store.raggiesoft.com] Built & OG-verified ${auditedHtmlCount} HTML pages (${SUPPORTED_LOCALE_CODES.length} locales, ${BOUTIQUES.length} branded boutiques, ${showcaseCatalog.length} complete showcase items) in ${Date.now() - t0}ms.`
  );
}

/**
 * Audits every generated `.html` file in `dist/` to guarantee 100% presence and
 * validity of all 18 OpenGraph & Twitter Card tags, canonical parity, length
 * limits (`<= 60` char title, `<= 155` char description), `?v=<hash>` cache-busters,
 * and Schema.org JSON-LD. Throws immediately (`exit 1`) on any violation!
 */
function validateAllRenderedPages(rootDir) {
  const htmlFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.html')) htmlFiles.push(full);
    }
  }
  walk(rootDir);

  const requiredOgProps = [
    'og:type',
    'og:site_name',
    'og:locale',
    'og:title',
    'og:description',
    'og:url',
    'og:logo',
    'og:image',
    'og:image:secure_url',
    'og:image:type',
    'og:image:width',
    'og:image:height',
    'og:image:alt'
  ];
  const requiredTwitterNames = [
    'twitter:card',
    'twitter:title',
    'twitter:description',
    'twitter:image',
    'twitter:image:alt'
  ];

  const decodeBasic = (s) =>
    String(s || '')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');

  const errors = [];

  for (const file of htmlFiles) {
    const rel = path.relative(rootDir, file);
    const html = fs.readFileSync(file, 'utf-8');
    const titleM = html.match(/<title>([^<]+)<\/title>/i);
    const canonM = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);
    if (!titleM) errors.push(`[${rel}] Missing <title>`);
    else if (decodeBasic(titleM[1]).length > 60) {
      errors.push(`[${rel}] <title> exceeds 60 chars (${decodeBasic(titleM[1]).length})`);
    }
    if (!canonM) errors.push(`[${rel}] Missing <link rel="canonical">`);

    const props = {};
    const names = {};
    for (const m of html.matchAll(/<meta\s+(?:property|name)="([^"]+)"\s+content="([^"]*)"/gi)) {
      const tag = m[0];
      const key = m[1].toLowerCase();
      const val = decodeBasic(m[2]);
      if (/property=/i.test(tag)) props[key] = val;
      else names[key] = val;
    }

    for (const p of requiredOgProps) {
      if (!props[p]) errors.push(`[${rel}] Missing or empty <meta property="${p}">`);
    }
    for (const n of requiredTwitterNames) {
      if (!names[n]) errors.push(`[${rel}] Missing or empty <meta name="${n}">`);
    }

    if (canonM && props['og:url'] && decodeBasic(canonM[1]) !== props['og:url']) {
      errors.push(`[${rel}] canonical (${canonM[1]}) !== og:url (${props['og:url']})`);
    }
    if (props['og:description'] && props['og:description'].length > 155) {
      errors.push(`[${rel}] og:description exceeds 155 chars`);
    }
    if (props['og:image'] !== props['og:image:secure_url'] || props['og:image'] !== names['twitter:image']) {
      errors.push(`[${rel}] og:image / og:image:secure_url / twitter:image mismatch`);
    }
    if (props['og:image'] && !/^https:\/\/assets\.raggiesoft\.com\/.+\?v=[0-9a-f]{8}$/i.test(props['og:image'])) {
      errors.push(`[${rel}] og:image missing ?v=<8-hex> cache-buster: ${props['og:image']}`);
    }

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    if (!ldMatch) {
      errors.push(`[${rel}] Missing Schema.org JSON-LD`);
    } else {
      try {
        JSON.parse(ldMatch[1]);
      } catch (err) {
        errors.push(`[${rel}] Invalid JSON-LD: ${err.message}`);
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`OpenGraph / SEO Validation Failed:\n  - ${errors.join('\n  - ')}`);
  }
  return htmlFiles.length;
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
    const rel = decodeURIComponent(u.pathname);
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
