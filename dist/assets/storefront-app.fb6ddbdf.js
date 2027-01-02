/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/src/storefront-app.js
 * Property: https://store.raggiesoft.com (9-Locale Retail Storefront & 17 Boutiques)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The zero-dependency Vanilla ES2022 browser controller for `store.raggiesoft.com`,
 *   modeled on modern retail e-commerce homepages (Amazon, Target, Walmart):
 *     1. Storewide Omnibox Search & Quick Department Sub-Bar:
 *        Instant keyword search across all 40+ albums, 17 brands, apparel,
 *        desk mats, iPhone cases, and stickers, plus 1-click department jumps.
 *     2. Merchandised Retail Home Page (`viewMode === 'home'`):
 *        - 4-Slide Widescreen Hero Spotlight Carousel with floating product cards
 *        - 4-Up Amazon-Style Bento Merchandising Quad Cards (2x2 photo grids)
 *        - 7 Target/Walmart Circular Photo "Shop by Category" Medallions
 *        - 5 Curated Horizontal Scrollable Product & Brand Swimlanes (`‹` / `›`)
 *        - 4-Column Merchant-of-Record & Quality Trust Strip
 *     3. 17 Custom-Branded Artist & Universe Boutiques:
 *        Entering any band, book saga, or game store swaps the sticky site
 *        header to that property's official transparent emblem, nameplate,
 *        accent theme color, and widescreen hero banner.
 *     4. 9-Language Live Network Flag Sync (`rs:locale-change`):
 *        Clicking any flag in the top RaggieSoft Network Bar translates the
 *        entire retail homepage, search bar, shelves, boutiques, modal, and
 *        Shopping Bag instantaneously without losing state!
 * ============================================================================
 */

(function () {
  'use strict';

  const PREVIEW_SESSION_KEY = 'rs_store_preview_v1';
  const CART_STORAGE_KEY = 'rs_fourthwall_cart_id_v1';
  const PREVIEW_BAG_KEY = 'rs_store_preview_bag_v1';
  const LOCALE_COOKIE_KEY = 'rs_valdaura_locale';

  const RETIRED_LEGACY_BUNDLE_IDS = {
    'a9c06b60-0627-48aa-802b-853eff038386': true,
    '50cbd2ac-d2bc-4adc-88dd-0eeee8bf3fb5': true,
    '1606a1cb-039f-4690-8dae-fe8320bb43cc': true,
    'c4f16dff-1b38-4e79-87c1-0a82dd2e4271': true
  };

  const cfg = window.__RS_STORE_CONFIG__ || {
    publicLive: false,
    defaultLocale: 'en-us',
    initialBoutique: 'all',
    initialDepartment: 'all',
    initialType: 'all',
    apiProxyBase: '/api/fourthwall',
    checkoutDomain: 'raggiesoft-shop.fourthwall.com',
    locales: {},
    boutiques: [],
    initialProducts: [],
    showcaseCatalog: []
  };

  const boutiqueMap = {};
  (cfg.boutiques || []).forEach(function (b) {
    boutiqueMap[b.slug] = b;
  });

  const hasInitialBoutique = Boolean(cfg.initialBoutique && cfg.initialBoutique !== 'all');

  const state = {
    locale: cfg.defaultLocale || 'en-us',
    isPreviewUnlocked: Boolean(cfg.publicLive),
    catalogSource:
      Array.isArray(cfg.initialProducts) && cfg.initialProducts.length > 0 ? 'live' : 'showcase',
    viewMode: hasInitialBoutique ? 'catalog' : 'home', // 'home' | 'brands' | 'catalog'
    activeDepartment: cfg.initialDepartment || 'all',
    activeBoutique: cfg.initialBoutique || 'all',
    activeType: cfg.initialType || 'all',
    under10Only: false,
    searchQuery: '',
    sortBy: 'featured', // 'featured' | 'price-asc' | 'price-desc' | 'name-asc'
    heroSlideIndex: 0,
    heroPaused: false,
    liveProducts: Array.isArray(cfg.initialProducts) ? cfg.initialProducts.slice() : [],
    showcaseProducts: Array.isArray(cfg.showcaseCatalog) ? cfg.showcaseCatalog.slice() : [],
    selectedProduct: null,
    selectedVariantId: '',
    liveCart: null,
    previewBag: [],
    cartBusy: false
  };

  let heroTimerId = null;

  function t(key) {
    const dict =
      (cfg.locales && cfg.locales[state.locale]) || (cfg.locales && cfg.locales['en-us']) || {};
    const fallback = (cfg.locales && cfg.locales['en-us']) || {};
    return dict[key] != null ? dict[key] : fallback[key] != null ? fallback[key] : key;
  }

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(amount, currency) {
    const num = Number(amount || 0);
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency || 'USD'
      }).format(num);
    } catch {
      return '$' + num.toFixed(2);
    }
  }

  /* --------------------------------------------------------------------------
   * 1. CANONICAL `en-US` DOCUMENT LANGUAGE & STALE COOKIE CLEANUP
   * -------------------------------------------------------------------------- */
  function detectActiveLocale() {
    try {
      localStorage.removeItem(LOCALE_COOKIE_KEY);
      document.cookie =
        LOCALE_COOKIE_KEY + '=; Path=/; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      document.cookie =
        LOCALE_COOKIE_KEY +
        '=; Domain=.raggiesoft.com; Path=/; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure';
    } catch {
      // Ignore storage restrictions
    }
    return 'en-us';
  }

  function applyLocaleToDocumentChrome() {
    document.documentElement.setAttribute('lang', 'en-US');
    document.documentElement.removeAttribute('translate');

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
  }

  /* --------------------------------------------------------------------------
   * 2. URL QUERY / ROUTE STATE & BRANDED BOUTIQUE HEADER CHROME
   * -------------------------------------------------------------------------- */
  function readRouteFiltersFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const qView = (params.get('view') || '').toLowerCase();
      const qB = (params.get('boutique') || '').toLowerCase();
      const qD = (params.get('dept') || '').toLowerCase();
      const qT = (params.get('type') || '').toLowerCase();
      const qSearch = (params.get('q') || '').trim();
      const qUnder10 = params.get('under10') === '1';

      if (qB && boutiqueMap[qB]) {
        state.activeBoutique = qB;
        state.viewMode = 'catalog';
      }
      if (qD && ['music', 'worlds', 'games-and-studio'].includes(qD)) {
        state.activeDepartment = qD;
        if (qView !== 'brands') state.viewMode = 'catalog';
      }
      if (
        qT &&
        [
          'albums',
          'albums-wav',
          'albums-digital',
          'bundles',
          'shirts',
          'mousepads',
          'mugs',
          'phone-cases',
          'stickers',
          'desk-tech'
        ].includes(qT)
      ) {
        state.activeType = qT;
        state.viewMode = 'catalog';
      }
      if (qUnder10) {
        state.under10Only = true;
        state.viewMode = 'catalog';
      }
      if (qSearch) {
        state.searchQuery = qSearch;
        state.viewMode = 'catalog';
      }
      if (qView === 'brands') {
        state.viewMode = 'brands';
      } else if (qView === 'catalog') {
        state.viewMode = 'catalog';
      }
    } catch {
      // Ignore URL parse issues
    }
  }

  function pushUrlFilterState() {
    try {
      const u = new URL(window.location.href);
      if (/^\/boutique\/[^/]+\/?$/i.test(u.pathname)) {
        u.pathname = '/';
      }
      u.searchParams.delete('view');
      u.searchParams.delete('boutique');
      u.searchParams.delete('dept');
      u.searchParams.delete('type');
      u.searchParams.delete('under10');
      u.searchParams.delete('q');

      if (state.viewMode === 'brands') {
        u.searchParams.set('view', 'brands');
        if (state.activeDepartment !== 'all') u.searchParams.set('dept', state.activeDepartment);
      } else if (state.viewMode === 'catalog') {
        if (state.activeBoutique !== 'all') {
          u.searchParams.set('boutique', state.activeBoutique);
        } else if (state.activeDepartment !== 'all') {
          u.searchParams.set('dept', state.activeDepartment);
        }
        if (state.activeType !== 'all') u.searchParams.set('type', state.activeType);
        if (state.under10Only) u.searchParams.set('under10', '1');
        if (state.searchQuery) u.searchParams.set('q', state.searchQuery);
        if (
          state.activeBoutique === 'all' &&
          state.activeDepartment === 'all' &&
          state.activeType === 'all' &&
          !state.under10Only &&
          !state.searchQuery
        ) {
          u.searchParams.set('view', 'catalog');
        }
      }
      window.history.replaceState({}, '', u.pathname + (u.search ? u.search : ''));
    } catch {
      // Ignore history API limits
    }
  }

  function resetToRetailHome() {
    state.viewMode = 'home';
    state.activeBoutique = 'all';
    state.activeDepartment = 'all';
    state.activeType = 'all';
    state.under10Only = false;
    state.searchQuery = '';
    state.sortBy = 'featured';
    pushUrlFilterState();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateBrandedHeaderChrome() {
    const headerEl = document.querySelector('.site-header');
    const badgeEl = document.getElementById('site-brand-badge');
    const logoImgEl = document.getElementById('site-brand-logo-img');
    const titleEl = document.getElementById('site-brand-title');
    const subEl = document.getElementById('site-brand-sub');
    const backBtn = document.getElementById('header-back-all-stores');

    const activeB =
      state.isPreviewUnlocked && state.viewMode === 'catalog' && state.activeBoutique !== 'all'
        ? boutiqueMap[state.activeBoutique]
        : null;

    if (activeB) {
      document.documentElement.style.setProperty('--boutique-accent', activeB.accentHex || '#3b82f6');
      if (headerEl) headerEl.classList.add('has-active-boutique');
      if (badgeEl) badgeEl.hidden = true;
      if (logoImgEl) {
        logoImgEl.src = activeB.logoUrl;
        logoImgEl.alt = activeB.name;
        logoImgEl.hidden = false;
      }
      if (titleEl) titleEl.textContent = activeB.name;
      if (subEl) {
        subEl.textContent = t('officialStoreSuffix');
        subEl.hidden = false;
      }
      if (backBtn) {
        backBtn.textContent = t('backToAllStores');
        backBtn.hidden = false;
      }
    } else {
      document.documentElement.style.setProperty('--boutique-accent', '#3b82f6');
      if (headerEl) headerEl.classList.remove('has-active-boutique');
      if (badgeEl) badgeEl.hidden = false;
      if (logoImgEl) logoImgEl.hidden = true;
      if (titleEl) titleEl.textContent = t('brandTitle');
      if (subEl) subEl.hidden = true;
      if (backBtn) {
        backBtn.textContent = t('backToAllStores');
        backBtn.hidden = !(state.isPreviewUnlocked && state.viewMode !== 'home');
      }
    }
  }

  /* --------------------------------------------------------------------------
   * 3. MOBILE MENU, HERO CAROUSEL TIMER & PREVIEW UNLOCK
   * -------------------------------------------------------------------------- */
  function initMobileHeader() {
    const toggleBtn = document.querySelector('[data-rs-mobile-toggle]');
    const panel = document.getElementById('header-navigation-panel');
    if (!toggleBtn || !panel) return;

    function setOpen(next) {
      toggleBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
      panel.classList.toggle('is-open', next);
      panel.setAttribute('data-open', next ? 'true' : 'false');
    }

    toggleBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(toggleBtn.getAttribute('aria-expanded') !== 'true');
    });

    document.addEventListener('click', function (e) {
      if (
        toggleBtn.getAttribute('aria-expanded') === 'true' &&
        !panel.contains(e.target) &&
        !toggleBtn.contains(e.target)
      ) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggleBtn.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggleBtn.focus();
      }
    });
  }

  function syncHeroAutoTimer() {
    if (heroTimerId) {
      clearInterval(heroTimerId);
      heroTimerId = null;
    }
    if (!state.isPreviewUnlocked || state.viewMode !== 'home' || state.heroPaused) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    heroTimerId = setInterval(function () {
      if (state.viewMode !== 'home' || state.heroPaused || document.hidden) return;
      const carouselEl = document.querySelector('.retail-hero-carousel');
      if (carouselEl && carouselEl.matches(':hover, :focus-within')) return;
      state.heroSlideIndex = (state.heroSlideIndex + 1) % 4;
      renderHeroCarouselInPlace();
    }, 7500);
  }

  function resolvePreviewUnlockState() {
    if (cfg.publicLive) return true;
    try {
      const params = new URLSearchParams(window.location.search || '');
      const q = (params.get('preview') || '').toLowerCase();
      if (q === '1' || q === 'true' || q === 'store') {
        sessionStorage.setItem(PREVIEW_SESSION_KEY, '1');
        return true;
      }
      if (q === '0' || q === 'false' || q === 'exit') {
        sessionStorage.removeItem(PREVIEW_SESSION_KEY);
        return false;
      }
      return sessionStorage.getItem(PREVIEW_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  }

  function exitPreviewMode() {
    try {
      sessionStorage.removeItem(PREVIEW_SESSION_KEY);
    } catch {
      // Ignore
    }
    window.location.assign(window.location.pathname);
  }

  /* --------------------------------------------------------------------------
   * 4. LIVE FOURTHWALL API + PREVIEW BAG MANAGEMENT
   * -------------------------------------------------------------------------- */
  async function fwFetchJson(pathWithQuery, options) {
    const base = String(cfg.apiProxyBase || '/api/fourthwall').replace(/\/+$/, '');
    const res = await fetch(base + pathWithQuery, {
      ...(options || {}),
      headers: {
        Accept: 'application/json',
        ...(options && options.body ? { 'Content-Type': 'application/json' } : {}),
        ...((options && options.headers) || {})
      }
    });
    if (!res.ok) throw new Error('Fourthwall API HTTP ' + res.status);
    return res.json();
  }

  function normalizeTitleKey(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/&amp;/g, ' ')
      .replace(/\(\d{4}\)\s*$/, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function classifyLiveProduct(raw) {
    const rawName = String(raw.name || '').trim();
    const slug = String(raw.slug || '').toLowerCase();
    const name = rawName.toLowerCase();
    const combined = slug + ' ' + name;

    const isAlbumEdition =
      name.includes('lossless flac') ||
      name.includes('apple lossless') ||
      name.includes('studio master archive') ||
      name.includes('standard digital archive') ||
      slug.includes('lossless-flac') ||
      slug.includes('apple-lossless') ||
      slug.includes('studio-master-archive') ||
      slug.includes('standard-digital-archive');

    if (isAlbumEdition) {
      const baseTitle = rawName
        .split(/\s+[—–-]\s+(?:Lossless|Apple Lossless|Studio Master|Standard Digital)/i)[0]
        .trim();
      const normBase = normalizeTitleKey(baseTitle);
      let matchedShowcaseAlbum = null;
      for (let i = 0; i < state.showcaseProducts.length; i++) {
        const sp = state.showcaseProducts[i];
        if (sp.productType === 'albums' && normalizeTitleKey(sp.name) === normBase) {
          matchedShowcaseAlbum = sp;
          break;
        }
      }
      return {
        isAlbumEdition: true,
        matchedShowcaseAlbum: matchedShowcaseAlbum,
        boutique: (matchedShowcaseAlbum && matchedShowcaseAlbum.boutique) || 'engine-room-records',
        department: 'music',
        productType: 'albums'
      };
    }

    const sortedBoutiques = (cfg.boutiques || []).slice().sort(function (a, b) {
      return b.name.length - a.name.length;
    });
    let boutique = 'raggiesoft';
    for (let i = 0; i < sortedBoutiques.length; i++) {
      const b = sortedBoutiques[i];
      const shortB = b.name.toLowerCase().replace(/^raggiesoft\s+/, '');
      if (
        combined.includes(b.slug) ||
        name.includes(b.name.toLowerCase()) ||
        (b.slug !== 'raggiesoft' && name.includes(shortB))
      ) {
        boutique = b.slug;
        break;
      }
    }
    const bSpec = boutiqueMap[boutique] || { department: 'games-and-studio' };

    let productType = 'shirts';
    let kindPrefix = 'tee';
    let badgeLabel = 'Crew Tee';
    if (combined.includes('mousepad') || combined.includes('desk mat') || combined.includes('mouse pad')) {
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
      boutique: boutique,
      department: bSpec.department,
      productType: productType,
      badgeLabel: badgeLabel,
      canonicalKey: kindPrefix + '-' + boutique
    };
  }

  function normalizeBrowserProduct(raw) {
    const cls = classifyLiveProduct(raw);
    const variants = Array.isArray(raw.variants)
      ? raw.variants.map(function (v) {
          const cName = v.attributes && v.attributes.color && v.attributes.color.name;
          const sName = v.attributes && v.attributes.size && v.attributes.size.name;
          const label = cName && sName ? cName + ' / ' + sName : sName || cName || String(v.name || 'Standard');
          return {
            id: String(v.id || ''),
            name: label.replace(/\s*[—–-]\s*\$\d+(?:\.\d{2})?(?:\s*[A-Z]{3})?\s*$/, ''),
            available:
              (v.stock && v.stock.type === 'UNLIMITED') ||
              (v.stock && typeof v.stock.inStock === 'number' && v.stock.inStock > 0),
            price: Number((v.unitPrice && v.unitPrice.value) || 0),
            currency: String((v.unitPrice && v.unitPrice.currency) || 'USD'),
            images: Array.isArray(v.images) ? v.images : []
          };
        })
      : [];
    const imgs =
      Array.isArray(raw.images) && raw.images.length > 0
        ? raw.images
        : (variants[0] && variants[0].images) || [];
    const prices = variants.map(function (v) {
      return v.price;
    });
    const minPrice = prices.length ? Math.min.apply(null, prices) : 0;
    const maxPrice = prices.length ? Math.max.apply(null, prices) : 0;
    const isAvail =
      raw.state &&
      raw.state.type === 'AVAILABLE' &&
      (variants.length === 0 ||
        variants.some(function (v) {
          return v.available;
        }));

    if (cls.isAlbumEdition) {
      if (!cls.matchedShowcaseAlbum) {
        return null; // Reject incomplete albums
      }
      const sp = cls.matchedShowcaseAlbum;
      const rawAlbumName = String(raw.name || '');
      const lower = rawAlbumName.toLowerCase();
      let edKind = 'flac';
      let edLabel = 'Audiophile Lossless FLAC Vault (FLAC + Booklet + Prompts + 4K Art)';
      if (lower.includes('apple lossless')) {
        edKind = 'alac';
        edLabel = 'Apple Lossless Master Vault (ALAC .m4a + Booklet + Prompts + 4K Art — .zip)';
      } else if (lower.includes('.wav') || lower.includes('studio master archive')) {
        edKind = 'wav';
        edLabel = 'Studio Master WAV Vault (Uncompressed WAV + Booklet + Prompts + 4K Art)';
      } else if (lower.includes('standard digital') || lower.includes('mp3')) {
        edKind = 'standard';
        edLabel = 'Standard Digital Archive (LAME V0 MP3 + Vorbis Q9 OGG + Booklet + 4K Art — .zip)';
      }
      const pMatch = /\(Part\s+(\d+)\s+of\s+(\d+)/i.exec(rawAlbumName);
      if (variants[0]) {
        variants[0].name = edLabel;
        variants[0].baseLabel = edLabel;
        variants[0].editionKind = edKind;
        variants[0].partNum = pMatch ? Number.parseInt(pMatch[1], 10) : 1;
        variants[0].totalParts = pMatch ? Number.parseInt(pMatch[2], 10) : 1;
      }
      return {
        id: String(raw.id || raw.slug || ''),
        canonicalKey: sp.canonicalKey,
        albumSlug: sp.albumSlug,
        slug: String(raw.slug || ''),
        name: sp.name,
        department: 'music',
        boutique: sp.boutique,
        productType: 'albums',
        badgeLabel: 'Lossless FLAC Vault',
        descriptionHtml: String(raw.description || sp.descriptionHtml || ''),
        available: Boolean(isAvail),
        minPrice: minPrice,
        maxPrice: maxPrice,
        currency: (variants[0] && variants[0].currency) || 'USD',
        primaryImage: (imgs[0] && imgs[0].url) || sp.primaryImage || '',
        variants: variants,
        isSampleBlueprint: false
      };
    }

    return {
      id: String(raw.id || raw.slug || ''),
      canonicalKey: cls.canonicalKey,
      slug: String(raw.slug || ''),
      name: String(raw.name || 'Untitled Release'),
      department: cls.department,
      boutique: cls.boutique,
      productType: cls.productType,
      badgeLabel: cls.badgeLabel || (variants.length > 1 ? variants.length + ' Options' : 'Official'),
      descriptionHtml: String(raw.description || ''),
      available: Boolean(isAvail),
      minPrice: minPrice,
      maxPrice: maxPrice,
      currency: (variants[0] && variants[0].currency) || 'USD',
      primaryImage: (imgs[0] && imgs[0].url) || '',
      variants: variants,
      isSampleBlueprint: false
    };
  }

  function consolidateBrowserLiveCatalog(normalizedItems) {
    const pods = [];
    const albumBySlug = {};
    const flacVarByAlbum = {};

    normalizedItems.forEach(function (item) {
      if (!item || !item.available) return;
      if (item.productType === 'albums' && item.albumSlug) {
        if (!albumBySlug[item.albumSlug]) {
          albumBySlug[item.albumSlug] = Object.assign({}, item, {
            rawEditionVariants: item.variants.slice(),
            variants: item.variants.slice()
          });
        } else {
          const target = albumBySlug[item.albumSlug];
          item.variants.forEach(function (v) {
            if (
              !target.rawEditionVariants.some(function (ev) {
                return ev.id === v.id;
              })
            ) {
              target.rawEditionVariants.push(v);
            }
          });
        }
      } else {
        pods.push(item);
      }
    });

    const albums = Object.keys(albumBySlug).map(function (k) {
      const target = albumBySlug[k];
      const rawVars = target.rawEditionVariants || target.variants || [];
      const byKind = {};
      rawVars.forEach(function (v) {
        const ek = v.editionKind || v.name || v.id;
        if (!byKind[ek]) byKind[ek] = [];
        byKind[ek].push(v);
      });

      const mergedVars = Object.keys(byKind).map(function (ek) {
        const list = byKind[ek].slice().sort(function (a, b) {
          return (a.partNum || 1) - (b.partNum || 1);
        });
        if (list.length === 1) return list[0];
        const sumPrice = Number(
          list
            .reduce(function (acc, x) {
              return acc + Number(x.price || 0);
            }, 0)
            .toFixed(2)
        );
        const partIds = list.map(function (x) {
          return x.id;
        });
        const baseLbl = list[0].baseLabel || list[0].name;
        return Object.assign({}, list[0], {
          id: partIds[0],
          partVariantIds: partIds,
          partCount: partIds.length,
          price: sumPrice,
          name: baseLbl.replace(/\)$/, ', ' + partIds.length + '-Part Multi-Disc Set)')
        });
      });

      mergedVars.sort(function (a, b) {
        if (a.price !== b.price) return a.price - b.price;
        var rankA = a.name.indexOf('FLAC') !== -1 ? 1 : a.name.indexOf('ALAC') !== -1 ? 2 : 3;
        var rankB = b.name.indexOf('FLAC') !== -1 ? 1 : b.name.indexOf('ALAC') !== -1 ? 2 : 3;
        return rankA - rankB;
      });

      target.variants = mergedVars;
      delete target.rawEditionVariants;
      if (mergedVars.length > 0) {
        target.minPrice = mergedVars[0].price;
        target.maxPrice = mergedVars[mergedVars.length - 1].price;
      }
      if (mergedVars.length > 1) {
        target.badgeLabel = mergedVars.length + ' Harper Formats';
      }
      const flacSingle = mergedVars.find(function (v) {
        return v.name.indexOf('FLAC') !== -1 && (!v.partVariantIds || v.partVariantIds.length <= 1);
      });
      if (flacSingle) {
        flacVarByAlbum[k] = flacSingle.id;
      }
      return target;
    });

    // Rebuild the 4 complete Digital Download Bundles against live Fourthwall variant IDs
    const bundles = [];
    state.showcaseProducts.forEach(function (sp) {
      if (sp.productType !== 'bundles' || !Array.isArray(sp.requiredAlbumSlugs)) return;
      const memberVarIds = sp.requiredAlbumSlugs
        .map(function (s) {
          return flacVarByAlbum[s];
        })
        .filter(Boolean);
      if (memberVarIds.length === sp.requiredAlbumSlugs.length) {
        bundles.push(
          Object.assign({}, sp, {
            id: 'bundle-' + sp.slug,
            bundleVariantIds: memberVarIds,
            isSampleBlueprint: false
          })
        );
      }
    });

    return bundles.concat(pods, albums);
  }

  async function refreshLiveFourthwallCatalog() {
    try {
      const allRaw = [];
      let page = 0;
      while (page < 10) {
        const data = await fwFetchJson('/collections/all/products?page=' + page + '&size=50');
        const batch = Array.isArray(data && data.results) ? data.results : [];
        for (let i = 0; i < batch.length; i++) {
          allRaw.push(batch[i]);
        }
        if (!data || !data.paging || data.paging.hasNextPage === false || batch.length === 0) break;
        page += 1;
      }

      const normalized = allRaw
        .filter(function (raw) {
          return !(raw && raw.id && RETIRED_LEGACY_BUNDLE_IDS[String(raw.id)]);
        })
        .map(normalizeBrowserProduct)
        .filter(Boolean);

      const consolidated = consolidateBrowserLiveCatalog(normalized);
      if (consolidated.length > 0) {
        state.liveProducts = consolidated;
        state.catalogSource = 'live';
      }
    } catch {
      // Keep current catalog pool on offline/error
    }
    renderAll();
  }

  function loadPreviewBag() {
    try {
      const raw = sessionStorage.getItem(PREVIEW_BAG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) state.previewBag = parsed;
      }
    } catch {
      state.previewBag = [];
    }
  }

  function savePreviewBag() {
    try {
      sessionStorage.setItem(PREVIEW_BAG_KEY, JSON.stringify(state.previewBag));
    } catch {
      // Ignore
    }
  }

  function addPreviewItemToBag(prod, variantId) {
    const v =
      (prod.variants || []).find(function (cand) {
        return cand.id === variantId;
      }) ||
      (prod.variants && prod.variants[0]) || {
        id: prod.id,
        name: 'Standard',
        price: prod.minPrice,
        currency: prod.currency || 'USD'
      };

    const key = prod.id + '::' + v.id;
    const existing = state.previewBag.find(function (it) {
      return it.key === key;
    });
    if (existing) {
      existing.quantity += 1;
    } else {
      state.previewBag.push({
        key: key,
        isPreview: true,
        productId: prod.id,
        variantId: v.id,
        title: prod.name,
        variantName: v.name,
        price: Number(v.price ?? prod.minPrice ?? 0),
        currency: v.currency || prod.currency || 'USD',
        image: prod.primaryImage || '',
        quantity: 1
      });
    }
    savePreviewBag();
    updateBagBadge();
    openCartDrawer();
  }

  function changePreviewBagQty(key, nextQty) {
    if (nextQty <= 0) {
      state.previewBag = state.previewBag.filter(function (it) {
        return it.key !== key;
      });
    } else {
      const found = state.previewBag.find(function (it) {
        return it.key === key;
      });
      if (found) found.quantity = nextQty;
    }
    savePreviewBag();
    updateBagBadge();
    renderCartDrawer();
  }

  async function loadExistingLiveCart() {
    let savedId = '';
    try {
      savedId = localStorage.getItem(CART_STORAGE_KEY) || '';
    } catch {
      savedId = '';
    }
    if (!savedId) return;
    try {
      state.liveCart = await fwFetchJson('/carts/' + encodeURIComponent(savedId));
      updateBagBadge();
    } catch {
      try {
        localStorage.removeItem(CART_STORAGE_KEY);
      } catch {
        // Ignore
      }
      state.liveCart = null;
      updateBagBadge();
    }
  }

  async function ensureLiveCartId() {
    if (state.liveCart && state.liveCart.id) return state.liveCart.id;
    const created = await fwFetchJson('/carts?currency=USD', {
      method: 'POST',
      body: JSON.stringify({ currency: 'USD', items: [] })
    });
    state.liveCart = created;
    try {
      localStorage.setItem(CART_STORAGE_KEY, created.id);
    } catch {
      // Ignore
    }
    return created.id;
  }

  async function addLiveVariantsBatchToBag(variantIds) {
    if (!Array.isArray(variantIds) || variantIds.length === 0 || state.cartBusy) return;
    state.cartBusy = true;
    renderCartDrawer();
    try {
      const cartId = await ensureLiveCartId();
      const items = variantIds.map(function (vid) {
        return { variantId: vid, quantity: 1 };
      });
      state.liveCart = await fwFetchJson('/carts/' + encodeURIComponent(cartId) + '/add', {
        method: 'POST',
        body: JSON.stringify({ items: items })
      });
      updateBagBadge();
      openCartDrawer();
    } catch (err) {
      window.alert(
        'Could not add bundle to Fourthwall Bag (' +
          (err && err.message ? err.message : 'network error') +
          ').'
      );
    } finally {
      state.cartBusy = false;
      renderCartDrawer();
    }
  }

  async function addLiveVariantToBag(variantId, quantity) {
    if (!variantId || state.cartBusy) return;
    state.cartBusy = true;
    renderCartDrawer();
    try {
      const cartId = await ensureLiveCartId();
      state.liveCart = await fwFetchJson('/carts/' + encodeURIComponent(cartId) + '/add', {
        method: 'POST',
        body: JSON.stringify({ items: [{ variantId: variantId, quantity: quantity || 1 }] })
      });
      updateBagBadge();
      openCartDrawer();
    } catch (err) {
      window.alert(
        'Could not add item to Fourthwall Bag (' +
          (err && err.message ? err.message : 'network error') +
          ').'
      );
    } finally {
      state.cartBusy = false;
      renderCartDrawer();
    }
  }

  async function changeLiveBagQuantity(variantId, nextQty) {
    if (!state.liveCart || !state.liveCart.id || state.cartBusy) return;
    state.cartBusy = true;
    renderCartDrawer();
    try {
      const endpoint = nextQty <= 0 ? '/remove' : '/change';
      const payload =
        nextQty <= 0
          ? { items: [{ variantId: variantId }] }
          : { items: [{ variantId: variantId, quantity: nextQty }] };
      state.liveCart = await fwFetchJson(
        '/carts/' + encodeURIComponent(state.liveCart.id) + endpoint,
        { method: 'POST', body: JSON.stringify(payload) }
      );
      updateBagBadge();
    } catch {
      await loadExistingLiveCart();
    } finally {
      state.cartBusy = false;
      renderCartDrawer();
    }
  }

  function getLiveCartItems() {
    return (state.liveCart && Array.isArray(state.liveCart.items) && state.liveCart.items) || [];
  }

  function updateBagBadge() {
    const liveCount = getLiveCartItems().reduce(function (s, it) {
      return s + Number(it.quantity || 0);
    }, 0);
    const previewCount = state.previewBag.reduce(function (s, it) {
      return s + Number(it.quantity || 0);
    }, 0);
    const total = liveCount + previewCount;
    document.querySelectorAll('[data-bag-count]').forEach(function (el) {
      el.textContent = String(total);
    });
  }

  /* --------------------------------------------------------------------------
   * 5. CATALOG QUERIES, SORTING & RETAIL PRODUCT CARD RENDERER
   * -------------------------------------------------------------------------- */
  function getActivePool() {
    return state.catalogSource === 'showcase' ? state.showcaseProducts : state.liveProducts;
  }

  function findProductById(prodId) {
    if (!prodId) return null;
    const pool = getActivePool();
    const stripped = String(prodId).replace(/^preview-/, '');
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (
        p.id === prodId ||
        p.slug === prodId ||
        p.canonicalKey === prodId ||
        p.canonicalKey === stripped ||
        p.id === stripped ||
        p.slug === stripped
      ) {
        return p;
      }
    }
    return null;
  }

  function matchesTypeFilter(prod, typeSlug) {
    if (!typeSlug || typeSlug === 'all') return true;
    if (typeSlug === 'albums') {
      return (
        prod.productType === 'albums' ||
        prod.productType === 'albums-wav' ||
        prod.productType === 'albums-digital'
      );
    }
    if (typeSlug === 'mugs' || typeSlug === 'phone-cases') {
      return prod.productType === 'mugs' || prod.productType === 'phone-cases';
    }
    if (typeSlug === 'desk-tech') {
      return (
        prod.productType === 'mousepads' ||
        prod.productType === 'mugs' ||
        prod.productType === 'phone-cases'
      );
    }
    return prod.productType === typeSlug;
  }

  function getFilteredProducts() {
    const pool = getActivePool();
    const q = state.searchQuery.trim().toLowerCase();

    const filtered = pool.filter(function (p) {
      if (state.activeBoutique !== 'all') {
        if (p.boutique !== state.activeBoutique) return false;
      } else if (state.activeDepartment !== 'all') {
        if (p.department !== state.activeDepartment) return false;
      }
      if (state.under10Only && Number(p.minPrice || 0) >= 10) {
        return false;
      }
      if (!matchesTypeFilter(p, state.activeType)) return false;

      if (q) {
        const bInfo = boutiqueMap[p.boutique];
        const hay = (
          p.name +
          ' ' +
          (bInfo ? bInfo.name + ' ' + bInfo.tagline : '') +
          ' ' +
          (p.badgeLabel || '') +
          ' ' +
          (p.productType || '')
        ).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sortBy === 'price-asc') {
      return filtered.slice().sort(function (a, b) {
        return Number(a.minPrice || 0) - Number(b.minPrice || 0);
      });
    }
    if (state.sortBy === 'price-desc') {
      return filtered.slice().sort(function (a, b) {
        return Number(b.minPrice || 0) - Number(a.minPrice || 0);
      });
    }
    if (state.sortBy === 'name-asc') {
      return filtered.slice().sort(function (a, b) {
        return String(a.name).localeCompare(String(b.name));
      });
    }
    return filtered;
  }

  function getDepartmentLabel(dept) {
    if (dept === 'music') return t('deptMusic');
    if (dept === 'worlds') return t('deptWorlds');
    if (dept === 'games-and-studio') return t('deptGames');
    return t('deptAll');
  }

  function getTypeDefinitions() {
    return [
      { slug: 'all', label: t('typeAll') },
      { slug: 'albums', label: t('typeAlbumsAll') },
      { slug: 'bundles', label: t('typeBundles') },
      { slug: 'shirts', label: t('typeShirts') },
      { slug: 'mousepads', label: t('typeMousepads') },
      { slug: 'mugs', label: t('typeMugs') || t('typePhoneCases') },
      { slug: 'stickers', label: t('typeStickers') },
      { slug: 'desk-tech', label: t('typeDeskTech') }
    ];
  }

  function renderRetailProductCard(prod, hideBoutiqueKicker) {
    const bInfo = boutiqueMap[prod.boutique];
    const firstVar = (prod.variants && prod.variants[0]) || null;
    const priceLabel =
      prod.maxPrice && prod.maxPrice > prod.minPrice
        ? formatMoney(prod.minPrice, prod.currency) +
          ' – ' +
          formatMoney(prod.maxPrice, prod.currency)
        : formatMoney(prod.minPrice, prod.currency);

    const compareHtml = prod.compareAtMax
      ? '<span class="price-compare-strike">' +
        esc(formatMoney(prod.compareAtMax, prod.currency)) +
        '</span>'
      : '';

    const dealBadgeHtml = prod.savingsPct
      ? '<span class="product-deal-badge">' +
        esc(t('saveBadgePrefix') + ' ' + prod.savingsPct + '%') +
        '</span>'
      : '';

    return (
      '<article class="product-card">' +
      '<div class="product-media">' +
      (prod.primaryImage
        ? '<img src="' +
          esc(prod.primaryImage) +
          '" alt="' +
          esc(prod.name) +
          '" loading="lazy" style="cursor:pointer;" data-open-prod="' +
          esc(prod.id) +
          '" />'
        : '') +
      '<span class="product-tag">' +
      esc(prod.badgeLabel || 'Official') +
      '</span>' +
      dealBadgeHtml +
      '</div>' +
      '<div class="product-body">' +
      (bInfo && !hideBoutiqueKicker
        ? '<button type="button" class="product-boutique-kicker" style="background:none;border:0;padding:0;text-align:left;cursor:pointer;color:' +
          esc(bInfo.accentHex) +
          ';" data-select-boutique="' +
          esc(bInfo.slug) +
          '">' +
          esc(bInfo.name) +
          '</button>'
        : '') +
      '<h3 class="product-title" style="cursor:pointer;" data-open-prod="' +
      esc(prod.id) +
      '">' +
      esc(prod.name) +
      '</h3>' +
      '<p class="product-price">' +
      esc(priceLabel) +
      compareHtml +
      '</p>' +
      '<div class="product-actions">' +
      '<button type="button" class="btn" data-open-prod="' +
      esc(prod.id) +
      '">' +
      esc(t('btnDetails')) +
      '</button>' +
      (firstVar
        ? '<button type="button" class="btn btn-primary" data-quick-add-id="' +
          esc(prod.id) +
          '">' +
          esc(t('btnAddToBag')) +
          '</button>'
        : '') +
      '</div>' +
      '</div>' +
      '</article>'
    );
  }

  /* --------------------------------------------------------------------------
   * 6. RETAIL SUB-BAR (OMNIBOX SEARCH + QUICK DEPARTMENT STRIP)
   * -------------------------------------------------------------------------- */
  function renderRetailSubbar() {
    const subbarEl = document.getElementById('store-retail-subbar');
    if (!subbarEl) return;

    if (!state.isPreviewUnlocked) {
      subbarEl.hidden = true;
      return;
    }
    subbarEl.hidden = false;

    const isHome = state.viewMode === 'home';
    const isDeals =
      state.viewMode === 'catalog' && state.activeType === 'bundles' && !state.under10Only;
    const isUnder10 = state.viewMode === 'catalog' && state.under10Only;
    const isBrands = state.viewMode === 'brands';
    const isAllItems =
      state.viewMode === 'catalog' &&
      state.activeBoutique === 'all' &&
      state.activeDepartment === 'all' &&
      state.activeType === 'all' &&
      !state.under10Only;

    subbarEl.innerHTML =
      '<div class="retail-subbar-inner">' +
      '<form id="retail-omnibox-form" class="omnibox-form">' +
      '<select id="omnibox-dept-select" class="omnibox-dept-select" aria-label="Department">' +
      '<option value="all"' +
      (state.activeDepartment === 'all' ? ' selected' : '') +
      '>' +
      esc(t('deptAll')) +
      '</option>' +
      '<option value="music"' +
      (state.activeDepartment === 'music' ? ' selected' : '') +
      '>' +
      esc(t('deptMusic')) +
      '</option>' +
      '<option value="worlds"' +
      (state.activeDepartment === 'worlds' ? ' selected' : '') +
      '>' +
      esc(t('deptWorlds')) +
      '</option>' +
      '<option value="games-and-studio"' +
      (state.activeDepartment === 'games-and-studio' ? ' selected' : '') +
      '>' +
      esc(t('deptGames')) +
      '</option>' +
      '</select>' +
      '<input id="omnibox-search-input" type="search" class="omnibox-input" value="' +
      esc(state.searchQuery) +
      '" placeholder="' +
      esc(t('searchPlaceholder')) +
      '" aria-label="' +
      esc(t('searchPlaceholder')) +
      '" />' +
      '<button type="submit" class="omnibox-submit">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><line x1="20" y1="20" x2="16.2" y2="16.2"></line></svg>' +
      '<span>' +
      esc(t('searchBtnLabel')) +
      '</span>' +
      '</button>' +
      '</form>' +
      '<nav class="retail-dept-strip" aria-label="Store Departments">' +
      '<button type="button" class="dept-strip-btn' +
      (isHome ? ' is-active' : '') +
      '" data-reset-all>' +
      esc(t('subnavHome')) +
      '</button>' +
      '<button type="button" class="dept-strip-btn is-deal' +
      (isDeals ? ' is-active' : '') +
      '" data-nav-quick="deals">' +
      esc(t('subnavDeals')) +
      '</button>' +
      '<button type="button" class="dept-strip-btn' +
      (state.viewMode === 'catalog' &&
      state.activeDepartment === 'music' &&
      state.activeBoutique === 'all' &&
      state.activeType === 'all'
        ? ' is-active'
        : '') +
      '" data-select-dept="music">' +
      esc(t('deptMusic')) +
      '</button>' +
      '<button type="button" class="dept-strip-btn' +
      (state.viewMode === 'catalog' &&
      state.activeDepartment === 'worlds' &&
      state.activeBoutique === 'all' &&
      state.activeType === 'all'
        ? ' is-active'
        : '') +
      '" data-select-dept="worlds">' +
      esc(t('deptWorlds')) +
      '</button>' +
      '<button type="button" class="dept-strip-btn' +
      (state.viewMode === 'catalog' &&
      state.activeDepartment === 'games-and-studio' &&
      state.activeBoutique === 'all' &&
      state.activeType === 'all'
        ? ' is-active'
        : '') +
      '" data-select-dept="games-and-studio">' +
      esc(t('deptGames')) +
      '</button>' +
      '<button type="button" class="dept-strip-btn' +
      (state.viewMode === 'catalog' && state.activeType === 'shirts' ? ' is-active' : '') +
      '" data-nav-quick="shirts">' +
      esc(t('typeShirts')) +
      '</button>' +
      '<button type="button" class="dept-strip-btn' +
      (state.viewMode === 'catalog' && state.activeType === 'desk-tech' ? ' is-active' : '') +
      '" data-nav-quick="desk-tech">' +
      esc(t('typeDeskTech')) +
      '</button>' +
      '<button type="button" class="dept-strip-btn is-deal' +
      (isUnder10 ? ' is-active' : '') +
      '" data-nav-quick="under10">' +
      esc(t('subnavUnder10')) +
      '</button>' +
      '<button type="button" class="dept-strip-btn' +
      (isBrands ? ' is-active' : '') +
      '" data-nav-quick="brands">' +
      esc(t('subnavBrandStores')) +
      '</button>' +
      '<button type="button" class="dept-strip-btn' +
      (isAllItems ? ' is-active' : '') +
      '" data-nav-quick="all-items">' +
      esc(t('subnavFullCatalog')) +
      ' (' +
      getActivePool().length +
      ')</button>' +
      '</nav>' +
      '</div>';
  }

  /* --------------------------------------------------------------------------
   * 7. MERCHANDISED RETAIL HOME PAGE (AMAZON / TARGET / WALMART LAYOUT)
   * -------------------------------------------------------------------------- */
  function getHeroSlideDefinitions() {
    const stardustB = boutiqueMap['the-stardust-engine'] || {};
    const aethelB = boutiqueMap['silver-gauntlet-of-aethel'] || {};
    const paperB = boutiqueMap['the-paper-wall'] || {};
    const runeB = boutiqueMap['runebreaker'] || {};

    return [
      {
        bgUrl: stardustB.heroUrl || '',
        kicker: t('slide1Kicker'),
        title: t('slide1Title'),
        sub: t('slide1Sub'),
        cta1Label: t('slide1Cta1'),
        cta1Attr: 'data-select-boutique="the-stardust-engine"',
        cta2Label: t('slide1Cta2'),
        cta2Attr: 'data-nav-quick="deals"',
        productIds: [
          'bundle-the-freedom-era-collection',
          'tee-the-stardust-engine',
          'album-2011-starfield-calibration'
        ]
      },
      {
        bgUrl: aethelB.heroUrl || '',
        kicker: t('slide2Kicker'),
        title: t('slide2Title'),
        sub: t('slide2Sub'),
        cta1Label: t('slide2Cta1'),
        cta1Attr: 'data-nav-type="mousepads"',
        cta2Label: t('slide2Cta2'),
        cta2Attr: 'data-select-boutique="silver-gauntlet-of-aethel"',
        productIds: [
          'pad-silver-gauntlet-of-aethel',
          'pad-cedar-run',
          'pad-mana-canvas'
        ]
      },
      {
        bgUrl: paperB.heroUrl || '',
        kicker: t('slide3Kicker'),
        title: t('slide3Title'),
        sub: t('slide3Sub'),
        cta1Label: t('slide3Cta1'),
        cta1Attr: 'data-nav-quick="deals"',
        cta2Label: t('slide3Cta2'),
        cta2Attr: 'data-select-boutique="the-paper-wall"',
        productIds: [
          'bundle-static-and-silence-complete-opera-bundle',
          'bundle-eleventh-child-complete-opera-bundle',
          'bundle-the-apex-cold-war-collection'
        ]
      },
      {
        bgUrl: runeB.heroUrl || '',
        kicker: t('slide4Kicker'),
        title: t('slide4Title'),
        sub: t('slide4Sub'),
        cta1Label: t('slide4Cta1'),
        cta1Attr: 'data-select-dept="games-and-studio"',
        cta2Label: t('slide4Cta2'),
        cta2Attr: 'data-nav-quick="under10"',
        productIds: [
          'pad-runebreaker',
          'album-1992-runebreaker-ost',
          'sticker-storetrainer'
        ]
      }
    ];
  }

  function buildHeroCarouselHtml() {
    const slides = getHeroSlideDefinitions();
    const idx = ((state.heroSlideIndex % slides.length) + slides.length) % slides.length;
    const s = slides[idx];

    const trioHtml = s.productIds
      .map(function (pid) {
        const p = findProductById(pid);
        if (!p) return '';
        return (
          '<button type="button" class="hero-float-card" data-open-prod="' +
          esc(p.id) +
          '">' +
          '<img src="' +
          esc(p.primaryImage) +
          '" alt="' +
          esc(p.name) +
          '" />' +
          '<span class="hero-float-name">' +
          esc(p.name) +
          '</span>' +
          '<span class="hero-float-price">' +
          esc(formatMoney(p.minPrice, p.currency)) +
          '</span>' +
          '</button>'
        );
      })
      .filter(Boolean)
      .join('');

    const dotsHtml = slides
      .map(function (_, i) {
        return (
          '<button type="button" class="hero-dot-btn" data-hero-dot="' +
          i +
          '" aria-current="' +
          (i === idx ? 'true' : 'false') +
          '" aria-label="Slide ' +
          (i + 1) +
          '"></button>'
        );
      })
      .join('');

    return (
      '<section class="retail-hero-carousel" aria-label="Featured Storefront Promotions">' +
      '<div class="retail-hero-bg" style="background-image:url(\'' +
      esc(s.bgUrl) +
      '\');"></div>' +
      '<div class="retail-hero-scrim"></div>' +
      '<div class="retail-hero-grid">' +
      '<div>' +
      '<span class="retail-hero-kicker">' +
      esc(s.kicker) +
      '</span>' +
      '<h1 class="retail-hero-headline">' +
      esc(s.title) +
      '</h1>' +
      '<p class="retail-hero-sub">' +
      esc(s.sub) +
      '</p>' +
      '<div class="btn-row">' +
      '<button type="button" class="btn btn-primary" style="background:#f59e0b;border-color:#f59e0b;color:#0f172a;font-weight:800;" ' +
      s.cta1Attr +
      '>' +
      esc(s.cta1Label) +
      '</button>' +
      '<button type="button" class="btn" style="background:rgba(15,23,42,0.85);color:#f8fafc;border-color:#475569;" ' +
      s.cta2Attr +
      '>' +
      esc(s.cta2Label) +
      '</button>' +
      '</div>' +
      '</div>' +
      '<div class="hero-showcase-trio">' +
      trioHtml +
      '</div>' +
      '</div>' +
      '<div class="retail-hero-controls">' +
      '<div class="hero-dots-bar">' +
      dotsHtml +
      '</div>' +
      '<div class="hero-arrow-group">' +
      '<button type="button" class="hero-arrow-btn" data-hero-step="-1" aria-label="Previous Promotion">&lsaquo;</button>' +
      '<button type="button" class="hero-arrow-btn" data-hero-step="1" aria-label="Next Promotion">&rsaquo;</button>' +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function renderHeroCarouselInPlace() {
    const wrap = document.getElementById('retail-hero-slot');
    if (wrap) wrap.innerHTML = buildHeroCarouselHtml();
  }

  function pickProductsByIds(idList, fallbackFilterFn, maxCount) {
    const picked = [];
    const seen = {};
    for (let i = 0; i < idList.length; i++) {
      const found = findProductById(idList[i]);
      if (found && !seen[found.id]) {
        seen[found.id] = true;
        picked.push(found);
      }
    }
    if (fallbackFilterFn && picked.length < maxCount) {
      const pool = getActivePool();
      for (let j = 0; j < pool.length && picked.length < maxCount; j++) {
        if (!seen[pool[j].id] && fallbackFilterFn(pool[j])) {
          seen[pool[j].id] = true;
          picked.push(pool[j]);
        }
      }
    }
    return picked.slice(0, maxCount);
  }

  function renderBentoQuadGridHtml() {
    const quads = [
      {
        title: t('quad1Title'),
        ctaLabel: t('quad1Link'),
        ctaAttr: 'data-nav-quick="deals"',
        tiles: [
          { id: 'bundle-the-freedom-era-collection', label: 'Freedom Era (5 Albums)' },
          { id: 'bundle-the-apex-cold-war-collection', label: 'Apex Cold War (3 Albums)' },
          {
            id: 'bundle-static-and-silence-complete-opera-bundle',
            label: 'Static & Silence Opera'
          },
          {
            id: 'bundle-eleventh-child-complete-opera-bundle',
            label: 'The Eleventh Child Opera'
          }
        ]
      },
      {
        title: t('quad2Title'),
        ctaLabel: t('quad2Link'),
        ctaAttr: 'data-nav-quick="shirts"',
        tiles: [
          { id: 'tee-the-stardust-engine', label: 'The Stardust Engine' },
          { id: 'tee-crimson-node', label: 'Crimson Node' },
          { id: 'tee-the-paper-wall', label: 'The Paper Wall' },
          { id: 'tee-project-knox', label: 'Project: KNOX' }
        ]
      },
      {
        title: t('quad3Title'),
        ctaLabel: t('quad3Link'),
        ctaAttr: 'data-nav-quick="desk-tech"',
        tiles: [
          { id: 'pad-silver-gauntlet-of-aethel', label: 'Aethel 31.5" Desk Mat' },
          { id: 'pad-cedar-run', label: 'Cedar Run Milky Way Mat' },
          { id: 'mug-ocean-view-archives', label: 'Ocean View Studio Mug' },
          { id: 'mug-story-crossroads', label: 'Story Crossroads Mug' }
        ]
      },
      {
        title: t('quad4Title'),
        ctaLabel: t('quad4Link'),
        ctaAttr: 'data-nav-quick="under10"',
        tiles: [
          { id: 'sticker-firelight', label: 'Firelight Sticker ($5.50)' },
          { id: 'sticker-the-hoshizora-ensemble', label: 'Hoshizora Sticker ($5.50)' },
          { id: 'sticker-storetrainer', label: 'StoreTrainer ST98 ($5.50)' },
          { id: 'album-1978-voyages-on-the-seto-inland-sea', label: 'Seto Inland Sea FLAC' }
        ]
      }
    ];

    return (
      '<div class="bento-quad-grid">' +
      quads
        .map(function (q) {
          const miniHtml = q.tiles
            .map(function (tile) {
              const p = findProductById(tile.id);
              if (!p) return '';
              return (
                '<button type="button" class="bento-mini-tile" data-open-prod="' +
                esc(p.id) +
                '">' +
                '<img src="' +
                esc(p.primaryImage) +
                '" alt="' +
                esc(p.name) +
                '" loading="lazy" />' +
                '<span class="bento-mini-caption">' +
                esc(tile.label) +
                '</span>' +
                '</button>'
              );
            })
            .filter(Boolean)
            .join('');

          return (
            '<section class="bento-quad-card">' +
            '<h2 class="bento-quad-title">' +
            esc(q.title) +
            '</h2>' +
            '<div class="bento-mini-grid">' +
            miniHtml +
            '</div>' +
            '<button type="button" class="bento-quad-cta" ' +
            q.ctaAttr +
            '>' +
            esc(q.ctaLabel) +
            '</button>' +
            '</section>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function renderCategoryMedallionsHtml() {
    const medallions = [
      {
        type: 'albums',
        label: t('typeAlbumsAll'),
        hint: '$12.00',
        prodId: 'album-2011-starfield-calibration'
      },
      {
        type: 'bundles',
        label: t('typeBundles'),
        hint: t('saveBadgePrefix') + ' 21–37%',
        prodId: 'bundle-the-freedom-era-collection'
      },
      {
        type: 'shirts',
        label: t('typeShirts'),
        hint: '$28.00',
        prodId: 'tee-the-stardust-engine'
      },
      {
        type: 'mousepads',
        label: t('typeMousepads'),
        hint: '$28.00',
        prodId: 'pad-silver-gauntlet-of-aethel'
      },
      {
        type: 'mugs',
        label: t('typeMugs') || t('typePhoneCases'),
        hint: '$18.00',
        prodId: 'mug-story-crossroads'
      },
      {
        type: 'stickers',
        label: t('typeStickers'),
        hint: '$5.50',
        prodId: 'sticker-firelight'
      }
    ];

    return (
      '<section class="retail-section-block">' +
      '<div class="retail-section-header">' +
      '<h2 class="retail-section-title">' +
      esc(t('medallionsHeading')) +
      '</h2>' +
      '</div>' +
      '<div class="medallion-row">' +
      medallions
        .map(function (m) {
          const p = findProductById(m.prodId);
          const imgUrl = (p && p.primaryImage) || '';
          return (
            '<button type="button" class="medallion-btn" data-nav-type="' +
            esc(m.type) +
            '">' +
            '<span class="medallion-ring">' +
            (imgUrl ? '<img src="' + esc(imgUrl) + '" alt="" loading="lazy" />' : '') +
            '</span>' +
            '<span class="medallion-label">' +
            esc(m.label) +
            '</span>' +
            '<span class="medallion-price-hint">' +
            esc(m.hint) +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '</section>'
    );
  }

  function renderSwimlaneSection({ id, title, sub, seeAllAttr, seeAllLabel, products }) {
    if (!products || products.length === 0) return '';
    return (
      '<section class="retail-section-block">' +
      '<div class="retail-section-header">' +
      '<div>' +
      '<h2 class="retail-section-title">' +
      esc(title) +
      '</h2>' +
      (sub ? '<p class="retail-section-sub">' + esc(sub) + '</p>' : '') +
      '</div>' +
      '<div class="swimlane-nav-group">' +
      '<button type="button" class="retail-see-all-btn" ' +
      seeAllAttr +
      '>' +
      esc(seeAllLabel || t('seeAllLink')) +
      '</button>' +
      '<button type="button" class="swimlane-scroll-btn" data-scroll-lane="' +
      esc(id) +
      '" data-scroll-dir="-1" aria-label="Scroll Left">&lsaquo;</button>' +
      '<button type="button" class="swimlane-scroll-btn" data-scroll-lane="' +
      esc(id) +
      '" data-scroll-dir="1" aria-label="Scroll Right">&rsaquo;</button>' +
      '</div>' +
      '</div>' +
      '<div class="swimlane-shell">' +
      '<div id="' +
      esc(id) +
      '" class="swimlane-track">' +
      products
        .map(function (p) {
          return renderRetailProductCard(p, false);
        })
        .join('') +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function renderBrandVisualCardHtml(b, pool) {
    const itemCount = pool.filter(function (p) {
      return p.boutique === b.slug;
    }).length;
    return (
      '<button type="button" class="brand-visual-card" style="--card-accent:' +
      esc(b.accentHex) +
      ';" data-select-boutique="' +
      esc(b.slug) +
      '">' +
      '<div class="brand-visual-banner" style="background-image:url(\'' +
      esc(b.heroUrl) +
      '\');">' +
      '<div class="brand-visual-emblem">' +
      '<img src="' +
      esc(b.logoUrl) +
      '" alt="" loading="lazy" />' +
      '</div>' +
      '</div>' +
      '<div class="brand-visual-body">' +
      '<div class="boutique-card-dept" style="color:' +
      esc(b.accentHex) +
      ';">' +
      esc(getDepartmentLabel(b.department)) +
      '</div>' +
      '<h3 class="boutique-card-title" style="color:#ffffff;margin-bottom:0.25rem;">' +
      esc(b.name) +
      '</h3>' +
      '<p class="boutique-card-tagline" style="color:#cbd5e1;">' +
      esc(b.tagline) +
      '</p>' +
      '<div class="boutique-card-meta" style="color:#94a3b8;">' +
      '<span>' +
      itemCount +
      ' ' +
      esc(t('itemsCountSuffix')) +
      '</span>' +
      '<span style="color:' +
      esc(b.accentHex) +
      ';">' +
      esc(t('officialStoreSuffix')) +
      ' &rarr;</span>' +
      '</div>' +
      '</div>' +
      '</button>'
    );
  }

  function renderRetailHomepage(heroMount, mount) {
    const pool = getActivePool();

    heroMount.innerHTML =
      '<div id="retail-hero-slot">' + buildHeroCarouselHtml() + '</div>' + renderBentoQuadGridHtml();

    // Shelf 1: Trending Across RaggieSoft (12 diverse bestsellers across 12 properties!)
    const trendingItems = pickProductsByIds(
      [
        'tee-the-stardust-engine',
        'album-2002-crimson-node',
        'pad-silver-gauntlet-of-aethel',
        'pad-cedar-run',
        'album-2000-guiding-stars',
        'pad-runebreaker',
        'mug-ocean-view-archives',
        'album-1983-carnaby-street',
        'sticker-storetrainer',
        'album-1978-voyages-on-the-seto-inland-sea',
        'mug-story-crossroads',
        'album-1996-a-symphony-of-snow'
      ],
      function () {
        return true;
      },
      12
    );

    // Shelf 2: Collector Multi-Album Bundles
    const bundleItems = pool.filter(function (p) {
      return p.productType === 'bundles';
    });

    // Shelf 4: Panoramic Desk Mats & Glossy Studio Mugs
    const deskTechItems = pickProductsByIds(
      [
        'pad-silver-gauntlet-of-aethel',
        'mug-story-crossroads',
        'pad-cedar-run',
        'mug-ocean-view-archives',
        'pad-mana-canvas',
        'mug-the-arctic-symphony-project',
        'pad-runebreaker',
        'pad-the-stardust-engine'
      ],
      function (p) {
        return (
          p.productType === 'mousepads' ||
          p.productType === 'mugs' ||
          p.productType === 'phone-cases'
        );
      },
      10
    );

    // Shelf 5: Under $10 Contour Die-Cut Vinyl Stickers
    const under10Items = pickProductsByIds(
      [
        'sticker-firelight',
        'sticker-the-hoshizora-ensemble',
        'sticker-storetrainer'
      ],
      function (p) {
        return Number(p.minPrice || 0) < 10;
      },
      12
    );

    const brandsSwimlaneHtml =
      '<section class="retail-section-block">' +
      '<div class="retail-section-header">' +
      '<div>' +
      '<h2 class="retail-section-title">' +
      esc(t('shelfBrandsTitle')) +
      '</h2>' +
      '<p class="retail-section-sub">' +
      esc(t('shelfBrandsSub')) +
      '</p>' +
      '</div>' +
      '<div class="swimlane-nav-group">' +
      '<button type="button" class="retail-see-all-btn" data-nav-quick="brands">' +
      esc(t('viewAllBrandsLink')) +
      '</button>' +
      '<button type="button" class="swimlane-scroll-btn" data-scroll-lane="lane-brands" data-scroll-dir="-1" aria-label="Scroll Left">&lsaquo;</button>' +
      '<button type="button" class="swimlane-scroll-btn" data-scroll-lane="lane-brands" data-scroll-dir="1" aria-label="Scroll Right">&rsaquo;</button>' +
      '</div>' +
      '</div>' +
      '<div id="lane-brands" class="brand-spotlight-track">' +
      (cfg.boutiques || [])
        .map(function (b) {
          return renderBrandVisualCardHtml(b, pool);
        })
        .join('') +
      '</div>' +
      '</section>';

    const trustBarHtml =
      '<section class="retail-trust-grid" aria-label="Storefront Guarantees">' +
      '<article class="retail-trust-card"><h3>' +
      esc(t('trust1Title')) +
      '</h3><p>' +
      esc(t('trust1Body')) +
      '</p></article>' +
      '<article class="retail-trust-card"><h3>' +
      esc(t('trust2Title')) +
      '</h3><p>' +
      esc(t('trust2Body')) +
      '</p></article>' +
      '<article class="retail-trust-card"><h3>' +
      esc(t('trust3Title')) +
      '</h3><p>' +
      esc(t('trust3Body')) +
      '</p></article>' +
      '<article class="retail-trust-card"><h3>' +
      esc(t('trust4Title')) +
      '</h3><p>' +
      esc(t('trust4Body')) +
      '</p></article>' +
      '</section>';

    mount.innerHTML =
      renderCategoryMedallionsHtml() +
      renderSwimlaneSection({
        id: 'lane-trending',
        title: t('shelfTrendingTitle'),
        sub: t('shelfTrendingSub'),
        seeAllAttr: 'data-nav-quick="all-items"',
        products: trendingItems
      }) +
      renderSwimlaneSection({
        id: 'lane-bundles',
        title: t('shelfDealsTitle'),
        sub: t('shelfDealsSub'),
        seeAllAttr: 'data-nav-quick="deals"',
        products: bundleItems
      }) +
      brandsSwimlaneHtml +
      renderSwimlaneSection({
        id: 'lane-desk-tech',
        title: t('shelfDeskTitle'),
        sub: t('shelfDeskSub'),
        seeAllAttr: 'data-nav-quick="desk-tech"',
        products: deskTechItems
      }) +
      renderSwimlaneSection({
        id: 'lane-under-10',
        title: t('shelfUnder10Title'),
        sub: t('shelfUnder10Sub'),
        seeAllAttr: 'data-nav-quick="under10"',
        products: under10Items
      }) +
      trustBarHtml;
  }

  /* --------------------------------------------------------------------------
   * 8. BRAND STORES DIRECTORY & FILTERED CATALOG / BOUTIQUE SUB-STORE VIEWS
   * -------------------------------------------------------------------------- */
  function renderBrandsDirectoryView(heroMount, mount) {
    const pool = getActivePool();
    const visibleBoutiques = (cfg.boutiques || []).filter(function (b) {
      return state.activeDepartment === 'all' || b.department === state.activeDepartment;
    });

    heroMount.innerHTML =
      '<nav class="breadcrumb-bar" aria-label="Breadcrumb">' +
      '<button type="button" class="breadcrumb-btn" data-reset-all>' +
      esc(t('breadcrumbStore')) +
      '</button>' +
      ' <span>&rsaquo;</span> <strong>' +
      esc(t('sectionBoutiquesTitle')) +
      '</strong>' +
      '</nav>' +
      '<div class="hero-card">' +
      '<span class="eyebrow">' +
      esc(t('heroAllEyebrow')) +
      '</span>' +
      '<h1 class="hero-title">' +
      esc(t('sectionBoutiquesTitle')) +
      '</h1>' +
      '<p class="hero-lead" style="margin-bottom:1.1rem;">' +
      esc(t('sectionBoutiquesSub')) +
      '</p>' +
      '<div class="pill-group">' +
      ['all', 'music', 'worlds', 'games-and-studio']
        .map(function (dSlug) {
          const count = (cfg.boutiques || []).filter(function (b) {
            return dSlug === 'all' || b.department === dSlug;
          }).length;
          return (
            '<button type="button" class="filter-pill" data-brands-dept="' +
            esc(dSlug) +
            '" aria-pressed="' +
            (state.activeDepartment === dSlug) +
            '">' +
            esc(getDepartmentLabel(dSlug)) +
            ' (' +
            count +
            ')</button>'
          );
        })
        .join('') +
      '</div>' +
      '</div>';

    mount.innerHTML =
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(285px,1fr));gap:1.15rem;">' +
      visibleBoutiques
        .map(function (b) {
          return renderBrandVisualCardHtml(b, pool);
        })
        .join('') +
      '</div>';
  }

  function renderCatalogResultsView(heroMount, mount) {
    const pool = getActivePool();
    const activeB = state.activeBoutique !== 'all' ? boutiqueMap[state.activeBoutique] : null;

    const crumbs = [
      '<button type="button" class="breadcrumb-btn" data-reset-all>' +
        esc(t('breadcrumbStore')) +
        '</button>'
    ];
    if (activeB) {
      crumbs.push(
        '<span>&rsaquo;</span><button type="button" class="breadcrumb-btn" data-select-dept="' +
          esc(activeB.department) +
          '">' +
          esc(getDepartmentLabel(activeB.department)) +
          '</button>'
      );
      crumbs.push('<span>&rsaquo;</span><strong>' + esc(activeB.name) + '</strong>');
    } else if (state.activeDepartment !== 'all') {
      crumbs.push(
        '<span>&rsaquo;</span><strong>' +
          esc(getDepartmentLabel(state.activeDepartment)) +
          '</strong>'
      );
    }
    if (state.under10Only) {
      crumbs.push('<span>&rsaquo;</span><strong>' + esc(t('subnavUnder10')) + '</strong>');
    } else if (state.activeType !== 'all') {
      const matchedType = getTypeDefinitions().find(function (td) {
        return td.slug === state.activeType;
      });
      if (matchedType) {
        crumbs.push('<span>&rsaquo;</span><strong>' + esc(matchedType.label) + '</strong>');
      }
    }
    if (state.searchQuery) {
      crumbs.push(
        '<span>&rsaquo;</span><strong>' +
          esc(t('searchForPrefix') + ' "' + state.searchQuery + '"') +
          '</strong>'
      );
    }
    const breadcrumbHtml =
      '<nav class="breadcrumb-bar" aria-label="Breadcrumb">' + crumbs.join(' ') + '</nav>';

    if (activeB) {
      heroMount.innerHTML =
        breadcrumbHtml +
        '<div class="boutique-hero-banner">' +
        '<div class="boutique-hero-bg" style="background-image:url(\'' +
        esc(activeB.heroUrl) +
        '\');"></div>' +
        '<div class="boutique-hero-gradient"></div>' +
        '<div class="boutique-hero-inner">' +
        '<div class="boutique-hero-emblem-box">' +
        '<img src="' +
        esc(activeB.logoUrl) +
        '" alt="' +
        esc(activeB.name) +
        '" />' +
        '</div>' +
        '<div class="boutique-hero-copy">' +
        '<span class="eyebrow" style="color:' +
        esc(activeB.accentHex) +
        ';">' +
        esc(getDepartmentLabel(activeB.department)) +
        ' &bull; ' +
        esc(t('officialStoreSuffix')) +
        '</span>' +
        '<h1 class="hero-title" style="color:#ffffff;margin-bottom:0.35rem;">' +
        esc(activeB.name) +
        '</h1>' +
        '<p style="margin:0 0 0.55rem;font-weight:700;color:#e2e8f0;font-size:0.95rem;">' +
        esc(activeB.tagline) +
        '</p>' +
        '<p style="margin:0 0 1.15rem;color:#cbd5e1;max-width:700px;font-size:0.94rem;">' +
        esc(activeB.summary) +
        '</p>' +
        '<div class="btn-row">' +
        '<button type="button" class="btn" style="background:#1e293b;color:#f8fafc;border-color:#475569;" data-reset-all>' +
        esc(t('backToAllStores')) +
        '</button>' +
        (activeB.sisterUrl
          ? '<a href="' +
            esc(activeB.sisterUrl) +
            '" target="_blank" rel="noopener noreferrer" class="btn" style="background:rgba(15,23,42,0.8);color:#f8fafc;border-color:' +
            esc(activeB.accentHex) +
            ';">' +
            esc(t('visitSisterSite')) +
            '</a>'
          : '') +
        (activeB.department === 'music'
          ? '<a href="https://music.raggiesoft.com/' +
            (activeB.slug === 'engine-room-records' ? '' : esc(activeB.slug)) +
            '" target="_blank" rel="noopener noreferrer" class="btn" style="background:rgba(15,23,42,0.8);color:#7dd3fc;border-color:#334155;">' +
            esc(t('navListeningRoom')) +
            '</a>'
          : '') +
        '</div>' +
        '</div>' +
        '</div>' +
        '</div>';
    } else {
      heroMount.innerHTML = breadcrumbHtml;
    }

    const scopePool = pool.filter(function (p) {
      if (activeB) return p.boutique === activeB.slug;
      if (state.activeDepartment !== 'all') return p.department === state.activeDepartment;
      return true;
    });

    const typePills = getTypeDefinitions()
      .map(function (td) {
        const count = scopePool.filter(function (p) {
          if (state.under10Only && Number(p.minPrice || 0) >= 10) return false;
          return matchesTypeFilter(p, td.slug);
        }).length;
        if (td.slug !== 'all' && count === 0) return '';
        return (
          '<button type="button" class="filter-pill" data-select-type="' +
          esc(td.slug) +
          '" aria-pressed="' +
          (state.activeType === td.slug && !state.under10Only) +
          '">' +
          esc(td.label) +
          ' (' +
          count +
          ')</button>'
        );
      })
      .filter(Boolean)
      .join('');

    let displayList = getFilteredProducts();
    if (
      displayList.length === 0 &&
      scopePool.length > 0 &&
      state.activeType !== 'all' &&
      !state.searchQuery
    ) {
      state.activeType = 'all';
      displayList = getFilteredProducts();
    }

    const toolbarHtml =
      '<div class="results-toolbar">' +
      '<div style="font-size:0.9rem;font-weight:700;">' +
      esc(t('resultsShowing')) +
      ' <strong>' +
      displayList.length +
      '</strong> ' +
      esc(t('itemsCountSuffix')) +
      (state.searchQuery ? ' — &ldquo;' + esc(state.searchQuery) + '&rdquo;' : '') +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:0.6rem;">' +
      '<label for="catalog-sort-select" style="font-size:0.84rem;font-weight:700;color:var(--text-secondary);">' +
      esc(t('sortLabel')) +
      '</label>' +
      '<select id="catalog-sort-select" class="sort-select">' +
      '<option value="featured"' +
      (state.sortBy === 'featured' ? ' selected' : '') +
      '>' +
      esc(t('sortFeatured')) +
      '</option>' +
      '<option value="price-asc"' +
      (state.sortBy === 'price-asc' ? ' selected' : '') +
      '>' +
      esc(t('sortPriceAsc')) +
      '</option>' +
      '<option value="price-desc"' +
      (state.sortBy === 'price-desc' ? ' selected' : '') +
      '>' +
      esc(t('sortPriceDesc')) +
      '</option>' +
      '<option value="name-asc"' +
      (state.sortBy === 'name-asc' ? ' selected' : '') +
      '>' +
      esc(t('sortNameAsc')) +
      '</option>' +
      '</select>' +
      '</div>' +
      '</div>';

    const cardsHtml =
      displayList.length > 0
        ? '<div class="product-grid">' +
          displayList
            .map(function (prod) {
              return renderRetailProductCard(prod, Boolean(activeB));
            })
            .join('') +
          '</div>'
        : '<div class="hero-card" style="text-align:center;">' +
          '<h3 style="margin:0 0 0.5rem;">No matching items found</h3>' +
          '<button type="button" class="btn btn-primary" data-reset-all>' +
          esc(t('backToAllStores')) +
          '</button>' +
          '</div>';

    mount.innerHTML =
      '<div class="filter-bar"><div class="pill-group">' +
      typePills +
      '</div></div>' +
      toolbarHtml +
      cardsHtml;
  }

  function renderAll() {
    applyLocaleToDocumentChrome();
    updateBrandedHeaderChrome();
    renderRetailSubbar();
    renderStorefrontCatalog();
    updateBagBadge();
    syncHeroAutoTimer();
  }

  function renderStorefrontCatalog() {
    const comingSoonEl = document.getElementById('store-coming-soon-view');
    const liveCatalogEl = document.getElementById('store-live-catalog-view');
    const previewRibbonEl = document.getElementById('store-preview-ribbon');
    const bagButtons = document.querySelectorAll('[data-open-bag]');

    if (!comingSoonEl && !liveCatalogEl) {
      if (previewRibbonEl) {
        previewRibbonEl.hidden = !state.isPreviewUnlocked || Boolean(cfg.publicLive);
      }
      bagButtons.forEach(function (b) {
        b.hidden = !state.isPreviewUnlocked;
      });
      return;
    }

    if (!state.isPreviewUnlocked) {
      comingSoonEl.hidden = false;
      liveCatalogEl.hidden = true;
      if (previewRibbonEl) previewRibbonEl.hidden = true;
      bagButtons.forEach(function (b) {
        b.hidden = true;
      });
      return;
    }

    comingSoonEl.hidden = true;
    liveCatalogEl.hidden = false;
    bagButtons.forEach(function (b) {
      b.hidden = false;
    });

    if (previewRibbonEl) {
      previewRibbonEl.hidden = Boolean(cfg.publicLive);
      const ribbonText = document.getElementById('preview-mode-desc');
      if (ribbonText) {
        ribbonText.textContent =
          state.catalogSource === 'showcase' ? t('previewRibbonShowcase') : t('previewRibbonLiveFw');
      }
      const toggleModeBtn = document.getElementById('preview-toggle-source-btn');
      if (toggleModeBtn) {
        toggleModeBtn.textContent =
          state.catalogSource === 'showcase' ? t('btnShowLiveFw') : t('btnShowShowcase');
      }
    }

    const heroMount = document.getElementById('dynamic-hero-mount');
    const mount = document.getElementById('dynamic-catalog-mount');
    if (!mount || !heroMount) return;

    const pool = getActivePool();
    if (pool.length === 0) {
      heroMount.innerHTML = '';
      mount.innerHTML =
        '<div class="hero-card">' +
        '<span class="eyebrow">Fourthwall Clean Slate Verified</span>' +
        '<h2 style="margin:0 0 0.6rem;font-size:1.45rem;">0 Active Products Currently Published in Fourthwall</h2>' +
        '<p style="margin:0 0 1.1rem;color:var(--text-secondary);max-width:700px;">' +
        'Your Fourthwall account is clean and ready. Switch back to the Retail Preview Catalog below to explore the storefront homepage and all 17 branded boutiques before we publish items via Fourthwall&rsquo;s Open API.' +
        '</p>' +
        '<div class="btn-row">' +
        '<button type="button" class="btn btn-primary" data-action="toggle-catalog-source">' +
        esc(t('btnShowShowcase')) +
        '</button>' +
        '<button type="button" class="btn" data-action="refresh-fw-api">Re-Check Fourthwall API</button>' +
        '</div>' +
        '</div>';
      return;
    }

    if (state.viewMode === 'home') {
      renderRetailHomepage(heroMount, mount);
    } else if (state.viewMode === 'brands') {
      renderBrandsDirectoryView(heroMount, mount);
    } else {
      renderCatalogResultsView(heroMount, mount);
    }
  }

  /* --------------------------------------------------------------------------
   * 9. PRODUCT DETAIL MODAL & SHOPPING BAG DRAWER
   * -------------------------------------------------------------------------- */
  function openProductDetail(prod) {
    if (!prod) return;
    state.selectedProduct = prod;
    state.selectedVariantId = (prod.variants && prod.variants[0] && prod.variants[0].id) || '';
    const backdrop = document.getElementById('product-detail-backdrop');
    const container = document.getElementById('product-detail-content');
    if (!backdrop || !container) return;

    const bInfo = boutiqueMap[prod.boutique];
    const variantSelectHtml =
      prod.variants && prod.variants.length > 1
        ? '<div style="margin:0.85rem 0;">' +
          '<label for="variant-picker-select" style="display:block;font-size:0.82rem;font-weight:700;margin-bottom:0.35rem;">' +
          esc(t('selectOptionLabel')) +
          '</label>' +
          '<select id="variant-picker-select" style="width:100%;padding:0.6rem;border-radius:0.55rem;border:1px solid var(--border-strong);background:var(--bg-elevated);color:var(--text-primary);font-size:0.92rem;">' +
          prod.variants
            .map(function (v) {
              const cleanName = String(v.name || '').replace(
                /\s*[—–-]\s*\$\d+(?:\.\d{2})?(?:\s*[A-Z]{3})?\s*$/,
                ''
              );
              return (
                '<option value="' +
                esc(v.id) +
                '">' +
                esc(cleanName) +
                ' — ' +
                esc(formatMoney(v.price, v.currency)) +
                '</option>'
              );
            })
            .join('') +
          '</select>' +
          '</div>'
        : '';

    container.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;margin-bottom:1rem;">' +
      '<div>' +
      '<span class="eyebrow" style="margin:0;color:' +
      esc((bInfo && bInfo.accentHex) || 'var(--brand-amber)') +
      ';">' +
      esc((bInfo && bInfo.name) || 'RaggieSoft') +
      ' &bull; ' +
      esc(prod.badgeLabel || 'Official') +
      '</span>' +
      '<h2 style="margin:0.2rem 0 0;font-size:1.45rem;">' +
      esc(prod.name) +
      '</h2>' +
      '</div>' +
      '<button type="button" class="btn" data-close-detail>&times; ' +
      esc(t('btnClose')) +
      '</button>' +
      '</div>' +
      '<div class="detail-layout">' +
      '<div>' +
      (prod.primaryImage
        ? '<img src="' +
          esc(prod.primaryImage) +
          '" alt="' +
          esc(prod.name) +
          '" style="width:100%;border-radius:0.75rem;border:1px solid var(--border-subtle);" />'
        : '') +
      '<p id="detail-active-price" style="font-size:1.25rem;font-weight:800;color:var(--brand-emerald);margin:0.85rem 0 0.65rem;">' +
      esc(
        formatMoney(
          (prod.variants && prod.variants[0] && prod.variants[0].price) || prod.minPrice,
          prod.currency
        )
      ) +
      (prod.compareAtMin
        ? ' <span class="price-compare-strike">' +
          esc(formatMoney(prod.compareAtMin, prod.currency)) +
          '</span>'
        : '') +
      '</p>' +
      variantSelectHtml +
      '<button type="button" class="btn btn-primary" style="width:100%;" data-detail-add-bag>' +
      esc(t('btnAddToBag')) +
      '</button>' +
      (bInfo && (state.viewMode !== 'catalog' || state.activeBoutique !== bInfo.slug)
        ? '<button type="button" class="btn" style="width:100%;margin-top:0.5rem;" data-jump-boutique="' +
          esc(bInfo.slug) +
          '">' +
          esc(bInfo.name + ' • ' + t('officialStoreSuffix')) +
          ' &rarr;</button>'
        : '') +
      (prod.isSampleBlueprint
        ? '<p style="font-size:0.78rem;color:var(--text-muted);margin:0.65rem 0 0;line-height:1.4;">' +
          esc(t('previewItemNotice')) +
          '</p>'
        : '') +
      '</div>' +
      '<div class="detail-description" style="margin-top:0;border-top:0;padding-top:0;">' +
      (prod.descriptionHtml || '') +
      '</div>' +
      '</div>';

    backdrop.hidden = false;
  }

  function closeProductDetail() {
    const backdrop = document.getElementById('product-detail-backdrop');
    if (backdrop) backdrop.hidden = true;
    state.selectedProduct = null;
  }

  function openCartDrawer() {
    renderCartDrawer();
    const drawerBackdrop = document.getElementById('cart-drawer-backdrop');
    if (drawerBackdrop) drawerBackdrop.hidden = false;
  }

  function closeCartDrawer() {
    const drawerBackdrop = document.getElementById('cart-drawer-backdrop');
    if (drawerBackdrop) drawerBackdrop.hidden = true;
  }

  function renderCartDrawer() {
    const listEl = document.getElementById('cart-items-mount');
    const footerEl = document.getElementById('cart-footer-mount');
    if (!listEl || !footerEl) return;

    const liveItems = getLiveCartItems();
    const previewItems = state.previewBag;

    if (liveItems.length === 0 && previewItems.length === 0) {
      listEl.innerHTML =
        '<div style="text-align:center;padding:2.5rem 1rem;color:var(--text-muted);">' +
        '<p style="font-weight:700;color:var(--text-primary);margin:0 0 0.4rem;">' +
        esc(t('bagEmptyTitle')) +
        '</p>' +
        '<p style="font-size:0.88rem;margin:0;">' +
        esc(t('bagEmptySub')) +
        '</p>' +
        '</div>';
      footerEl.innerHTML =
        '<p style="font-size:0.78rem;color:var(--text-muted);margin:0;">' +
        esc(t('bagMorNote')) +
        '</p>';
      return;
    }

    let subtotal = 0;
    let currency = 'USD';
    const rowsHtml = [];

    previewItems.forEach(function (item) {
      subtotal += item.price * item.quantity;
      rowsHtml.push(
        '<div class="cart-item">' +
          (item.image ? '<img src="' + esc(item.image) + '" alt="' + esc(item.title) + '" />' : '') +
          '<div style="flex:1;min-width:0;">' +
          '<div style="font-weight:700;font-size:0.88rem;line-height:1.3;">' +
          esc(item.title) +
          '</div>' +
          '<div style="font-size:0.76rem;color:var(--text-muted);">' +
          esc(item.variantName) +
          '</div>' +
          '<div style="font-weight:800;font-size:0.86rem;color:var(--brand-emerald);margin-top:0.2rem;">' +
          esc(formatMoney(item.price * item.quantity, item.currency)) +
          '</div>' +
          '<div class="qty-controls">' +
          '<button type="button" class="qty-btn" data-prev-qty-key="' +
          esc(item.key) +
          '" data-prev-qty-next="' +
          (item.quantity - 1) +
          '">&minus;</button>' +
          '<span style="font-size:0.85rem;font-weight:700;min-width:1.4rem;text-align:center;">' +
          item.quantity +
          '</span>' +
          '<button type="button" class="qty-btn" data-prev-qty-key="' +
          esc(item.key) +
          '" data-prev-qty-next="' +
          (item.quantity + 1) +
          '">+</button>' +
          '</div>' +
          '</div>' +
          '</div>'
      );
    });

    liveItems.forEach(function (item) {
      const v = item.variant || {};
      const qty = Number(item.quantity || 1);
      const unit = Number((v.unitPrice && v.unitPrice.value) || 0);
      currency = String((v.unitPrice && v.unitPrice.currency) || currency);
      subtotal += unit * qty;
      const img =
        (v.images && v.images[0] && v.images[0].url) ||
        (v.product && v.product.images && v.product.images[0] && v.product.images[0].url) ||
        '';
      const title = (v.product && v.product.name) || v.name || 'Item';
      rowsHtml.push(
        '<div class="cart-item">' +
          (img ? '<img src="' + esc(img) + '" alt="' + esc(title) + '" />' : '') +
          '<div style="flex:1;min-width:0;">' +
          '<div style="font-weight:700;font-size:0.88rem;line-height:1.3;">' +
          esc(title) +
          '</div>' +
          '<div style="font-weight:800;font-size:0.86rem;color:var(--brand-emerald);margin-top:0.2rem;">' +
          esc(formatMoney(unit * qty, currency)) +
          '</div>' +
          '<div class="qty-controls">' +
          '<button type="button" class="qty-btn" data-qty-var="' +
          esc(v.id) +
          '" data-qty-next="' +
          (qty - 1) +
          '">&minus;</button>' +
          '<span style="font-size:0.85rem;font-weight:700;min-width:1.4rem;text-align:center;">' +
          qty +
          '</span>' +
          '<button type="button" class="qty-btn" data-qty-var="' +
          esc(v.id) +
          '" data-qty-next="' +
          (qty + 1) +
          '">+</button>' +
          '</div>' +
          '</div>' +
          '</div>'
      );
    });

    listEl.innerHTML = rowsHtml.join('');

    const hasLiveCheckout = liveItems.length > 0 && state.liveCart && state.liveCart.id;
    let activeBundlePromo = null;
    if (hasLiveCheckout) {
      const bagVariantSet = {};
      liveItems.forEach(function (it) {
        if (it.variant && it.variant.id && Number(it.quantity || 0) > 0) {
          bagVariantSet[it.variant.id] = true;
        }
      });
      const pool = getActivePool();
      for (let i = 0; i < pool.length; i++) {
        const cand = pool[i];
        if (
          cand.productType === 'bundles' &&
          cand.bundlePromoCode &&
          Array.isArray(cand.bundleVariantIds) &&
          cand.bundleVariantIds.length > 0 &&
          cand.bundleVariantIds.every(function (vid) {
            return Boolean(bagVariantSet[vid]);
          })
        ) {
          if (
            !activeBundlePromo ||
            Number(cand.bundleDiscountUsd || 0) > Number(activeBundlePromo.bundleDiscountUsd || 0)
          ) {
            activeBundlePromo = cand;
          }
        }
      }
    }

    const promoDiscount = activeBundlePromo ? Number(activeBundlePromo.bundleDiscountUsd || 0) : 0;
    const displaySubtotal = Math.max(0, subtotal - promoDiscount);

    const checkoutUrl = hasLiveCheckout
      ? 'https://' +
        (cfg.checkoutDomain || 'raggiesoft-shop.fourthwall.com') +
        '/cart/checkout?cartId=' +
        encodeURIComponent(state.liveCart.id) +
        '&currency=' +
        encodeURIComponent(currency) +
        (activeBundlePromo
          ? '&coupon=' + encodeURIComponent(activeBundlePromo.bundlePromoCode)
          : '')
      : '';

    footerEl.innerHTML =
      (activeBundlePromo
        ? '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.45rem;padding:0.45rem 0.6rem;border-radius:0.5rem;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.4);font-size:0.8rem;">' +
          '<span style="font-weight:700;color:#6ee7b7;">Bundle Promo (<code>' +
          esc(activeBundlePromo.bundlePromoCode) +
          '</code>)</span>' +
          '<span style="font-weight:800;color:#6ee7b7;">&minus;' +
          esc(formatMoney(promoDiscount, currency)) +
          '</span>' +
          '</div>'
        : '') +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">' +
      '<span style="font-weight:700;">' +
      esc(t('bagSubtotal')) +
      '</span>' +
      '<span style="font-size:1.15rem;font-weight:800;color:var(--brand-emerald);">' +
      esc(formatMoney(displaySubtotal, currency)) +
      '</span>' +
      '</div>' +
      (hasLiveCheckout
        ? '<a href="' +
          esc(checkoutUrl) +
          '" class="btn btn-primary" style="width:100%;">' +
          esc(t('bagCheckoutLive')) +
          '</a>'
        : '<button type="button" class="btn btn-primary" style="width:100%;" data-preview-checkout-alert>' +
          esc(t('bagCheckoutPreview')) +
          '</button>') +
      (previewItems.length > 0
        ? '<button type="button" class="btn" style="width:100%;margin-top:0.5rem;min-height:36px;padding:0.35rem;" data-clear-preview-bag>' +
          esc(t('bagClear')) +
          '</button>'
        : '') +
      '<p style="font-size:0.75rem;color:var(--text-muted);margin:0.65rem 0 0;line-height:1.4;">' +
      esc(t('bagMorNote')) +
      '</p>';
  }

  /* --------------------------------------------------------------------------
   * 10. EVENT DELEGATION & BOOTSTRAP
   * -------------------------------------------------------------------------- */
  function navigateFromSupportIfNeeded(queryString) {
    if (document.getElementById('store-live-catalog-view')) return false;
    window.location.assign('/?preview=1' + (queryString ? '&' + queryString : ''));
    return true;
  }

  function attachDelegates() {
    document.addEventListener('submit', function (e) {
      const form = e.target instanceof Element ? e.target.closest('#retail-omnibox-form') : null;
      if (!form) return;
      e.preventDefault();
      const inputEl = document.getElementById('omnibox-search-input');
      const deptSel = document.getElementById('omnibox-dept-select');
      const q = inputEl ? inputEl.value.trim() : '';
      const dept = deptSel ? deptSel.value : 'all';

      if (
        navigateFromSupportIfNeeded(
          'view=catalog&dept=' + encodeURIComponent(dept) + (q ? '&q=' + encodeURIComponent(q) : '')
        )
      ) {
        return;
      }

      state.viewMode = 'catalog';
      state.activeBoutique = 'all';
      state.activeDepartment = dept;
      state.activeType = 'all';
      state.under10Only = false;
      state.searchQuery = q;
      pushUrlFilterState();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.addEventListener('change', function (e) {
      const sortSel =
        e.target instanceof HTMLSelectElement && e.target.id === 'catalog-sort-select'
          ? e.target
          : null;
      if (sortSel) {
        state.sortBy = sortSel.value || 'featured';
        renderStorefrontCatalog();
        return;
      }

      const varSel =
        e.target instanceof HTMLSelectElement && e.target.id === 'variant-picker-select'
          ? e.target
          : null;
      if (varSel && state.selectedProduct) {
        state.selectedVariantId = varSel.value;
        const chosen = (state.selectedProduct.variants || []).find(function (v) {
          return v.id === varSel.value;
        });
        const priceEl = document.getElementById('detail-active-price');
        if (chosen && priceEl) {
          priceEl.textContent = formatMoney(chosen.price, chosen.currency);
        }
      }
    });

    document.addEventListener('click', function (e) {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;

      if (target.closest('[data-exit-preview]')) {
        e.preventDefault();
        exitPreviewMode();
        return;
      }

      if (target.closest('[data-action="toggle-catalog-source"]')) {
        e.preventDefault();
        state.catalogSource = state.catalogSource === 'showcase' ? 'live' : 'showcase';
        renderAll();
        return;
      }

      if (target.closest('[data-action="refresh-fw-api"]')) {
        e.preventDefault();
        refreshLiveFourthwallCatalog();
        return;
      }

      // Hero Spotlight Carousel Dots & Arrows
      const heroDot = target.closest('[data-hero-dot]');
      if (heroDot) {
        e.preventDefault();
        state.heroSlideIndex = Number.parseInt(heroDot.getAttribute('data-hero-dot') || '0', 10);
        renderHeroCarouselInPlace();
        return;
      }

      const heroStep = target.closest('[data-hero-step]');
      if (heroStep) {
        e.preventDefault();
        const delta = Number.parseInt(heroStep.getAttribute('data-hero-step') || '1', 10);
        state.heroSlideIndex = (state.heroSlideIndex + delta + 4) % 4;
        renderHeroCarouselInPlace();
        return;
      }

      // Horizontal Swimlane Scroll Buttons (`‹` / `›`)
      const laneScrollBtn = target.closest('[data-scroll-lane]');
      if (laneScrollBtn) {
        e.preventDefault();
        const laneId = laneScrollBtn.getAttribute('data-scroll-lane') || '';
        const dir = Number.parseInt(laneScrollBtn.getAttribute('data-scroll-dir') || '1', 10);
        const laneEl = document.getElementById(laneId);
        if (laneEl) {
          laneEl.scrollBy({ left: dir * Math.max(laneEl.clientWidth * 0.78, 480), behavior: 'smooth' });
        }
        return;
      }

      if (target.closest('[data-reset-all]')) {
        if (!document.getElementById('store-live-catalog-view')) return;
        e.preventDefault();
        resetToRetailHome();
        return;
      }

      // Quick Sub-Nav & Bento / Medallion Shortcuts
      const quickBtn = target.closest('[data-nav-quick]');
      if (quickBtn) {
        e.preventDefault();
        const mode = quickBtn.getAttribute('data-nav-quick') || '';
        if (navigateFromSupportIfNeeded('view=' + (mode === 'brands' ? 'brands' : 'catalog'))) {
          return;
        }
        state.activeBoutique = 'all';
        state.activeDepartment = 'all';
        state.searchQuery = '';
        state.under10Only = false;
        state.activeType = 'all';

        if (mode === 'brands') {
          state.viewMode = 'brands';
        } else if (mode === 'deals') {
          state.viewMode = 'catalog';
          state.activeType = 'bundles';
        } else if (mode === 'shirts') {
          state.viewMode = 'catalog';
          state.activeType = 'shirts';
        } else if (mode === 'desk-tech') {
          state.viewMode = 'catalog';
          state.activeType = 'desk-tech';
        } else if (mode === 'under10') {
          state.viewMode = 'catalog';
          state.under10Only = true;
        } else {
          state.viewMode = 'catalog';
        }
        pushUrlFilterState();
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const navTypeBtn = target.closest('[data-nav-type]');
      if (navTypeBtn) {
        e.preventDefault();
        const tSlug = navTypeBtn.getAttribute('data-nav-type') || 'all';
        if (navigateFromSupportIfNeeded('view=catalog&type=' + encodeURIComponent(tSlug))) return;
        state.viewMode = 'catalog';
        state.activeBoutique = 'all';
        state.activeDepartment = 'all';
        state.under10Only = false;
        state.searchQuery = '';
        state.activeType = tSlug;
        pushUrlFilterState();
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const brandsDeptBtn = target.closest('[data-brands-dept]');
      if (brandsDeptBtn) {
        e.preventDefault();
        state.viewMode = 'brands';
        state.activeDepartment = brandsDeptBtn.getAttribute('data-brands-dept') || 'all';
        pushUrlFilterState();
        renderAll();
        return;
      }

      const deptBtn = target.closest('[data-select-dept]');
      if (deptBtn) {
        e.preventDefault();
        const nextDept = deptBtn.getAttribute('data-select-dept') || 'all';
        if (navigateFromSupportIfNeeded('view=catalog&dept=' + encodeURIComponent(nextDept))) return;
        state.viewMode = 'catalog';
        state.activeBoutique = 'all';
        state.activeDepartment = nextDept;
        state.activeType = 'all';
        state.under10Only = false;
        state.searchQuery = '';
        pushUrlFilterState();
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const boutBtn = target.closest('[data-select-boutique], [data-jump-boutique]');
      if (boutBtn) {
        e.preventDefault();
        const bSlug =
          boutBtn.getAttribute('data-select-boutique') ||
          boutBtn.getAttribute('data-jump-boutique') ||
          'all';
        if (navigateFromSupportIfNeeded('boutique=' + encodeURIComponent(bSlug))) return;
        closeProductDetail();
        state.viewMode = 'catalog';
        state.activeBoutique = bSlug;
        state.activeType = 'all';
        state.under10Only = false;
        state.searchQuery = '';
        pushUrlFilterState();
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const typeBtn = target.closest('[data-select-type]');
      if (typeBtn) {
        e.preventDefault();
        state.viewMode = 'catalog';
        state.under10Only = false;
        state.activeType = typeBtn.getAttribute('data-select-type') || 'all';
        pushUrlFilterState();
        renderAll();
        return;
      }

      // Open Product Quick View Modal by ID (works from Hero, Bento, Swimlanes & Grid!)
      const openProdEl = target.closest('[data-open-prod]');
      if (openProdEl) {
        e.preventDefault();
        const prod = findProductById(openProdEl.getAttribute('data-open-prod') || '');
        if (prod) openProductDetail(prod);
        return;
      }

      if (target.closest('[data-close-detail]') || target.id === 'product-detail-backdrop') {
        closeProductDetail();
        return;
      }

      const quickAddEl = target.closest('[data-quick-add-id]');
      if (quickAddEl) {
        e.preventDefault();
        const prod = findProductById(quickAddEl.getAttribute('data-quick-add-id') || '');
        if (prod) {
          const firstVar = prod.variants && prod.variants[0] ? prod.variants[0] : null;
          if (prod.isSampleBlueprint) {
            addPreviewItemToBag(prod, firstVar ? firstVar.id : '');
          } else if (Array.isArray(prod.bundleVariantIds) && prod.bundleVariantIds.length > 0) {
            addLiveVariantsBatchToBag(prod.bundleVariantIds);
          } else if (firstVar && Array.isArray(firstVar.partVariantIds) && firstVar.partVariantIds.length > 1) {
            addLiveVariantsBatchToBag(firstVar.partVariantIds);
          } else if (firstVar) {
            addLiveVariantToBag(firstVar.id, 1);
          }
        }
        return;
      }

      if (target.closest('[data-detail-add-bag]') && state.selectedProduct) {
        const prod = state.selectedProduct;
        const sel = document.getElementById('variant-picker-select');
        const vid = sel ? sel.value : state.selectedVariantId;
        const chosenVar = Array.isArray(prod.variants)
          ? prod.variants.find(function (v) {
              return v.id === vid;
            })
          : null;
        closeProductDetail();
        if (prod.isSampleBlueprint) {
          addPreviewItemToBag(prod, vid);
        } else if (Array.isArray(prod.bundleVariantIds) && prod.bundleVariantIds.length > 0) {
          addLiveVariantsBatchToBag(prod.bundleVariantIds);
        } else if (chosenVar && Array.isArray(chosenVar.partVariantIds) && chosenVar.partVariantIds.length > 1) {
          addLiveVariantsBatchToBag(chosenVar.partVariantIds);
        } else {
          addLiveVariantToBag(vid, 1);
        }
        return;
      }

      if (target.closest('[data-open-bag]')) {
        openCartDrawer();
        return;
      }

      if (target.closest('[data-close-bag]') || target.id === 'cart-drawer-backdrop') {
        closeCartDrawer();
        return;
      }

      const prevQty = target.closest('[data-prev-qty-key]');
      if (prevQty) {
        changePreviewBagQty(
          prevQty.getAttribute('data-prev-qty-key') || '',
          Number.parseInt(prevQty.getAttribute('data-prev-qty-next') || '0', 10)
        );
        return;
      }

      if (target.closest('[data-clear-preview-bag]')) {
        state.previewBag = [];
        savePreviewBag();
        updateBagBadge();
        renderCartDrawer();
        return;
      }

      if (target.closest('[data-preview-checkout-alert]')) {
        window.alert(
          'Preview Checkout Ready: Once you approve these items and we publish them via Fourthwall’s Open API, this button hands your Shopping Bag directly to Fourthwall’s encrypted Merchant-of-Record checkout!'
        );
        return;
      }

      const qtyBtn = target.closest('[data-qty-var]');
      if (qtyBtn) {
        changeLiveBagQuantity(
          qtyBtn.getAttribute('data-qty-var') || '',
          Number.parseInt(qtyBtn.getAttribute('data-qty-next') || '0', 10)
        );
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeProductDetail();
        closeCartDrawer();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initMobileHeader();
    attachDelegates();
    state.locale = detectActiveLocale();
    readRouteFiltersFromUrl();
    state.isPreviewUnlocked = resolvePreviewUnlockState();
    loadPreviewBag();
    renderAll();
    if (state.isPreviewUnlocked) {
      loadExistingLiveCart();
      if (!cfg.initialProducts || cfg.initialProducts.length === 0) {
        refreshLiveFourthwallCatalog();
      }
    }
  });
})();
