/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/src/storefront-app.js
 * Property: https://store.raggiesoft.com (RaggieSoft Official Storefront)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The zero-dependency Vanilla ES2022 browser engine for `store.raggiesoft.com`.
 *   It powers four interactive capabilities on top of our pre-rendered HTML:
 *     1. Accessible Single-Hamburger Mobile Navigation (`data-rs-mobile-toggle`
 *        controlling `#header-navigation-panel` with `Escape` & outside-click close).
 *     2. Public "Coming Soon" Gate + `?preview=1` Session Unlock:
 *        - Regular visitors see the calm "Coming Soon" storefront welcome while
 *          the new catalog is curated.
 *        - Visiting `?preview=1` stores a tab-scoped session flag in `sessionStorage`
 *          (`rs_store_preview_v1 = "1"`) that unlocks the full interactive
 *          storefront, collection filter pills, 5-part Engine Room Records
 *          product detail modal, and working Shopping Bag drawer!
 *     3. Live Fourthwall Storefront API Hydration (`/api/fourthwall/*` Edge Proxy):
 *        Fetches active published products and collections directly in the browser
 *        through our same-origin Cloudflare Edge route (keeping the Storefront API
 *        token encrypted at the edge and out of public Git/HTML)—so newly published
 *        Fourthwall items appear immediately in `?preview=1` even before re-running
 *        Jenna! When 0 active products are published (clean slate), allows previewing
 *        sample 5-part Engine Room Records Lossless Archive cards to inspect
 *        layout and typography.
 *     4. Live Fourthwall Cart & Hosted Merchant-of-Record Checkout:
 *        Creates and updates anonymous Fourthwall carts (`POST /v1/carts`,
 *        `/add`, `/change`, `/remove`) and redirects checkout in one click to
 *        `https://<checkoutDomain>/checkout/?cartCurrency=USD&cartId=<id>`.
 * ============================================================================
 */

(function () {
  'use strict';

  const PREVIEW_SESSION_KEY = 'rs_store_preview_v1';
  const CART_STORAGE_KEY = 'rs_fourthwall_cart_id_v1';

  // Exact UUIDs of the 4 pre-rebuild legacy Fourthwall Bundle shells (which lack
  // a `/bundles` DELETE endpoint in Open API v1.0). Filtering strictly by legacy
  // UUID keeps `?preview=1` at a genuine 0-item clean slate while allowing any
  // newly created bundles (which get fresh UUIDs) to render immediately.
  const RETIRED_LEGACY_BUNDLE_IDS = {
    'a9c06b60-0627-48aa-802b-853eff038386': true,
    '50cbd2ac-d2bc-4adc-88dd-0eeee8bf3fb5': true,
    '1606a1cb-039f-4690-8dae-fe8320bb43cc': true,
    'c4f16dff-1b38-4e79-87c1-0a82dd2e4271': true
  };

  // Read build-time configuration injected into `window.__RS_STORE_CONFIG__`
  const cfg = window.__RS_STORE_CONFIG__ || {
    publicLive: false,
    apiProxyBase: '/api/fourthwall',
    checkoutDomain: 'raggiesoft-shop.fourthwall.com',
    initialCollections: [],
    initialProducts: [],
    blueprintSamples: []
  };

  const state = {
    isPreviewUnlocked: Boolean(cfg.publicLive),
    showingBlueprintSamples: false,
    activeCollection: 'all',
    collections: Array.isArray(cfg.initialCollections) ? cfg.initialCollections.slice() : [],
    products: Array.isArray(cfg.initialProducts) ? cfg.initialProducts.slice() : [],
    selectedProduct: null,
    selectedVariantId: '',
    cart: null,
    cartBusy: false,
    syncStatusText: ''
  };

  /**
   * Escapes dynamic text before inserting into HTML template literals so
   * untrusted strings can never inject `<script>` tags (XSS prevention).
   */
  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Formats a numeric USD/currency amount cleanly (e.g., `15` -> `"$15.00"`).
   */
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
   * 1. SINGLE-HAMBURGER MOBILE HEADER CONTROLLER (`< 1120px` / `< 768px`)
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
      const open = toggleBtn.getAttribute('aria-expanded') === 'true';
      setOpen(!open);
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

  /* --------------------------------------------------------------------------
   * 2. `?preview=1` SESSION DETECTION & TOGGLE
   * -------------------------------------------------------------------------- */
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
      // Ignore storage errors
    }
    const cleanUrl = window.location.pathname;
    window.location.assign(cleanUrl);
  }

  /* --------------------------------------------------------------------------
   * 3. LIVE FOURTHWALL STOREFRONT API CATALOG & CART REQUESTS
   * -------------------------------------------------------------------------- */
  async function fwFetchJson(pathWithQuery, options) {
    const base = String(cfg.apiProxyBase || '/api/fourthwall').replace(/\/+$/, '');
    const url = base + pathWithQuery;

    const res = await fetch(url, {
      ...(options || {}),
      headers: {
        Accept: 'application/json',
        ...(options && options.body ? { 'Content-Type': 'application/json' } : {}),
        ...((options && options.headers) || {})
      }
    });
    if (!res.ok) {
      throw new Error('Fourthwall API HTTP ' + res.status);
    }
    return res.json();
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

    return {
      id: String(raw.id || raw.slug || ''),
      slug: String(raw.slug || ''),
      name: String(raw.name || 'Untitled Release'),
      descriptionHtml: String(raw.description || ''),
      available: Boolean(isAvail),
      minPrice: minPrice,
      currency: (variants[0] && variants[0].currency) || 'USD',
      primaryImage: (imgs[0] && imgs[0].url) || '',
      variants: variants,
      collections: Array.isArray(raw.collections) ? raw.collections : [],
      isSampleBlueprint: false
    };
  }

  async function refreshLiveFourthwallCatalog() {
    state.syncStatusText = 'Checking Fourthwall Storefront API…';
    renderStorefrontCatalog();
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
      state.products = activeOnly;
      state.showingBlueprintSamples = false;
      state.syncStatusText =
        'Live Fourthwall API synced (' +
        activeOnly.length +
        ' active ' +
        (activeOnly.length === 1 ? 'product' : 'products') +
        ').';
    } catch {
      state.syncStatusText = 'Using build-time catalog snapshot.';
    }
    renderStorefrontCatalog();
  }

  /* --------------------------------------------------------------------------
   * 4. FOURTHWALL SHOPPING BAG (`POST /v1/carts`, `/add`, `/change`, `/remove`)
   * -------------------------------------------------------------------------- */
  async function loadExistingCart() {
    let savedId = '';
    try {
      savedId = localStorage.getItem(CART_STORAGE_KEY) || '';
    } catch {
      savedId = '';
    }
    if (!savedId) return;
    try {
      state.cart = await fwFetchJson('/carts/' + encodeURIComponent(savedId));
      updateBagBadge();
    } catch {
      try {
        localStorage.removeItem(CART_STORAGE_KEY);
      } catch {
        // Ignore
      }
      state.cart = null;
      updateBagBadge();
    }
  }

  async function ensureCartId() {
    if (state.cart && state.cart.id) return state.cart.id;
    const created = await fwFetchJson('/carts', {
      method: 'POST',
      body: JSON.stringify({ currency: 'USD' })
    });
    state.cart = created;
    try {
      localStorage.setItem(CART_STORAGE_KEY, created.id);
    } catch {
      // Ignore private browsing quota errors
    }
    return created.id;
  }

  async function addVariantToBag(variantId, quantity) {
    if (!variantId || state.cartBusy) return;
    state.cartBusy = true;
    renderCartDrawer();
    try {
      const cartId = await ensureCartId();
      state.cart = await fwFetchJson('/carts/' + encodeURIComponent(cartId) + '/add', {
        method: 'POST',
        body: JSON.stringify({
          items: [{ variantId: variantId, quantity: quantity || 1 }]
        })
      });
      updateBagBadge();
      openCartDrawer();
    } catch (err) {
      window.alert(
        'Could not add item to Fourthwall Shopping Bag right now (' +
          (err && err.message ? err.message : 'network error') +
          ').'
      );
    } finally {
      state.cartBusy = false;
      renderCartDrawer();
    }
  }

  async function changeBagQuantity(variantId, nextQty) {
    if (!state.cart || !state.cart.id || state.cartBusy) return;
    state.cartBusy = true;
    renderCartDrawer();
    try {
      if (nextQty <= 0) {
        state.cart = await fwFetchJson('/carts/' + encodeURIComponent(state.cart.id) + '/remove', {
          method: 'POST',
          body: JSON.stringify({ items: [{ variantId: variantId }] })
        });
      } else {
        state.cart = await fwFetchJson('/carts/' + encodeURIComponent(state.cart.id) + '/change', {
          method: 'POST',
          body: JSON.stringify({ items: [{ variantId: variantId, quantity: nextQty }] })
        });
      }
      updateBagBadge();
    } catch {
      // Refresh cart if out of sync
      await loadExistingCart();
    } finally {
      state.cartBusy = false;
      renderCartDrawer();
    }
  }

  function getCartItems() {
    return (state.cart && Array.isArray(state.cart.items) && state.cart.items) || [];
  }

  function updateBagBadge() {
    const items = getCartItems();
    const totalCount = items.reduce(function (sum, it) {
      return sum + Number(it.quantity || 0);
    }, 0);
    document.querySelectorAll('[data-bag-count]').forEach(function (el) {
      el.textContent = String(totalCount);
    });
  }

  /* --------------------------------------------------------------------------
   * 5. RENDERING THE DYNAMIC STOREFRONT, DETAIL MODAL, & CART DRAWER
   * -------------------------------------------------------------------------- */
  function renderStorefrontCatalog() {
    const comingSoonEl = document.getElementById('store-coming-soon-view');
    const liveCatalogEl = document.getElementById('store-live-catalog-view');
    const previewRibbonEl = document.getElementById('store-preview-ribbon');
    const bagButtons = document.querySelectorAll('[data-open-bag]');

    if (!state.isPreviewUnlocked) {
      if (comingSoonEl) comingSoonEl.hidden = false;
      if (liveCatalogEl) liveCatalogEl.hidden = true;
      if (previewRibbonEl) previewRibbonEl.hidden = true;
      bagButtons.forEach(function (b) {
        b.hidden = true;
      });
      return;
    }

    if (comingSoonEl) comingSoonEl.hidden = true;
    if (liveCatalogEl) liveCatalogEl.hidden = false;
    bagButtons.forEach(function (b) {
      b.hidden = false;
    });
    if (previewRibbonEl) {
      previewRibbonEl.hidden = Boolean(cfg.publicLive);
      const statusSpan = document.getElementById('preview-sync-status');
      if (statusSpan) statusSpan.textContent = state.syncStatusText;
    }

    const mount = document.getElementById('dynamic-catalog-mount');
    if (!mount) return;

    const displayList = state.showingBlueprintSamples
      ? cfg.blueprintSamples || []
      : state.products.filter(function (p) {
          if (state.activeCollection === 'all') return true;
          return Array.isArray(p.collections) && p.collections.includes(state.activeCollection);
        });

    if (state.products.length === 0 && !state.showingBlueprintSamples) {
      mount.innerHTML =
        '<div class="hero-card" style="text-align:left;">' +
        '<span class="eyebrow">Fourthwall Clean Slate Verified • Ready for New Releases</span>' +
        '<h2 style="margin:0 0 0.6rem;font-size:1.55rem;">0 Active Products Currently Published in Fourthwall</h2>' +
        '<p style="margin:0 0 1.15rem;color:var(--text-secondary);max-width:720px;">' +
        'Your legacy Fourthwall listings have been backed up and cleared so we can curate a fresh catalog from scratch. ' +
        'As soon as we publish new Lossless Studio Master (.wav) archives or physical merchandise to Fourthwall, they will appear right here automatically—with our preserved 5-part Engine Room Records descriptions and working slide-out Shopping Bag.' +
        '</p>' +
        '<div class="btn-row">' +
        '<button type="button" class="btn btn-primary" data-action="show-blueprint-samples">Preview 5-Part Album Listing Layout</button>' +
        '<button type="button" class="btn" data-action="refresh-fw-api">Re-Check Fourthwall API Now</button>' +
        '</div>' +
        '</div>';
      return;
    }

    let filterHtml = '';
    if (state.showingBlueprintSamples) {
      filterHtml =
        '<div class="filter-bar">' +
        '<div><span class="eyebrow" style="margin:0;">Layout Preview • Preserved 5-Part Engine Room Records Template</span></div>' +
        '<button type="button" class="btn" data-action="hide-blueprint-samples">Back to Live Fourthwall Feed (0 Items)</button>' +
        '</div>';
    } else if (state.collections.length > 0) {
      const pills = [
        '<button type="button" class="filter-pill" data-collection="all" aria-pressed="' +
          (state.activeCollection === 'all') +
          '">All Releases (' +
          state.products.length +
          ')</button>'
      ].concat(
        state.collections.map(function (c) {
          return (
            '<button type="button" class="filter-pill" data-collection="' +
            esc(c.slug) +
            '" aria-pressed="' +
            (state.activeCollection === c.slug) +
            '">' +
            esc(c.name) +
            '</button>'
          );
        })
      );
      filterHtml = '<div class="filter-bar"><div class="pill-group">' + pills.join('') + '</div></div>';
    }

    const cardsHtml = displayList
      .map(function (prod, idx) {
        const firstVar = (prod.variants && prod.variants[0]) || null;
        const priceLabel = formatMoney(prod.minPrice, prod.currency);
        const badgeText = prod.isSampleBlueprint
          ? 'Template Sample'
          : prod.variants && prod.variants.length > 1
            ? prod.variants.length + ' Options'
            : 'Digital / Direct';
        return (
          '<article class="product-card">' +
          '<div class="product-media">' +
          (prod.primaryImage
            ? '<img src="' + esc(prod.primaryImage) + '" alt="' + esc(prod.name) + '" loading="lazy" />'
            : '') +
          '<span class="product-tag">' +
          esc(badgeText) +
          '</span>' +
          '</div>' +
          '<div class="product-body">' +
          '<h3 class="product-title">' +
          esc(prod.name) +
          '</h3>' +
          '<p class="product-price">' +
          esc(priceLabel) +
          '</p>' +
          '<div class="product-actions">' +
          '<button type="button" class="btn" data-open-detail="' +
          idx +
          '">Details &amp; Tracklist</button>' +
          (prod.isSampleBlueprint
            ? '<button type="button" class="btn btn-primary" data-open-detail="' +
              idx +
              '">Inspect 5-Part Copy</button>'
            : firstVar
              ? '<button type="button" class="btn btn-primary" data-quick-add="' +
                esc(firstVar.id) +
                '">Add to Bag</button>'
              : '') +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    mount.innerHTML = filterHtml + '<div class="product-grid">' + cardsHtml + '</div>';
  }

  function openProductDetail(prod) {
    state.selectedProduct = prod;
    state.selectedVariantId = (prod.variants && prod.variants[0] && prod.variants[0].id) || '';
    const backdrop = document.getElementById('product-detail-backdrop');
    const container = document.getElementById('product-detail-content');
    if (!backdrop || !container) return;

    const variantSelectHtml =
      prod.variants && prod.variants.length > 1
        ? '<div style="margin:0.85rem 0;">' +
          '<label for="variant-picker-select" style="display:block;font-size:0.82rem;font-weight:700;margin-bottom:0.35rem;">Select Option:</label>' +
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
      '<span class="eyebrow" style="margin:0;">' +
      (prod.isSampleBlueprint
        ? 'Template Preview (Not Yet Published to Fourthwall)'
        : 'Official RaggieSoft &amp; Engine Room Records Release') +
      '</span>' +
      '<h2 style="margin:0.2rem 0 0;font-size:1.45rem;">' +
      esc(prod.name) +
      '</h2>' +
      '</div>' +
      '<button type="button" class="btn" data-close-detail aria-label="Close product details">&times; Close</button>' +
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
      (prod.isSampleBlueprint
        ? '<p style="font-size:0.82rem;color:var(--text-muted);margin:0.5rem 0 0;">Sample blueprint generated automatically from <code>catalog.json</code> using your preserved 5-part Engine Room Records copywriting format.</p>'
        : '<button type="button" class="btn btn-primary" style="width:100%;" data-detail-add-bag>Add to Shopping Bag</button>') +
      '</div>' +
      '<div class="detail-description" style="margin-top:0;border-top:0;padding-top:0;">' +
      (prod.descriptionHtml || '<p>Official release fulfilled via Fourthwall.</p>') +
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

    const items = getCartItems();
    if (items.length === 0) {
      listEl.innerHTML =
        '<div style="text-align:center;padding:2.5rem 1rem;color:var(--text-muted);">' +
        '<p style="font-weight:700;color:var(--text-primary);margin:0 0 0.4rem;">Your Shopping Bag is empty.</p>' +
        '<p style="font-size:0.88rem;margin:0;">Select any available release to start a secure Fourthwall checkout session.</p>' +
        '</div>';
      footerEl.innerHTML =
        '<p style="font-size:0.78rem;color:var(--text-muted);margin:0;">All orders are processed and fulfilled by <strong>Fourthwall Inc.</strong> as independent Merchant of Record.</p>';
      return;
    }

    let subtotal = 0;
    let currency = 'USD';

    listEl.innerHTML = items
      .map(function (item) {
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
        return (
          '<div class="cart-item">' +
          (img ? '<img src="' + esc(img) + '" alt="' + esc(title) + '" />' : '') +
          '<div style="flex:1;min-width:0;">' +
          '<div style="font-weight:700;font-size:0.9rem;line-height:1.3;">' +
          esc(title) +
          '</div>' +
          (v.name && v.name !== 'Default'
            ? '<div style="font-size:0.78rem;color:var(--text-muted);">' + esc(v.name) + '</div>'
            : '') +
          '<div style="font-weight:800;font-size:0.86rem;color:var(--brand-emerald);margin-top:0.2rem;">' +
          esc(formatMoney(unit * qty, currency)) +
          '</div>' +
          '<div class="qty-controls">' +
          '<button type="button" class="qty-btn" data-qty-var="' +
          esc(v.id) +
          '" data-qty-next="' +
          (qty - 1) +
          '" aria-label="Decrease quantity">&minus;</button>' +
          '<span style="font-size:0.85rem;font-weight:700;min-width:1.4rem;text-align:center;">' +
          qty +
          '</span>' +
          '<button type="button" class="qty-btn" data-qty-var="' +
          esc(v.id) +
          '" data-qty-next="' +
          (qty + 1) +
          '" aria-label="Increase quantity">+</button>' +
          '</div>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    const checkoutUrl =
      'https://' +
      (cfg.checkoutDomain || 'raggiesoft-shop.fourthwall.com') +
      '/checkout/?cartCurrency=' +
      encodeURIComponent(currency) +
      '&cartId=' +
      encodeURIComponent(state.cart.id);

    footerEl.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">' +
      '<span style="font-weight:700;">Estimated Subtotal</span>' +
      '<span style="font-size:1.15rem;font-weight:800;color:var(--brand-emerald);">' +
      esc(formatMoney(subtotal, currency)) +
      '</span>' +
      '</div>' +
      '<a href="' +
      esc(checkoutUrl) +
      '" class="btn btn-primary" style="width:100%;">' +
      (state.cartBusy ? 'Updating Bag…' : 'Checkout Securely with Fourthwall ↗') +
      '</a>' +
      '<p style="font-size:0.75rem;color:var(--text-muted);margin:0.65rem 0 0;line-height:1.4;">' +
      'Taxes &amp; shipping calculated at checkout by <strong>Fourthwall Inc.</strong> (Merchant of Record). RaggieSoft never collects or stores your payment card details.' +
      '</p>';
  }

  /* --------------------------------------------------------------------------
   * 6. GLOBAL EVENT DELEGATION & INITIALIZATION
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

      if (target.closest('[data-action="refresh-fw-api"]')) {
        e.preventDefault();
        refreshLiveFourthwallCatalog();
        return;
      }

      if (target.closest('[data-action="show-blueprint-samples"]')) {
        e.preventDefault();
        state.showingBlueprintSamples = true;
        renderStorefrontCatalog();
        return;
      }

      if (target.closest('[data-action="hide-blueprint-samples"]')) {
        e.preventDefault();
        state.showingBlueprintSamples = false;
        renderStorefrontCatalog();
        return;
      }

      const colBtn = target.closest('[data-collection]');
      if (colBtn) {
        state.activeCollection = colBtn.getAttribute('data-collection') || 'all';
        renderStorefrontCatalog();
        return;
      }

      const detailBtn = target.closest('[data-open-detail]');
      if (detailBtn) {
        const idx = Number.parseInt(detailBtn.getAttribute('data-open-detail') || '0', 10);
        const list = state.showingBlueprintSamples
          ? cfg.blueprintSamples || []
          : state.products.filter(function (p) {
              if (state.activeCollection === 'all') return true;
              return Array.isArray(p.collections) && p.collections.includes(state.activeCollection);
            });
        if (list[idx]) openProductDetail(list[idx]);
        return;
      }

      if (target.closest('[data-close-detail]') || target.id === 'product-detail-backdrop') {
        closeProductDetail();
        return;
      }

      const quickAdd = target.closest('[data-quick-add]');
      if (quickAdd) {
        addVariantToBag(quickAdd.getAttribute('data-quick-add') || '', 1);
        return;
      }

      if (target.closest('[data-detail-add-bag]') && state.selectedProduct) {
        const sel = document.getElementById('variant-picker-select');
        const vid = sel ? sel.value : state.selectedVariantId;
        closeProductDetail();
        addVariantToBag(vid, 1);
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

      const qtyBtn = target.closest('[data-qty-var]');
      if (qtyBtn) {
        const vid = qtyBtn.getAttribute('data-qty-var') || '';
        const next = Number.parseInt(qtyBtn.getAttribute('data-qty-next') || '0', 10);
        changeBagQuantity(vid, next);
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
    state.isPreviewUnlocked = resolvePreviewUnlockState();
    renderStorefrontCatalog();
    if (state.isPreviewUnlocked) {
      loadExistingCart();
      refreshLiveFourthwallCatalog();
    }
  });
})();
