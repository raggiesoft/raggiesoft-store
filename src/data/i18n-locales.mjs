/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/src/data/i18n-locales.mjs
 * Property: https://store.raggiesoft.com (9-Language Retail Storefront)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The complete 9-language user-interface & retail merchandising dictionary
 *   for `store.raggiesoft.com`, synchronized 1:1 with the RaggieSoft Network
 *   Bar language flag selector (`rs_valdaura_locale` cookie + `rs:locale-change`).
 *
 * SUPPORTED NETWORK LOCALES (ALL 9):
 *   1. `en-us`       — English (United States) [Default root `/`]
 *   2. `x-valdauran` — Valdauràn (Canonical 6-rule Alpine Romance orthography)
 *   3. `fr-ca`       — Français (Canada)
 *   4. `en-gb`       — English (United Kingdom)
 *   5. `en-ca`       — English (Canada)
 *   6. `de`          — Deutsch
 *   7. `fr`          — Français (Europe)
 *   8. `cs`          — Čeština
 *   9. `la`          — Latina (Romana)
 * ============================================================================
 */

export const SUPPORTED_LOCALE_CODES = ['en-us'];

const EN_US = {
  code: 'en-us',
  htmlLang: 'en-US',
  nativeName: 'English (US)',
  brandTitle: 'RaggieSoft Store',
  officialStoreSuffix: 'Official Store',
  backToAllStores: '← Store Home',
  navStorefront: 'Store Home',
  navBoutiques: 'Brand Stores',
  navCollections: 'Categories',
  navSupport: 'Order Support & FAQ',
  navListeningRoom: 'Stream Free in The Listening Room ↗',
  bagLabel: 'Bag',

  // Retail Omnibox Search & Quick Department Sub-Bar
  searchPlaceholder: 'Search 28 lossless albums, 17 brand stores, tees, desk mats, mugs, stickers...',
  searchBtnLabel: 'Search',
  subnavHome: 'Store Home',
  subnavDeals: 'Digital Bundles',
  subnavUnder10: 'Under $10',
  subnavBrandStores: '17 Brand Stores',
  subnavFullCatalog: 'All Items',

  // Public Coming Soon Screen
  comingSoonEyebrow: 'RaggieSoft & Engine Room Records • Official Storefront',
  comingSoonTitle: 'A Brand-New Multi-Boutique Storefront Is Coming Soon',
  comingSoonLead:
    'We are building dedicated official stores for every Engine Room Records band, Ocean View Archives saga, Story Crossroads world, and RaggieSoft game—stocked with lossless studio master (.wav) vaults, digital archives, shirts, desk mousepads, phone cases, and stickers. While the shelves are prepared, every album streams 100% free in High Quality inside The Listening Room.',
  ctaStreamFree: 'Stream All 40 Albums Free in High Quality ↗',
  ctaReadBooks: 'Read Companion Novels in Book Reader ↗',
  ctaOrderHelp: 'Need Help With a Previous Order?',
  card1Title: 'Free High-Quality Music Streaming',
  card1Body:
    'All eight Engine Room Records bands stream free in crisp 320 kbps High Quality (with automatic Data Saver protection on mobile connections) alongside synchronized lyrics at music.raggiesoft.com.',
  card2Title: '17 Artist & Universe Boutiques (In Preparation)',
  card2Body:
    'Each band and story universe receives its own custom-branded boutique with uncompressed WAV studio masters, digital album archives, Comfort Colors tees, stitched desk mats, clear iPhone shells, and die-cut stickers.',
  card3Title: 'Previous Order Support',
  card3Body:
    'Placed an order before our storefront refresh? All historical digital downloads, shipping tracking, and returns remain fully supported through our Order Support & FAQ page.',

  // Preview Ribbon
  previewRibbonLabel: 'Preview Mode Active:',
  previewRibbonShowcase:
    'Viewing the Retail Storefront & 17 Brand Boutiques while the public sees Coming Soon.',
  previewRibbonLiveFw:
    'Viewing the raw live Fourthwall Storefront API feed (0 published items).',
  btnShowShowcase: 'View Retail Preview Catalog',
  btnShowLiveFw: 'View Raw Fourthwall API (0)',
  btnExitPreview: 'Exit Preview',

  // Widescreen Hero Spotlight Carousel (4 Retail Slides)
  slide1Kicker: 'Featured Artist Spotlight • Forger Nation Vault',
  slide1Title: 'The Stardust Engine: Lossless FLAC Masters & Crew Apparel',
  slide1Sub:
    'Collect bit-for-bit lossless FLAC studio master archives packed by Harper, 5-album Freedom Era bundles, and heavyweight Comfort Colors 1717 crew tees.',
  slide1Cta1: 'Shop The Stardust Engine',
  slide1Cta2: 'View Bundle Deals',

  slide2Kicker: 'Panoramic Worlds Collection • 31.5" Stitched Desk Mats',
  slide2Title: 'Widescreen Worlds for Your Studio & Desk',
  slide2Sub:
    'Bring Twin-Suns Sunstead from The Silver Gauntlet of Aethel and starry Milky Way meadows from Cedar Run to your desk with anti-fray stitched mats.',
  slide2Cta1: 'Shop Desk Mousepads',
  slide2Cta2: 'Visit Aethel Boutique',

  slide3Kicker: 'Instant Digital Download Bundles • Save Up to 38%',
  slide3Title: 'Complete Era & Rock Opera Digital Download Bundles',
  slide3Sub:
    'Instant lossless FLAC digital download bundles (no physical CDs) from The Paper Wall and The Stardust Engine with digital booklets and 4K cover art.',
  slide3Cta1: 'Shop Digital Bundles',
  slide3Cta2: 'Visit The Paper Wall',

  slide4Kicker: '16-Bit Action & Retro Desktop Gear',
  slide4Title: 'Runebreaker & Quantum OS 98 StoreTrainer Shop',
  slide4Sub:
    'Official battle-art extended desk mats, ceramic studio mugs, Comfort Colors crew shirts, and die-cut vinyl stickers under $10.',
  slide4Cta1: 'Shop Games & Studio',
  slide4Cta2: 'Shop Under $10',

  // 4-Up Amazon-Style Bento Merchandising Quad Cards
  quad1Title: 'Save up to 38% on Digital Album Bundles',
  quad1Link: 'Shop digital bundles →',
  quad2Title: 'Comfort Colors Crew Tees ($28)',
  quad2Link: 'Shop all apparel →',
  quad3Title: 'Upgrade Your Studio Desk & Mug',
  quad3Link: 'Shop desk mats & mugs →',
  quad4Title: 'Under $10 Die-Cut Stickers',
  quad4Link: 'Shop under $10 →',

  // Target / Walmart Circular Category Medallions & Curated Swimlane Shelves
  medallionsHeading: 'Shop by Category',
  shelfTrendingTitle: 'Trending Across RaggieSoft',
  shelfTrendingSub: 'Bestselling lossless FLAC album vaults, heavyweight crew tees, and panoramic desk gear',
  shelfDealsTitle: 'Digital Bundle Savings: Multi-Album FLAC Downloads',
  shelfDealsSub: 'Instant electronic multi-album downloads (no physical CDs) with up to 38% bundle savings',
  shelfBrandsTitle: 'Shop Official Artist & Universe Stores',
  shelfBrandsSub: 'Enter any band, book saga, or game’s dedicated branded store',
  shelfDeskTitle: 'Panoramic Desk Mats & Glossy Studio Mugs',
  shelfDeskSub: 'Full-bleed 31.5" stitched artwork mats and glossy black ceramic mugs (11oz & 15oz)',
  shelfUnder10Title: 'Under $10: Contour Die-Cut Vinyl Stickers',
  shelfUnder10Sub: 'Weatherproof die-cut emblems ($5.50–$6) for laptops, guitar cases, and bottles',
  seeAllLink: 'See all →',
  viewAllBrandsLink: 'View all 17 stores →',
  saveBadgePrefix: 'SAVE',

  // Retail Trust & Fulfillment Reassurance Strip
  trust1Title: 'Fourthwall Merchant-of-Record',
  trust1Body:
    'Encrypted checkout, global tax compliance, and order tracking handled directly by Fourthwall Inc.',
  trust2Title: 'Studio-Grade Blank Garments',
  trust2Body:
    '100% ring-spun garment-dyed Comfort Colors 1717 cotton tees, 31.5" desk mats, and ceramic mugs.',
  trust3Title: 'Harper Lossless Vault Archives',
  trust3Body:
    'Bit-for-bit lossless FLAC studio masters paired with 4K cover art, timed lyrics, prompts, and booklets.',
  trust4Title: 'Always Free to Stream First',
  trust4Body:
    'Every playable song streams 100% free in 320 kbps High-Quality MP3 inside The Listening Room.',

  // Browse / Search / Department Grid Controls
  heroAllEyebrow: 'RaggieSoft & Engine Room Records • Official Catalog',
  heroAllTitle: 'All Official Merchandise & Lossless Vaults',
  heroAllLead:
    'Filter across all 17 artist, literary, and gaming boutiques by department, product category, or price.',
  sectionBoutiquesTitle: 'All 17 Official Artist & Universe Stores',
  sectionBoutiquesSub:
    'Select any band, book series, or game property to enter its dedicated branded boutique.',
  sectionCatalogTitle: 'Browse Merchandise & Lossless Vaults',
  deptAll: 'All Departments',
  deptMusic: 'Music & Bands',
  deptWorlds: 'Books & Worlds',
  deptGames: 'Games & Studio',
  typeAll: 'All Categories',
  typeAlbumsAll: 'Lossless Albums (FLAC)',
  typeAlbumsWav: 'Studio Masters (FLAC / WAV)',
  typeAlbumsDigital: 'Digital Archives (MP3 / OGG)',
  typeBundles: 'Digital Album Bundles',
  typeShirts: 'Graphic Tees ($28)',
  typeMousepads: 'Desk Mats ($28)',
  typeMugs: 'Studio Mugs ($18)',
  typePhoneCases: 'Studio Mugs ($18)',
  typeStickers: 'Vinyl Stickers ($5.50)',
  typeDeskTech: 'Desk Mats & Mugs',
  sortLabel: 'Sort by:',
  sortFeatured: 'Featured',
  sortPriceAsc: 'Price: Low to High',
  sortPriceDesc: 'Price: High to Low',
  sortNameAsc: 'Name: A–Z',
  resultsShowing: 'Showing',
  searchForPrefix: 'Search:',

  breadcrumbStore: 'Store Home',
  visitSisterSite: 'Visit Official Site ↗',
  itemsCountSuffix: 'items',
  btnDetails: 'Quick View',
  btnAddToBag: 'Add to Bag',
  btnClose: 'Close',
  selectOptionLabel: 'Select Size / Model / Format:',
  previewItemNotice:
    'Preview Showcase Item — Ready to push to Fourthwall once approved. Add it to your Preview Bag to test sizing, quantities, and cart layout!',
  bagTitle: 'Your Shopping Bag',
  bagEmptyTitle: 'Your Shopping Bag is empty.',
  bagEmptySub: 'Select any album or physical merchandise item to test the Shopping Bag.',
  bagSubtotal: 'Estimated Subtotal',
  bagCheckoutLive: 'Checkout Securely with Fourthwall ↗',
  bagCheckoutPreview: 'Preview Checkout Summary (Catalog Review Mode)',
  bagClear: 'Clear Bag',
  bagMorNote:
    'Taxes & shipping calculated at checkout by Fourthwall Inc. (Merchant of Record). RaggieSoft never collects or stores your payment card details.',
  supportEyebrow: 'Customer Care • Fourthwall Merchant of Record',
  supportTitle: 'Order Support, Digital Downloads & Returns FAQ',
  supportLead:
    'All physical merchandise and paid digital master archives ordered through store.raggiesoft.com are processed, taxed, shipped, and supported directly by Fourthwall Inc. as the legal Merchant of Record.',
  supportBtnContact: 'Contact Fourthwall Order Support ↗',
  supportBtnFaq: 'Fourthwall Returns & Shipping FAQ ↗',
  supportBtnBack: '← Back to Store Home',
  footerBrandNotice:
    'RaggieSoft, RaggieSoft Media, Engine Room Records, Ocean View Archives, and RaggieSoft Story Crossroads are unincorporated personal brand names of Michael P. Ragsdale.',
  footerMorNotice:
    'Merchant of Record Notice: All physical merchandise and paid digital master orders placed through this storefront are processed, taxed, fulfilled, and supported directly by Fourthwall Inc. as the independent legal Merchant of Record. RaggieSoft never collects or stores payment card numbers.',
  footerFictionNotice:
    'Work of Fiction Disclaimer: All characters, bands (including The Stardust Engine, Crimson Node, Fractured Prisms, The Paper Wall, Mana Canvas, Firelight, The Arctic Symphony Project, and The Hoshizora Ensemble), biographies, universities (CPI, VDU), corporations (Apex Records, OmniCorp), transit agencies, and narrative events across RaggieSoft works are fictitious.'
};

export const STORE_LOCALES = {
  'en-us': EN_US
};
