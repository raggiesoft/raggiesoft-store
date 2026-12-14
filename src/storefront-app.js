/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/src/storefront-app.js
 * Property: https://store.raggiesoft.com (9-Locale, 17-Boutique Storefront)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The zero-dependency Vanilla ES2022 browser controller for `store.raggiesoft.com`:
 *     1. 9-Language Live Sync (`rs_valdaura_locale` cookie + `rs:locale-change`):
 *        Clicking any flag in the top RaggieSoft Network Bar translates the
 *        entire storefront, header, boutiques, filters, modal, support view,
 *        and Shopping Bag drawer instantaneously without losing state!
 *     2. Branded Artist & Universe Boutique Headers (17 Sub-Stores):
 *        Entering any band, book saga, or game boutique swaps the top site
 *        header to that property's official transparent emblem, title, and
 *        accent color—making it feel like that artist or saga's own store!
 *     3. Multi-Dimensional Navigation:
 *        Supports `Store -> Department -> Boutique -> Merchandise Type` drill-down
 *        AND cross-cutting `Collections` (`Albums .wav`, `Digital Albums`,
 *        `Era Bundles`, `Crew Tees`, `Desk Mousepads`, `iPhone Cases`, `Stickers`).
 *     4. Dual Shopping Bag (Preview Review Bag + Live Fourthwall Cart API):
 *        Lets you test variant selection (shirt sizes, iPhone models, mat sizes,
 *        WAV vs Digital) and bag totals in `?preview=1` Showcase Mode, while
 *        seamlessly switching to Fourthwall's live `/api/fourthwall/carts` API
 *        for published Fourthwall items.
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

  const state = {
    locale: cfg.defaultLocale || 'en-us',
    isPreviewUnlocked: Boolean(cfg.publicLive),
    catalogSource:
      Array.isArray(cfg.initialProducts) && cfg.initialProducts.length > 0 ? 'live' : 'showcase',
    activeDepartment: cfg.initialDepartment || 'all',
    activeBoutique: cfg.initialBoutique || 'all',
    activeType: cfg.initialType || 'all',
    liveProducts: Array.isArray(cfg.initialProducts) ? cfg.initialProducts.slice() : [],
    showcaseProducts: Array.isArray(cfg.showcaseCatalog) ? cfg.showcaseCatalog.slice() : [],
    selectedProduct: null,
    selectedVariantId: '',
    liveCart: null,
    previewBag: [],
    cartBusy: false,
    syncStatusText: ''
  };

  function t(key) {
    const dict = (cfg.locales && cfg.locales[state.locale]) || (cfg.locales && cfg.locales['en-us']) || {};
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
   * 1. 9-LANGUAGE DETECTION & LIVE NETWORK FLAG SYNCHRONIZATION
   * -------------------------------------------------------------------------- */
  function readNetworkLocaleCookie() {
    try {
      const parts = (document.cookie || '').split(';');
      for (let i = 0; i < parts.length; i++) {
        const kv = parts[i].trim();
        if (kv.indexOf(LOCALE_COOKIE_KEY + '=') === 0) {
          const val = decodeURIComponent(kv.slice(LOCALE_COOKIE_KEY.length + 1)).toLowerCase();
          if (cfg.locales && cfg.locales[val]) return val;
        }
      }
    } catch {
      // Ignore cookie parse error
    }
    return '';
  }

  function detectActiveLocale() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const qLang = (params.get('lang') || params.get('locale') || '').toLowerCase();
      if (qLang && cfg.locales && cfg.locales[qLang]) return qLang;
    } catch {
      // Ignore
    }
    const fromCookie = readNetworkLocaleCookie();
    if (fromCookie) return fromCookie;
    try {
      const fromStorage = (localStorage.getItem(LOCALE_COOKIE_KEY) || '').toLowerCase();
      if (fromStorage && cfg.locales && cfg.locales[fromStorage]) return fromStorage;
    } catch {
      // Ignore
    }
    return cfg.defaultLocale && cfg.locales && cfg.locales[cfg.defaultLocale]
      ? cfg.defaultLocale
      : 'en-us';
  }

  function applyLocaleToDocumentChrome() {
    const spec = (cfg.locales && cfg.locales[state.locale]) || {};
    document.documentElement.setAttribute('lang', spec.htmlLang || state.locale || 'en-US');
    if (spec.suppressTranslate) {
      document.documentElement.setAttribute('translate', 'no');
    } else {
      document.documentElement.removeAttribute('translate');
    }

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
      const qB = (params.get('boutique') || '').toLowerCase();
      const qD = (params.get('dept') || '').toLowerCase();
      const qT = (params.get('type') || '').toLowerCase();

      if (qB && (qB === 'all' || boutiqueMap[qB])) {
        state.activeBoutique = qB;
      }
      if (qD && ['all', 'music', 'worlds', 'games-and-studio'].includes(qD)) {
        state.activeDepartment = qD;
      }
      if (
        qT &&
        [
          'all',
          'albums',
          'albums-wav',
          'albums-digital',
          'bundles',
          'shirts',
          'mousepads',
          'phone-cases',
          'stickers'
        ].includes(qT)
      ) {
        state.activeType = qT;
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
      if (state.activeBoutique && state.activeBoutique !== 'all') {
        u.searchParams.set('boutique', state.activeBoutique);
      } else {
        u.searchParams.delete('boutique');
      }
      if (state.activeDepartment && state.activeDepartment !== 'all' && state.activeBoutique === 'all') {
        u.searchParams.set('dept', state.activeDepartment);
      } else {
        u.searchParams.delete('dept');
      }
      if (state.activeType && state.activeType !== 'all') {
        u.searchParams.set('type', state.activeType);
      } else {
        u.searchParams.delete('type');
      }
      window.history.replaceState({}, '', u.pathname + (u.search ? u.search : ''));
    } catch {
      // Ignore history API limits
    }
  }

  function updateBrandedHeaderChrome() {
    const headerEl = document.querySelector('.site-header');
    const badgeEl = document.getElementById('site-brand-badge');
    const logoImgEl = document.getElementById('site-brand-logo-img');
    const titleEl = document.getElementById('site-brand-title');
    const subEl = document.getElementById('site-brand-sub');
    const backBtn = document.getElementById('header-back-all-stores');

    const activeB = state.isPreviewUnlocked && state.activeBoutique !== 'all'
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
      if (backBtn) backBtn.hidden = true;
    }
  }

  /* --------------------------------------------------------------------------
   * 3. MOBILE MENU & PREVIEW UNLOCK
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

  function classifyLiveProduct(raw) {
    const slug = String(raw.slug || '').toLowerCase();
    const name = String(raw.name || '').toLowerCase();
    const combined = slug + ' ' + name;

    let boutique = 'raggiesoft';
    for (let i = 0; i < (cfg.boutiques || []).length; i++) {
      const b = cfg.boutiques[i];
      if (combined.includes(b.slug) || combined.includes(b.name.toLowerCase())) {
        boutique = b.slug;
        break;
      }
    }
    const bSpec = boutiqueMap[boutique] || { department: 'games-and-studio' };

    let productType = 'shirts';
    if (combined.includes('bundle') || combined.includes('collection')) productType = 'bundles';
    else if (combined.includes('.wav') || combined.includes('studio master')) productType = 'albums-wav';
    else if (combined.includes('digital')) productType = 'albums-digital';
    else if (combined.includes('mousepad') || combined.includes('desk mat')) productType = 'mousepads';
    else if (combined.includes('case') || combined.includes('shell')) productType = 'phone-cases';
    else if (combined.includes('sticker')) productType = 'stickers';

    return { boutique: boutique, department: bSpec.department, productType: productType };
  }

  function normalizeBrowserProduct(raw) {
    const variants = Array.isArray(raw.variants)
      ? raw.variants.map(function (v) {
          return {
            id: String(v.id || ''),
            name: String(v.name || 'Standard'),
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
    const isAvail =
      raw.state &&
      raw.state.type === 'AVAILABLE' &&
      (variants.length === 0 ||
        variants.some(function (v) {
          return v.available;
        }));
    const cls = classifyLiveProduct(raw);

    return {
      id: String(raw.id || raw.slug || ''),
      slug: String(raw.slug || ''),
      name: String(raw.name || 'Untitled Release'),
      department: cls.department,
      boutique: cls.boutique,
      productType: cls.productType,
      badgeLabel: variants.length > 1 ? variants.length + ' Options' : 'Direct',
      descriptionHtml: String(raw.description || ''),
      available: Boolean(isAvail),
      minPrice: minPrice,
      currency: (variants[0] && variants[0].currency) || 'USD',
      primaryImage: (imgs[0] && imgs[0].url) || '',
      variants: variants,
      isSampleBlueprint: false
    };
  }

  async function refreshLiveFourthwallCatalog() {
    try {
      const data = await fwFetchJson('/collections/all/products?size=50');
      const results = Array.isArray(data && data.results) ? data.results : [];
      const activeOnly = results
        .filter(function (raw) {
          return !(raw && raw.id && RETIRED_LEGACY_BUNDLE_IDS[String(raw.id)]);
        })
        .map(normalizeBrowserProduct)
        .filter(function (p) {
          return p.available;
        });
      state.liveProducts = activeOnly;
      if (activeOnly.length > 0) {
        state.catalogSource = 'live';
      }
      state.syncStatusText = 'Fourthwall API: ' + activeOnly.length;
    } catch {
      state.syncStatusText = '';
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
    const created = await fwFetchJson('/carts', {
      method: 'POST',
      body: JSON.stringify({ currency: 'USD' })
    });
    state.liveCart = created;
    try {
      localStorage.setItem(CART_STORAGE_KEY, created.id);
    } catch {
      // Ignore
    }
    return created.id;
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
   * 5. MULTI-DIMENSIONAL FILTERING & RENDERING
   * -------------------------------------------------------------------------- */
  function getActivePool() {
    return state.catalogSource === 'showcase' ? state.showcaseProducts : state.liveProducts;
  }

  function matchesTypeFilter(prod, typeSlug) {
    if (!typeSlug || typeSlug === 'all') return true;
    if (typeSlug === 'albums') {
      return (
        prod.productType === 'albums-wav' ||
        prod.productType === 'albums-digital' ||
        prod.productType === 'bundles'
      );
    }
    return prod.productType === typeSlug;
  }

  function getFilteredProducts() {
    const pool = getActivePool();
    return pool.filter(function (p) {
      if (state.activeBoutique !== 'all') {
        if (p.boutique !== state.activeBoutique) return false;
      } else if (state.activeDepartment !== 'all') {
        if (p.department !== state.activeDepartment) return false;
      }
      return matchesTypeFilter(p, state.activeType);
    });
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
      { slug: 'albums-wav', label: t('typeAlbumsWav') },
      { slug: 'albums-digital', label: t('typeAlbumsDigital') },
      { slug: 'bundles', label: t('typeBundles') },
      { slug: 'shirts', label: t('typeShirts') },
      { slug: 'mousepads', label: t('typeMousepads') },
      { slug: 'phone-cases', label: t('typePhoneCases') },
      { slug: 'stickers', label: t('typeStickers') }
    ];
  }

  function renderAll() {
    applyLocaleToDocumentChrome();
    updateBrandedHeaderChrome();
    renderStorefrontCatalog();
    updateBagBadge();
  }

  function renderStorefrontCatalog() {
    const comingSoonEl = document.getElementById('store-coming-soon-view');
    const liveCatalogEl = document.getElementById('store-live-catalog-view');
    const previewRibbonEl = document.getElementById('store-preview-ribbon');
    const bagButtons = document.querySelectorAll('[data-open-bag]');

    // Support route does not have `#dynamic-catalog-mount`
    if (!comingSoonEl && !liveCatalogEl) {
      if (previewRibbonEl) previewRibbonEl.hidden = !state.isPreviewUnlocked || Boolean(cfg.publicLive);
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
    const activeB = state.activeBoutique !== 'all' ? boutiqueMap[state.activeBoutique] : null;

    /* 1. Render Breadcrumb + Hero (Global Store Hero vs. Branded Boutique Sub-Store Hero!) */
    const crumbs = [
      '<button type="button" class="breadcrumb-btn" data-reset-all>' + esc(t('breadcrumbStore')) + '</button>'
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
      crumbs.push('<span>&rsaquo;</span><strong>' + esc(getDepartmentLabel(state.activeDepartment)) + '</strong>');
    }
    if (state.activeType !== 'all') {
      const matchedType = getTypeDefinitions().find(function (td) {
        return td.slug === state.activeType;
      });
      if (matchedType) {
        crumbs.push('<span>&rsaquo;</span><span>' + esc(matchedType.label) + '</span>');
      }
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
      heroMount.innerHTML =
        breadcrumbHtml +
        '<div class="hero-card">' +
        '<span class="eyebrow">' +
        esc(t('heroAllEyebrow')) +
        '</span>' +
        '<h1 class="hero-title">' +
        esc(t('heroAllTitle')) +
        '</h1>' +
        '<p class="hero-lead" style="margin-bottom:1.1rem;">' +
        esc(t('heroAllLead')) +
        '</p>' +
        '<div class="pill-group" role="tablist" aria-label="Departments">' +
        ['all', 'music', 'worlds', 'games-and-studio']
          .map(function (dSlug) {
            const count = (cfg.boutiques || []).filter(function (b) {
              return dSlug === 'all' || b.department === dSlug;
            }).length;
            return (
              '<button type="button" class="filter-pill" data-select-dept="' +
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
    }

    /* 2. Empty Live Fourthwall API State (when user switches to raw Live Feed with 0 items) */
    if (pool.length === 0) {
      mount.innerHTML =
        '<div class="hero-card">' +
        '<span class="eyebrow">Fourthwall Clean Slate Verified</span>' +
        '<h2 style="margin:0 0 0.6rem;font-size:1.45rem;">0 Active Products Currently Published in Fourthwall</h2>' +
        '<p style="margin:0 0 1.1rem;color:var(--text-secondary);max-width:700px;">' +
        'Your Fourthwall account is clean and ready. Switch back to the 17-Boutique Preview Showcase Catalog below to review all branded artist &amp; world boutiques before we push items to Fourthwall&rsquo;s Open API.' +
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

    /* 3. Boutique Visual Directory Grid (shown when `activeBoutique === 'all'`) */
    let boutiqueDirectoryHtml = '';
    if (!activeB) {
      const visibleBoutiques = (cfg.boutiques || []).filter(function (b) {
        return state.activeDepartment === 'all' || b.department === state.activeDepartment;
      });

      const bCards = visibleBoutiques
        .map(function (b) {
          const itemCount = pool.filter(function (p) {
            return p.boutique === b.slug;
          }).length;
          return (
            '<button type="button" class="boutique-card" style="--card-accent:' +
            esc(b.accentHex) +
            ';" data-select-boutique="' +
            esc(b.slug) +
            '">' +
            '<div class="boutique-card-top">' +
            '<div class="boutique-card-logo">' +
            '<img src="' +
            esc(b.logoUrl) +
            '" alt="" aria-hidden="true" loading="lazy" />' +
            '</div>' +
            '<div style="min-width:0;">' +
            '<div class="boutique-card-dept">' +
            esc(getDepartmentLabel(b.department)) +
            '</div>' +
            '<h3 class="boutique-card-title">' +
            esc(b.name) +
            '</h3>' +
            '</div>' +
            '</div>' +
            '<p class="boutique-card-tagline">' +
            esc(b.tagline) +
            '</p>' +
            '<div class="boutique-card-meta">' +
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
            '</button>'
          );
        })
        .join('');

      boutiqueDirectoryHtml =
        '<section id="boutiques-directory-section">' +
        '<div class="boutique-section-head">' +
        '<div>' +
        '<h2 style="margin:0 0 0.2rem;font-size:1.35rem;">' +
        esc(t('sectionBoutiquesTitle')) +
        '</h2>' +
        '<p style="margin:0;font-size:0.9rem;color:var(--text-secondary);">' +
        esc(t('sectionBoutiquesSub')) +
        '</p>' +
        '</div>' +
        '</div>' +
        '<div class="boutique-grid">' +
        bCards +
        '</div>' +
        '</section>';
    }

    /* 4. Merchandise Type Filter Pills (Smart Empty-Shelf Hiding!) */
    const scopePool = pool.filter(function (p) {
      if (activeB) return p.boutique === activeB.slug;
      if (state.activeDepartment !== 'all') return p.department === state.activeDepartment;
      return true;
    });

    const typePills = getTypeDefinitions()
      .map(function (td) {
        const count = scopePool.filter(function (p) {
          return matchesTypeFilter(p, td.slug);
        }).length;
        if (td.slug !== 'all' && count === 0) return '';
        return (
          '<button type="button" class="filter-pill" data-select-type="' +
          esc(td.slug) +
          '" aria-pressed="' +
          (state.activeType === td.slug) +
          '">' +
          esc(td.label) +
          ' (' +
          count +
          ')</button>'
        );
      })
      .filter(Boolean)
      .join('');

    // If switching boutiques left an inapplicable type selected (e.g. `albums-wav` on a Book boutique), reset to `all`
    let displayList = getFilteredProducts();
    if (displayList.length === 0 && scopePool.length > 0 && state.activeType !== 'all') {
      state.activeType = 'all';
      displayList = getFilteredProducts();
    }

    const cardsHtml = displayList
      .map(function (prod, idx) {
        const bInfo = boutiqueMap[prod.boutique];
        const firstVar = (prod.variants && prod.variants[0]) || null;
        const priceLabel =
          prod.maxPrice && prod.maxPrice > prod.minPrice
            ? formatMoney(prod.minPrice, prod.currency) + ' – ' + formatMoney(prod.maxPrice, prod.currency)
            : formatMoney(prod.minPrice, prod.currency);

        return (
          '<article class="product-card">' +
          '<div class="product-media">' +
          (prod.primaryImage
            ? '<img src="' + esc(prod.primaryImage) + '" alt="' + esc(prod.name) + '" loading="lazy" />'
            : '') +
          '<span class="product-tag">' +
          esc(prod.badgeLabel || 'Official') +
          '</span>' +
          '</div>' +
          '<div class="product-body">' +
          (bInfo && !activeB
            ? '<div class="product-boutique-kicker" style="color:' +
              esc(bInfo.accentHex) +
              ';">' +
              esc(bInfo.name) +
              '</div>'
            : '') +
          '<h3 class="product-title">' +
          esc(prod.name) +
          '</h3>' +
          '<p class="product-price">' +
          esc(priceLabel) +
          '</p>' +
          '<div class="product-actions">' +
          '<button type="button" class="btn" data-open-detail="' +
          idx +
          '">' +
          esc(t('btnDetails')) +
          '</button>' +
          (firstVar
            ? '<button type="button" class="btn btn-primary" data-quick-add-idx="' +
              idx +
              '">' +
              esc(t('btnAddToBag')) +
              '</button>'
            : '') +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    mount.innerHTML =
      boutiqueDirectoryHtml +
      '<section id="collections-catalog-section">' +
      '<div class="boutique-section-head">' +
      '<h2 style="margin:0;font-size:1.35rem;">' +
      esc(activeB ? activeB.name + ' — ' + t('sectionCatalogTitle') : t('sectionCatalogTitle')) +
      '</h2>' +
      '</div>' +
      '<div class="filter-bar"><div class="pill-group">' +
      typePills +
      '</div></div>' +
      '<div class="product-grid">' +
      cardsHtml +
      '</div>' +
      '</section>';
  }

  /* --------------------------------------------------------------------------
   * 6. PRODUCT DETAIL MODAL & SHOPPING BAG DRAWER
   * -------------------------------------------------------------------------- */
  function openProductDetail(prod) {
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
              return (
                '<option value="' +
                esc(v.id) +
                '">' +
                esc(v.name) +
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
      '<p style="font-size:1.25rem;font-weight:800;color:var(--brand-emerald);margin:0.85rem 0 0.65rem;">' +
      esc(formatMoney(prod.minPrice, prod.currency)) +
      '</p>' +
      variantSelectHtml +
      '<button type="button" class="btn btn-primary" style="width:100%;" data-detail-add-bag>' +
      esc(t('btnAddToBag')) +
      '</button>' +
      (bInfo && state.activeBoutique !== bInfo.slug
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
    const checkoutUrl = hasLiveCheckout
      ? 'https://' +
        (cfg.checkoutDomain || 'raggiesoft-shop.fourthwall.com') +
        '/checkout/?cartCurrency=' +
        encodeURIComponent(currency) +
        '&cartId=' +
        encodeURIComponent(state.liveCart.id)
      : '';

    footerEl.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">' +
      '<span style="font-weight:700;">' +
      esc(t('bagSubtotal')) +
      '</span>' +
      '<span style="font-size:1.15rem;font-weight:800;color:var(--brand-emerald);">' +
      esc(formatMoney(subtotal, currency)) +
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
   * 7. EVENT DELEGATION & BOOTSTRAP
   * -------------------------------------------------------------------------- */
  function attachDelegates() {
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

      if (target.closest('[data-reset-all]')) {
        if (!document.getElementById('store-live-catalog-view')) {
          return;
        }
        e.preventDefault();
        state.activeBoutique = 'all';
        state.activeDepartment = 'all';
        state.activeType = 'all';
        pushUrlFilterState();
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const deptBtn = target.closest('[data-select-dept]');
      if (deptBtn) {
        e.preventDefault();
        state.activeBoutique = 'all';
        state.activeDepartment = deptBtn.getAttribute('data-select-dept') || 'all';
        pushUrlFilterState();
        renderAll();
        return;
      }

      const boutBtn = target.closest('[data-select-boutique], [data-jump-boutique]');
      if (boutBtn) {
        e.preventDefault();
        const bSlug =
          boutBtn.getAttribute('data-select-boutique') ||
          boutBtn.getAttribute('data-jump-boutique') ||
          'all';
        closeProductDetail();
        state.activeBoutique = bSlug;
        state.activeType = 'all';
        pushUrlFilterState();
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const typeBtn = target.closest('[data-select-type]');
      if (typeBtn) {
        e.preventDefault();
        state.activeType = typeBtn.getAttribute('data-select-type') || 'all';
        pushUrlFilterState();
        renderAll();
        return;
      }

      const detailBtn = target.closest('[data-open-detail]');
      if (detailBtn) {
        const idx = Number.parseInt(detailBtn.getAttribute('data-open-detail') || '0', 10);
        const list = getFilteredProducts();
        if (list[idx]) openProductDetail(list[idx]);
        return;
      }

      if (target.closest('[data-close-detail]') || target.id === 'product-detail-backdrop') {
        closeProductDetail();
        return;
      }

      const quickAddBtn = target.closest('[data-quick-add-idx]');
      if (quickAddBtn) {
        const idx = Number.parseInt(quickAddBtn.getAttribute('data-quick-add-idx') || '0', 10);
        const prod = getFilteredProducts()[idx];
        if (prod) {
          if (prod.isSampleBlueprint) {
            addPreviewItemToBag(prod, prod.variants && prod.variants[0] ? prod.variants[0].id : '');
          } else if (prod.variants && prod.variants[0]) {
            addLiveVariantToBag(prod.variants[0].id, 1);
          }
        }
        return;
      }

      if (target.closest('[data-detail-add-bag]') && state.selectedProduct) {
        const prod = state.selectedProduct;
        const sel = document.getElementById('variant-picker-select');
        const vid = sel ? sel.value : state.selectedVariantId;
        closeProductDetail();
        if (prod.isSampleBlueprint) {
          addPreviewItemToBag(prod, vid);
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

    // Live 9-Language Flag Switcher event from `raggiesoft-network.js`!
    window.addEventListener('rs:locale-change', function (ev) {
      const next = ev && ev.detail && ev.detail.locale ? String(ev.detail.locale).toLowerCase() : '';
      if (next && cfg.locales && cfg.locales[next]) {
        state.locale = next;
        renderAll();
        renderCartDrawer();
      }
    });

    window.addEventListener('storage', function (ev) {
      if (ev.key === LOCALE_COOKIE_KEY && ev.newValue && cfg.locales && cfg.locales[ev.newValue]) {
        state.locale = ev.newValue;
        renderAll();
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
      refreshLiveFourthwallCatalog();
    }
  });
})();
