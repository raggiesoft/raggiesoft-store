/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/src/data/boutiques-catalog.mjs
 * Property: https://store.raggiesoft.com (17-Boutique Multi-Universe Storefront)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The master taxonomy, Multi-Album Collector Bundle specification, and
 *   Harper-aligned Showcase Catalog generator for `store.raggiesoft.com`.
 *   Because Fourthwall's internal collections are flat, this module organizes
 *   every product across three orthogonal dimensions:
 *     1. `department`:  `'music'` | `'worlds'` | `'games-and-studio'`
 *     2. `boutique`:    One of our 17 custom-branded Artist, Book Saga, or Game
 *                       boutiques (each with its own transparent header emblem,
 *                       hero banner, accent color palette, and sister-site link).
 *     3. `productType`: `'albums'` | `'bundles'` | `'shirts'` | `'mousepads'` |
 *                       `'mugs'` | `'phone-cases'` | `'stickers'`
 *
 * ALIGNMENT WITH `harper.sh` (`harper/05-archiver.sh`):
 *   Every Engine Room Records album description and format edition matches the
 *   exact files Harper packs into `/raggiesoft-vaults/.../vault/archives/`:
 *     - Lossless FLAC Vault (`-flac.7z`, $12.00): Bit-for-bit lossless `.flac`
 *       studio masters + digital lyric & lore booklet (`lyrics/`, `metadata/`,
 *       `read-me.txt`) + open studio recreation prompts (`suno-prompts/`) + 4K
 *       cover art (`album-art.jpg`).
 *     - Standard Digital Archive (`-standard-archive.zip`, $8.00): Both LAME V0
 *       MP3 (`mp3/`) and Ogg Vorbis Q9 OGG (`ogg/`) + booklet + prompts + 4K art.
 *     - Studio Master WAV Vault (`-wav.7z`, $15.00): Uncompressed Broadcast Wave
 *       (`.wav`) studio renders stamped with US ISRC (`QTAHP`) headers + booklet
 *       + prompts + 4K art.
 * ============================================================================
 */

const CDN_ORIGIN = 'https://assets.raggiesoft.com';
const LOGO_BASE = `${CDN_ORIGIN}/raggiesoft-store/images/boutique-logos`;
const MOCKUP_BASE = `${CDN_ORIGIN}/raggiesoft-store/images/preview-mockups`;
const BUNDLE_IMG_BASE = `${CDN_ORIGIN}/raggiesoft-store/images/bundles`;

export const BOUTIQUES = [
  /* ------------------------------------------------------------------------
   * DEPARTMENT 1: MUSIC & BANDS (ENGINE ROOM RECORDS)
   * ------------------------------------------------------------------------ */
  {
    slug: 'the-stardust-engine',
    name: 'The Stardust Engine',
    department: 'music',
    accentHex: '#818cf8',
    tagline: '80s Synth-Rock & Independent Arena Prog • Est. 1985',
    summary:
      'Official Forger Nation vault and apparel shop for Ryan, Cassidy, and Holly O’Connell and twin cousins Evan and Tyler Wright—featuring Harper lossless FLAC studio master vaults, multi-album digital download bundles, Comfort Colors crew tees, and extended 31.5" studio desk mats.',
    logoUrl: `${LOGO_BASE}/the-stardust-engine.png`,
    heroUrl: `${CDN_ORIGIN}/engine-room-records/artists/the-stardust-engine/social-preview.jpg`,
    sisterUrl: 'https://stardust.raggiesoft.com'
  },
  {
    slug: 'crimson-node',
    name: 'Crimson Node',
    department: 'music',
    accentHex: '#f43f5e',
    tagline: 'Albemarle Garage Synth-Prog & Arena Rock',
    summary:
      'Official Albemarle Garage Studio shop for Crimson Node—home of the glowing twenty-sided crimson emblem, bit-for-bit lossless FLAC album masters, and heavyweight Comfort Colors crew apparel.',
    logoUrl: `${LOGO_BASE}/crimson-node.png`,
    heroUrl: `${CDN_ORIGIN}/engine-room-records/artists/crimson-node/social-preview.jpg`,
    sisterUrl: 'https://engineroom.raggiesoft.com/artists/crimson-node'
  },
  {
    slug: 'the-paper-wall',
    name: 'The Paper Wall',
    department: 'music',
    accentHex: '#f59e0b',
    tagline: 'The Literary Rock Storytellers • Multi-Act Concept Rock Operas',
    summary:
      'Official archive boutique for The Paper Wall—featuring full multi-book concept rock opera lossless masters (Guiding Stars, Static & Silence, The Eleventh Child), complete two-book opera bundles, and golden open-book crest apparel.',
    logoUrl: `${LOGO_BASE}/the-paper-wall.png`,
    heroUrl: `${CDN_ORIGIN}/engine-room-records/artists/the-paper-wall/social-preview.jpg`,
    sisterUrl: 'https://engineroom.raggiesoft.com/artists/the-paper-wall'
  },
  {
    slug: 'fractured-prisms',
    name: 'Fractured Prisms',
    department: 'music',
    accentHex: '#a78bfa',
    tagline: 'Transatlantic Post-Punk & Atmospheric Progressive Pop',
    summary:
      'Official boutique for Rhys and Claire Manning’s Fractured Prisms—home of Carnaby Street, 1883, Live at Independence Stadium lossless FLAC masters, and geometric prism Comfort Colors apparel.',
    logoUrl: `${LOGO_BASE}/fractured-prisms.png`,
    heroUrl: `${CDN_ORIGIN}/engine-room-records/artists/fractured-prisms/social-preview.jpg`,
    sisterUrl: 'https://engineroom.raggiesoft.com/artists/fractured-prisms'
  },
  {
    slug: 'mana-canvas',
    name: 'Mana Canvas',
    department: 'music',
    accentHex: '#38bdf8',
    tagline: '16-Bit Symphonic Chiptune & Progressive Fantasy Metal',
    summary:
      'Official Mana Canvas boutique bridging classic console RPG synthesis with live symphonic rock—featuring Runebreaker soundtrack lossless FLAC masters and panoramic stitched studio desk mats.',
    logoUrl: `${LOGO_BASE}/mana-canvas.png`,
    heroUrl: `${CDN_ORIGIN}/engine-room-records/artists/mana-canvas/social-preview.jpg`,
    sisterUrl: 'https://engineroom.raggiesoft.com/artists/mana-canvas'
  },
  {
    slug: 'firelight',
    name: 'Firelight',
    department: 'music',
    accentHex: '#c084fc',
    tagline: 'Symphonic Fantasy Rock Operas of the Twin Suns',
    summary:
      'Official Firelight boutique celebrating the orchestral rock world of The Silver Gauntlet of Aethel with contour die-cut twin-suns vinyl collectibles.',
    logoUrl: `${LOGO_BASE}/firelight.png`,
    heroUrl: `${CDN_ORIGIN}/engine-room-records/artists/firelight/social-preview.jpg`,
    sisterUrl: 'https://engineroom.raggiesoft.com/artists/firelight'
  },
  {
    slug: 'the-arctic-symphony-project',
    name: 'The Arctic Symphony Project',
    department: 'music',
    accentHex: '#34d399',
    tagline: 'Cinematic Winter Orchestral Rock & Solstice Suites',
    summary:
      'Official winter concert boutique for The Arctic Symphony Project—featuring A Symphony of Snow lossless FLAC studio masters and glossy black winter concert ceramic mugs.',
    logoUrl: `${LOGO_BASE}/the-arctic-symphony-project.png`,
    heroUrl: `${CDN_ORIGIN}/engine-room-records/artists/the-arctic-symphony-project/social-preview.jpg`,
    sisterUrl: 'https://engineroom.raggiesoft.com/artists/the-arctic-symphony-project'
  },
  {
    slug: 'the-hoshizora-ensemble',
    name: 'The Hoshizora Ensemble',
    department: 'music',
    accentHex: '#fbbf24',
    tagline: '1978 Seto Inland Sea Orchestral Pop & Maritime Suites',
    summary:
      'Official maritime concert boutique for The Hoshizora Ensemble—featuring Voyages on the Seto Inland Sea lossless FLAC masters and starlight-crested vinyl keepsakes.',
    logoUrl: `${LOGO_BASE}/the-hoshizora-ensemble.png`,
    heroUrl: `${CDN_ORIGIN}/engine-room-records/artists/the-hoshizora-ensemble/social-preview.jpg`,
    sisterUrl: 'https://engineroom.raggiesoft.com/artists/the-hoshizora-ensemble'
  },
  {
    slug: 'engine-room-records',
    name: 'Engine Room Records',
    department: 'music',
    accentHex: '#ef4444',
    tagline: 'Independent Record Label & Lossless Audio Division',
    summary:
      'Official label-wide studio gear from Engine Room Records—featuring the stamped iron gear seal printed on heavyweight garment-dyed Comfort Colors 1717 studio crew shirts.',
    logoUrl: `${LOGO_BASE}/engine-room-records.png`,
    heroUrl: `${CDN_ORIGIN}/engine-room-records/playlists/cosmic-tidal-lock-sound/social-preview.jpg`,
    sisterUrl: 'https://engineroom.raggiesoft.com'
  },

  /* ------------------------------------------------------------------------
   * DEPARTMENT 2: BOOKS & LITERARY WORLDS
   * ------------------------------------------------------------------------ */
  {
    slug: 'silver-gauntlet-of-aethel',
    name: 'The Silver Gauntlet of Aethel',
    department: 'worlds',
    accentHex: '#eab308',
    tagline: 'Epic Twin-Suns Fantasy Saga • Sunstead & The Highest Tower',
    summary:
      'Official saga boutique for The Silver Gauntlet of Aethel—featuring full-bleed 31.5" panoramic Twin-Suns Sunstead desk mats with stitched anti-fray borders.',
    logoUrl: `${LOGO_BASE}/silver-gauntlet-of-aethel.png`,
    heroUrl: `${CDN_ORIGIN}/raggiesoft-books/aethel/images/aethel-hero.jpg`,
    sisterUrl: 'https://books.raggiesoft.com/aethel-saga'
  },
  {
    slug: 'ocean-view-archives',
    name: 'Ocean View Archives',
    department: 'worlds',
    accentHex: '#3b82f6',
    tagline: 'Contemporary Literary Fiction & Illustrated Companion Novels',
    summary:
      'Official literary imprint shop for Ocean View Archives—celebrating our complete free library of illustrated contemporary and historical novels with glossy black reading-room ceramic mugs.',
    logoUrl: `${LOGO_BASE}/ocean-view-archives.png`,
    heroUrl: `${CDN_ORIGIN}/raggiesoft-books/images/library-hero/contemporary.jpg`,
    sisterUrl: 'https://books.raggiesoft.com'
  },
  {
    slug: 'story-crossroads',
    name: 'RaggieSoft Story Crossroads',
    department: 'worlds',
    accentHex: '#10b981',
    tagline: 'Interactive Branching Novels • Curated by Rowan & Iris Hawthorne',
    summary:
      'Official imprint boutique for RaggieSoft Story Crossroads—featuring the multi-way compass emblem fired onto glossy black 11oz and 15oz studio ceramic mugs.',
    logoUrl: `${LOGO_BASE}/story-crossroads.png`,
    heroUrl: `${CDN_ORIGIN}/raggiesoft-updates/images/og/og-entry-story-crossroads-and-cedar-run-launch.jpg`,
    sisterUrl: 'https://crossroads.raggiesoft.com'
  },
  {
    slug: 'cedar-run',
    name: 'Cedar Run',
    department: 'worlds',
    accentHex: '#22c55e',
    tagline: 'Pacific Northwest Wilderness Story Crossroads World',
    summary:
      'Official trailhead outfitter for Cedar Run—featuring panoramic 31.5" Milky Way alpine meadow desk mats built for writers, readers, and night-owl explorers.',
    logoUrl: `${LOGO_BASE}/cedar-run.png`,
    heroUrl: `${CDN_ORIGIN}/raggiesoft-books/images/scenes/cedar-run/e001/jun_2000_cedar_run_milky_way_starry_sky.jpg`,
    sisterUrl: 'https://cedarrun.raggiesoft.com'
  },
  {
    slug: 'project-knox',
    name: 'Project: KNOX',
    department: 'worlds',
    accentHex: '#06b6d4',
    tagline: 'The Quantum Directive Sci-Fi Thriller Trilogy',
    summary:
      'Official field-division boutique for Project: KNOX and The Quantum Directive trilogy—featuring tactical cyan insignia Comfort Colors heavyweight crew tees.',
    logoUrl: `${LOGO_BASE}/project-knox.png`,
    heroUrl: `${CDN_ORIGIN}/raggiesoft-books/images/library-hero/quantum-jessica.jpg`,
    sisterUrl: 'https://books.raggiesoft.com/knox'
  },

  /* ------------------------------------------------------------------------
   * DEPARTMENT 3: GAMES, DESKTOP APPS & STUDIO
   * ------------------------------------------------------------------------ */
  {
    slug: 'runebreaker',
    name: 'Runebreaker',
    department: 'games-and-studio',
    accentHex: '#f97316',
    tagline: '16-Bit Fantasy Action-RPG & Novelization Universe',
    summary:
      'Official adventurer’s shop for Runebreaker—featuring full-bleed 31.5" gauntlet battle-art extended gaming desk mats with stitched borders.',
    logoUrl: `${LOGO_BASE}/runebreaker.png`,
    heroUrl: `${CDN_ORIGIN}/raggiesoft-books/images/scenes/runebreaker/e001-c002-p004-runebreaker-gauntlet.jpg`,
    sisterUrl: 'https://books.raggiesoft.com/runebreaker'
  },
  {
    slug: 'storetrainer',
    name: 'RaggieSoft StoreTrainer',
    department: 'games-and-studio',
    accentHex: '#14b8a6',
    tagline: 'Quantum OS 98 Retro Save-Game Trainer & Desktop Classic',
    summary:
      'Official retro-computing boutique for RaggieSoft StoreTrainer—celebrating 1998 desktop nostalgia with weatherproof contour die-cut ST98 vinyl emblems.',
    logoUrl: `${LOGO_BASE}/storetrainer.png`,
    heroUrl: `${CDN_ORIGIN}/storetrainer/screenshots/storetrainer-v2-library-dark.png`,
    sisterUrl: 'https://storetrainer.raggiesoft.com'
  },
  {
    slug: 'raggiesoft',
    name: 'RaggieSoft Official',
    department: 'games-and-studio',
    accentHex: '#3b82f6',
    tagline: 'Official RaggieSoft Ecosystem Apparel & Desk Gear',
    summary:
      'Official flagship gear celebrating the RaggieSoft creative and desktop ecosystem—heavyweight garment-dyed Comfort Colors 1717 crew tees in Pepper, Black, and True Navy.',
    logoUrl: `${CDN_ORIGIN}/raggiesoft-store/images/store-home-icon.png`,
    heroUrl: `${CDN_ORIGIN}/raggiesoft-store/images/og/og-store-home.jpg`,
    sisterUrl: 'https://raggiesoft.com'
  }
];

/**
 * Canonical Multi-Album Collector Bundle definitions.
 * Only bundles whose `requiredAlbumSlugs` are 100% audio-complete are ever
 * exposed on `store.raggiesoft.com` or paired with Fourthwall checkout promos!
 */
export const ERA_BUNDLE_SPECS = [
  {
    slug: 'the-freedom-era-collection',
    promoCode: 'FREEDOMVAULT',
    boutique: 'the-stardust-engine',
    artistName: 'The Stardust Engine',
    title: 'The "Freedom Era" Collection (5-Album Digital Download Bundle)',
    requiredAlbumSlugs: [
      '1995-the-warehouse-tapes',
      '1996-ad-astra-single',
      '1997-hard-reset',
      '1997-forger-nation-war-chest',
      '2001-midnight-drivers'
    ],
    flacBundlePrice: 38,
    flacCompareAt: 60,
    flacDiscountUsd: 22,
    wavPrice: 45,
    wavCompareAt: 75,
    stdPrice: 25,
    stdCompareAt: 40,
    savingsPct: 37,
    image: `${BUNDLE_IMG_BASE}/the-freedom-era-collection.jpg?v=52698afd`,
    lead: 'The sound of absolute independence (Instant Digital Download — Electronic Audio Files Only, No Physical CD or Vinyl). After voiding their oppressive contract with Apex Records, The Stardust Engine retreated to a concrete warehouse studio and forged their five-album independent renaissance (58 lossless FLAC tracks total).',
    subsidy:
      'In 1997, a coalition of major labels filed an antitrust injunction against Engine Room Records over Hard Reset’s low fan-first pricing—and failed. Acting as manager, Holly O’Connell subsidized the release through family Treasury Bond yields. Adding this digital download bundle places all five downloadable Harper Lossless FLAC Master Vaults into your bag with an automatic $22.00 Engine Room Subsidy discount.',
    albums: [
      'The Warehouse Tapes (1995) – 6-track underground EP',
      'Escape Velocity: Ad Astra (1996) – 5-track progressive rock suite',
      'Hard Reset (1997) – 16-track double album comeback',
      'Forger Nation War Chest (1997) – 17-track retrospective',
      'Midnight Drivers (2001) – 14-track retro-engineered concept album'
    ]
  },
  {
    slug: 'the-apex-cold-war-collection',
    promoCode: 'APEXCOLDVAULT',
    boutique: 'the-stardust-engine',
    artistName: 'The Stardust Engine',
    title: 'The Apex "Cold War" Collection (3-Album Digital Download Bundle)',
    requiredAlbumSlugs: ['1987-electric-color', '1989-neon-hearts', '1990-live-in-chicago'],
    flacBundlePrice: 27,
    flacCompareAt: 36,
    flacDiscountUsd: 9,
    wavPrice: 32,
    wavCompareAt: 45,
    stdPrice: 18,
    stdCompareAt: 24,
    savingsPct: 25,
    image: `${BUNDLE_IMG_BASE}/the-apex-cold-war-collection.jpg?v=2a63fc0d`,
    lead: 'The complete corporate years (1987–1990) as an Instant Digital Download (Electronic Audio Files Only — No Physical CD or Vinyl). Collects the studio-mandated synth-pop hits of Electric Color and Neon Hearts alongside the fiery 1990 Live in Chicago vault recording (32 lossless FLAC tracks total).',
    subsidy:
      'Reclaimed digital masters priced directly for Forger Nation without major-label markup—adds all three downloadable Harper Lossless FLAC Master Vaults to your bag with a $9.00 bundle discount.',
    albums: [
      'Electric Color (1987) – 13-track breakout debut',
      'Neon Hearts (1989) – 12-track sophomore album',
      'Live in Chicago (1990) – 7-track vault live recording'
    ]
  },
  {
    slug: 'static-and-silence-complete-opera-bundle',
    promoCode: 'STATICVAULT',
    boutique: 'the-paper-wall',
    artistName: 'The Paper Wall',
    title: 'Static & Silence — Complete Two-Book Rock Opera (Digital Download Bundle)',
    requiredAlbumSlugs: ['2001-static-and-silence-book-1', '2001-static-and-silence-book-2'],
    flacBundlePrice: 19,
    flacCompareAt: 24,
    flacDiscountUsd: 5,
    wavPrice: 24,
    wavCompareAt: 30,
    stdPrice: 13,
    stdCompareAt: 16,
    savingsPct: 21,
    image: `${BUNDLE_IMG_BASE}/static-and-silence-complete-opera-bundle.jpg?v=96d29aeb`,
    lead: 'Instant Digital Download (Electronic Audio Files Only — No Physical CD or Vinyl). Both acts of The Paper Wall’s cross-country 2001 theatrical rock opera (Book 1: The Long Road West & Book 2: The Journey Home — 31 lossless FLAC tracks total) in one downloadable digital archive set.',
    subsidy:
      'Adds both downloadable Harper Lossless FLAC Master Vaults (including full digital librettos, timed lyrics, studio prompts, and 4K digital cover art) to your bag with a $5.00 two-book opera discount.',
    albums: [
      'Static & Silence, Book 1: The Long Road West (2001) – 16 tracks',
      'Static & Silence, Book 2: The Journey Home (2001) – 15 tracks'
    ]
  },
  {
    slug: 'eleventh-child-complete-opera-bundle',
    promoCode: 'ELEVENTHVAULT',
    boutique: 'the-paper-wall',
    artistName: 'The Paper Wall',
    title: 'The Eleventh Child — Complete Two-Book Rock Opera (Digital Download Bundle)',
    requiredAlbumSlugs: ['2003-eleventh-child-book-1', '2003-eleventh-child-book-2'],
    flacBundlePrice: 19,
    flacCompareAt: 24,
    flacDiscountUsd: 5,
    wavPrice: 24,
    wavCompareAt: 30,
    stdPrice: 13,
    stdCompareAt: 16,
    savingsPct: 21,
    image: `${BUNDLE_IMG_BASE}/eleventh-child-complete-opera-bundle.jpg?v=f1537b7e`,
    lead: 'Instant Digital Download (Electronic Audio Files Only — No Physical CD or Vinyl). Both volumes of The Paper Wall’s 2003 resilience rock opera (Book 1: System.Crash & Book 2: System.Restore — 32 lossless FLAC tracks total) paired with complete digital librettos.',
    subsidy:
      'Adds both downloadable Harper Lossless FLAC Master Vaults (including full digital librettos, timed lyrics, studio prompts, and 4K digital cover art) to your bag with a $5.00 two-book opera discount.',
    albums: [
      'The Eleventh Child, Book 1: System.Crash (2003) – 18 tracks',
      'The Eleventh Child, Book 2: System.Restore (2003) – 14 tracks'
    ]
  },
  {
    slug: 'silver-gauntlet-trilogy-soundtrack-bundle',
    promoCode: 'AETHELVAULT',
    boutique: 'firelight',
    artistName: 'Firelight',
    title: 'The Silver Gauntlet of Aethel — Complete Trilogy Score Bundle',
    requiredAlbumSlugs: [
      '2017-silver-gauntlet-of-aethel-book-i',
      '2017-silver-gauntlet-of-aethel-book-ii',
      '2017-silver-gauntlet-of-aethel-book-iii'
    ],
    flacBundlePrice: 27,
    flacCompareAt: 36,
    flacDiscountUsd: 9,
    wavPrice: 32,
    wavCompareAt: 45,
    stdPrice: 18,
    stdCompareAt: 24,
    savingsPct: 25,
    image: `${CDN_ORIGIN}/engine-room-records/artists/firelight/2017-silver-gauntlet-of-aethel/album-art.jpg`,
    lead: 'Every recorded symphonic fantasy rock movement from Firelight’s Twin-Suns saga bundled with 4K trilogy cover art and lore notes.',
    subsidy: 'Direct-to-fan collector bundle across the Aethel recordings.',
    albums: [
      'The Silver Gauntlet of Aethel (Book I, Book II & Book III Symphonic Editions)'
    ]
  }
];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates the canonical HTML description for a Multi-Album Collector Bundle,
 * accurately reflecting Harper's Lossless FLAC Master Vault archives.
 */
export function buildBundleDescriptionHtml(b) {
  const olHtml = b.albums.map((a) => `<li><strong>${escapeHtml(a)}</strong></li>`).join('');
  return [
    `<p><strong>Engine Room Records: Multi-Album Lossless Digital Download Bundle (Instant Electronic Delivery — No Physical CD or Vinyl)</strong></p>`,
    `<p>${escapeHtml(b.lead)}</p>`,
    `<p><strong>THE ENGINE ROOM SUBSIDY (PROMO CODE: <code>${escapeHtml(b.promoCode)}</code>)</strong><br>${escapeHtml(b.subsidy)}</p>`,
    `<p><strong>INCLUDED ALBUM VAULTS</strong></p>`,
    `<ol>${olHtml}</ol>`,
    `<p><strong>THE HARPER LOSSLESS VAULT PAYLOAD (PER ALBUM)</strong></p>`,
    `<ul>`,
    `<li><strong>Bit-for-Bit Lossless FLAC Masters:</strong> Pure lossless FLAC studio renders with embedded track metadata, US ISRC codes, and cover art.</li>`,
    `<li><strong>Complete Digital Booklets &amp; Timed Lyrics:</strong> Full lyrics, synchronized sing-along timing files, studio metadata sheets, and archivist liner notes.</li>`,
    `<li><strong>Personal-Use Collector License:</strong> All enclosed lossless FLAC studio audio masters are Copyright &copy; Michael P. Ragsdale (Engine Room Records) &mdash; All Rights Reserved for your personal DRM-free listening and backup across your devices (public redistribution prohibited).</li>`,
    `<li><strong>Open Studio Recreation Prompts &amp; 4K Cover Art:</strong> Includes open CC BY-SA 4.0 studio prompt sheets, lyrics, and 4K cover sleeves for every release in a high-efficiency solid archive (opens free with 7-Zip on Windows or Keka on Mac).</li>`,
    `</ul>`,
    `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
    `<p><em><strong>In-Universe:</strong> ${escapeHtml(b.artistName)} is a fictional musical project within the RaggieSoft universe.<br><strong>Real-World:</strong> Original digital audio release (2026) by Michael P. Ragsdale under Engine Room Records.</em></p>`
  ].join('\n');
}

/**
 * Generates ONE unified Album listing per 100%-complete album in `catalog.json`,
 * aligned with `harper.sh` (`Lossless FLAC`, `LAME V0 MP3 + Vorbis Q9 OGG`, and
 * `Uncompressed BWF WAV`).
 */
function buildAlbumPreviewProducts(errAlbums, validBoutiqueSlugs) {
  const out = [];

  for (const album of errAlbums) {
    const artistSlug = String(album.artistSlug || '').trim();
    if (!validBoutiqueSlugs.has(artistSlug)) continue;

    const allTracks = Array.isArray(album.tracks) ? album.tracks : [];
    if (allTracks.length === 0 || !allTracks.every((t) => Boolean(t.isPlayable))) {
      continue;
    }

    const olItems = allTracks
      .map(
        (t) =>
          `<li><strong>${escapeHtml(t.title)}${t.version ? ` (${escapeHtml(t.version)})` : ''}</strong> &ndash; ${escapeHtml(t.duration || '0:00')}</li>`
      )
      .join('');

    const artworkUrl = album.artwork || '';
    const yearStr = escapeHtml(album.year || '');
    const artistName = escapeHtml(album.artist || artistSlug);
    const albumTitle = escapeHtml(album.title || album.slug);
    const albumDesc = escapeHtml(album.description || '');

    const unifiedDescHtml = [
      `<p><strong>Engine Room Records: Official Harper Album Vault (FLAC, Apple Lossless, WAV, MP3 &amp; OGG)</strong></p>`,
      `<p>Collect the complete ${yearStr} release <em>${albumTitle}</em> by ${artistName}, packed directly by our in-house Harper mastering archiver with complete lyrics, studio metadata, open recreation prompts, and 4K cover art.</p>`,
      albumDesc ? `<p>${albumDesc}</p>` : '',
      `<p><strong>OFFICIAL TRACKLISTING (${allTracks.length} TRACKS)</strong></p>`,
      `<ol>${olItems}</ol>`,
      `<p><strong>HARPER VAULT ARCHIVE FORMATS</strong></p>`,
      `<ul>`,
      `<li><strong>Standard Digital Archive ($8.00):</strong> Dual High-Fidelity LAME V0 MP3 and Ogg Vorbis Q9 OGG folders + booklet + timed lyrics + prompts + 4K cover art in a standard ZIP archive.</li>`,
      `<li><strong>Audiophile Lossless FLAC Vault ($12.00):</strong> Bit-for-bit lossless FLAC studio masters for all ${allTracks.length} tracks + complete lyric &amp; lore booklet + timed lyrics + studio recreation prompts + 4K cover art in a high-efficiency solid archive.</li>`,
      `<li><strong>Apple Lossless Master Vault ($12.00):</strong> Bit-for-bit lossless ALAC (.m4a) audio masters ready for Apple Music, Finder, iPhone, iPad, Mac, and CarPlay + booklet + timed lyrics + prompts + 4K cover art in a standard ZIP archive.</li>`,
      `<li><strong>Studio Master WAV Vault ($15.00):</strong> Uncompressed Broadcast Wave studio master WAV renders stamped with US ISRC headers + booklet + prompts + 4K cover art.</li>`,
      `<li><strong>Personal-Use Collector License:</strong> All four Collector Vault audio editions above are Copyright &copy; Michael P. Ragsdale (Engine Room Records) &mdash; All Rights Reserved for personal DRM-free ownership (while the separate 128 kbps MP3 Community Edition, lyrics, and studio prompts remain open under CC BY-SA 4.0).</li>`,
      `</ul>`,
      `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
      `<p><em><strong>In-Universe:</strong> ${artistName} is a fictional musical project operating within the narrative universe of RaggieSoft.<br><strong>Real-World:</strong> Original digital audio release (2026) by Michael P. Ragsdale under Engine Room Records, co-produced using a commercial Suno license. (Every finished song also streams free anytime in <a href="https://music.raggiesoft.com/${encodeURIComponent(artistSlug)}/${encodeURIComponent(album.slug)}">RaggieSoft Engine Room</a>.)</em></p>`
    ]
      .filter(Boolean)
      .join('\n');

    out.push({
      id: `preview-album-${album.slug}`,
      canonicalKey: `album-${album.slug}`,
      albumSlug: album.slug,
      slug: `${album.slug}-lossless-flac-vault`,
      name: `${album.title}${album.year ? ` (${album.year})` : ''}`,
      department: 'music',
      boutique: artistSlug,
      productType: 'albums',
      badgeLabel: '4 Harper Formats',
      descriptionHtml: unifiedDescHtml,
      available: true,
      minPrice: 8,
      maxPrice: 15,
      currency: 'USD',
      primaryImage: artworkUrl,
      variants: [
        {
          id: `var-std-${album.slug}`,
          name: 'Standard Digital Archive (LAME V0 MP3 + Vorbis Q9 OGG + Booklet + 4K Art — .zip)',
          available: true,
          price: 8,
          currency: 'USD'
        },
        {
          id: `var-flac-${album.slug}`,
          name: 'Audiophile Lossless FLAC Vault (FLAC + Booklet + Prompts + 4K Art)',
          available: true,
          price: 12,
          currency: 'USD'
        },
        {
          id: `var-alac-${album.slug}`,
          name: 'Apple Lossless Master Vault (ALAC .m4a + Booklet + Prompts + 4K Art — .zip)',
          available: true,
          price: 12,
          currency: 'USD'
        },
        {
          id: `var-wav-${album.slug}`,
          name: 'Studio Master WAV Vault (Uncompressed WAV + Booklet + Prompts + 4K Art)',
          available: true,
          price: 15,
          currency: 'USD'
        }
      ],
      collections: [artistSlug, 'albums'],
      isSampleBlueprint: true
    });
  }

  return out;
}

/**
 * Builds Multi-Album Collector Bundle cards for all 100%-complete era & opera sets.
 */
function buildEraBundles(completeAlbumSlugs) {
  const completeBundles = ERA_BUNDLE_SPECS.filter((b) =>
    (b.requiredAlbumSlugs || []).every((reqSlug) => completeAlbumSlugs.has(reqSlug))
  );

  return completeBundles.map((b) => ({
    id: `preview-bundle-${b.slug}`,
    canonicalKey: `bundle-${b.slug}`,
    slug: b.slug,
    name: b.title,
    department: 'music',
    boutique: b.boutique,
    productType: 'bundles',
    badgeLabel: 'Digital Download Bundle',
    descriptionHtml: buildBundleDescriptionHtml(b),
    available: true,
    minPrice: b.flacBundlePrice,
    maxPrice: b.flacBundlePrice,
    compareAtMin: b.flacCompareAt,
    compareAtMax: b.flacCompareAt,
    savingsPct: b.savingsPct,
    bundlePromoCode: b.promoCode,
    requiredAlbumSlugs: b.requiredAlbumSlugs,
    currency: 'USD',
    primaryImage: b.image,
    variants: [
      {
        id: `var-bundle-flac-${b.slug}`,
        name: `Instant Digital Download — ${b.requiredAlbumSlugs.length}-Album Lossless FLAC Bundle (Promo: ${b.promoCode})`,
        available: true,
        price: b.flacBundlePrice,
        currency: 'USD'
      }
    ],
    collections: [b.boutique, 'albums', 'bundles'],
    isSampleBlueprint: true
  }));
}

/**
 * Generates the physical POD showcase blueprint items across all 17 boutiques.
 */
function buildPhysicalMerchForBoutiques() {
  const teeSizes = ['S', 'M', 'L', 'XL', '2XL', '3XL'];
  const items = [];

  for (const b of BOUTIQUES) {
    const bName = escapeHtml(b.name);
    const deptLabel =
      b.department === 'music'
        ? 'Engine Room Records'
        : b.department === 'worlds'
          ? 'Ocean View Archives & Story Crossroads'
          : 'RaggieSoft';

    // 1. Comfort Colors 1717 Crew Tee ($28.00)
    items.push({
      id: `preview-tee-${b.slug}`,
      canonicalKey: `tee-${b.slug}`,
      slug: `${b.slug}-comfort-colors-crew-tee`,
      name: `${b.name} — Heavyweight Crew Tee`,
      department: b.department,
      boutique: b.slug,
      productType: 'shirts',
      badgeLabel: 'Crew Tee',
      descriptionHtml: [
        `<p><strong>Official ${escapeHtml(deptLabel)} Apparel</strong></p>`,
        `<p>Printed on heavyweight garment-dyed Comfort Colors 1717 ring-spun cotton for a soft, lived-in fit from the very first wear, anchored by the official <strong>${bName}</strong> insignia.</p>`,
        `<ul>`,
        `<li><strong>Graphic:</strong> Official ${bName} High-Definition Front Emblem</li>`,
        `<li><strong>Garment:</strong> Comfort Colors 1717 (100% ring-spun garment-dyed cotton in Pepper, Black, and True Navy)</li>`,
        `<li><strong>Fit:</strong> Relaxed unisex crew-neck fit (Sizes S–3XL)</li>`,
        `<li><strong>Fulfillment:</strong> Printed to order and shipped by Fourthwall Inc.</li>`,
        `</ul>`,
        `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
        `<p><em><strong>Real-World:</strong> Print-on-demand physical apparel featuring original RaggieSoft artwork by Michael P. Ragsdale, fulfilled by Fourthwall.</em></p>`
      ].join('\n'),
      available: true,
      minPrice: 28,
      currency: 'USD',
      primaryImage: `${MOCKUP_BASE}/${b.slug}-tee.jpg`,
      variants: teeSizes.map((sz) => ({
        id: `var-tee-${b.slug}-${sz.toLowerCase()}`,
        name: `Pepper / Size ${sz}`,
        available: true,
        price: sz === '2XL' ? 30 : sz === '3XL' ? 32 : 28,
        currency: 'USD'
      })),
      collections: [b.slug, 'shirts'],
      isSampleBlueprint: true
    });

    // 2. Extended Panoramic Desk Mat 15.5" x 31.5" ($28.00)
    items.push({
      id: `preview-pad-${b.slug}`,
      canonicalKey: `pad-${b.slug}`,
      slug: `${b.slug}-extended-studio-desk-mat`,
      name: `${b.name} — Extended Studio Desk Mat (31.5" × 15.5")`,
      department: b.department,
      boutique: b.slug,
      productType: 'mousepads',
      badgeLabel: '31.5" Desk Mat',
      descriptionHtml: [
        `<p><strong>Official ${escapeHtml(deptLabel)} Desk &amp; Studio Gear</strong></p>`,
        `<p>Anchor your desk or mixing console with full-bleed widescreen artwork from <strong>${bName}</strong> across an expansive 31.5" × 15.5" surface, finished with anti-fray stitched edges and a non-slip natural rubber base.</p>`,
        `<ul>`,
        `<li><strong>Dimensions:</strong> Extended Widescreen 31.5" × 15.5"</li>`,
        `<li><strong>Surface:</strong> Low-friction micro-woven polyester cloth calibrated for optical and laser mice</li>`,
        `<li><strong>Base:</strong> Grippy non-slip natural rubber backing with stitched edges</li>`,
        `</ul>`,
        `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
        `<p><em><strong>Real-World:</strong> Print-on-demand desk mat featuring original RaggieSoft artwork by Michael P. Ragsdale, fulfilled by Fourthwall.</em></p>`
      ].join('\n'),
      available: true,
      minPrice: 28,
      maxPrice: 28,
      currency: 'USD',
      primaryImage: `${MOCKUP_BASE}/${b.slug}-mousepad.jpg`,
      variants: [
        {
          id: `var-pad-${b.slug}-31x15`,
          name: 'Extended Studio Desk Mat (31.5" × 15.5")',
          available: true,
          price: 28,
          currency: 'USD'
        }
      ],
      collections: [b.slug, 'mousepads'],
      isSampleBlueprint: true
    });

    // 3. Black Glossy Ceramic Studio Mug ($18.00 / $19.55)
    items.push({
      id: `preview-mug-${b.slug}`,
      canonicalKey: `mug-${b.slug}`,
      slug: `${b.slug}-glossy-studio-ceramic-mug`,
      name: `${b.name} — Black Glossy Studio Mug`,
      department: b.department,
      boutique: b.slug,
      productType: 'mugs',
      badgeLabel: 'Studio Mug',
      descriptionHtml: [
        `<p><strong>Official ${escapeHtml(deptLabel)} Studio Drinkware</strong></p>`,
        `<p>Enjoy a steaming mug of hot chocolate during late-night reading or mixing sessions with the official dual-sided <strong>${bName}</strong> glossy black ceramic mug.</p>`,
        `<ul>`,
        `<li><strong>Design:</strong> Dual-sided ${bName} Emblem &amp; Nameplate</li>`,
        `<li><strong>Material:</strong> Durable black glossy ceramic (11oz and 15oz sizes)</li>`,
        `<li><strong>Care:</strong> Lead- and BPA-free ceramic construction</li>`,
        `</ul>`,
        `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
        `<p><em><strong>Real-World:</strong> Print-on-demand ceramic drinkware featuring original RaggieSoft artwork by Michael P. Ragsdale, fulfilled by Fourthwall.</em></p>`
      ].join('\n'),
      available: true,
      minPrice: 18,
      maxPrice: 19.55,
      currency: 'USD',
      primaryImage: `${MOCKUP_BASE}/${b.slug}-case.jpg`,
      variants: [
        {
          id: `var-mug-${b.slug}-11oz`,
          name: 'Black / 11oz',
          available: true,
          price: 18,
          currency: 'USD'
        },
        {
          id: `var-mug-${b.slug}-15oz`,
          name: 'Black / 15oz',
          available: true,
          price: 19.55,
          currency: 'USD'
        }
      ],
      collections: [b.slug, 'mugs'],
      isSampleBlueprint: true
    });

    // 4. Contour Die-Cut Vinyl Sticker ($5.50 / $6.00)
    items.push({
      id: `preview-sticker-${b.slug}`,
      canonicalKey: `sticker-${b.slug}`,
      slug: `${b.slug}-die-cut-vinyl-sticker`,
      name: `${b.name} — Die-Cut Vinyl Sticker`,
      department: b.department,
      boutique: b.slug,
      productType: 'stickers',
      badgeLabel: 'Die-Cut Sticker',
      descriptionHtml: [
        `<p><strong>Official ${escapeHtml(deptLabel)} Collectibles</strong></p>`,
        `<p>Weatherproof, UV-laminated contour die-cut satin vinyl sticker featuring the official <strong>${bName}</strong> emblem—built for laptops, guitar cases, flight trunks, and water bottles.</p>`,
        `<ul>`,
        `<li><strong>Material:</strong> Thick weather-resistant satin-finish laminated vinyl</li>`,
        `<li><strong>Cut:</strong> Precision contour die-cut with easy-peel backing</li>`,
        `</ul>`
      ].join('\n'),
      available: true,
      minPrice: 5.5,
      maxPrice: 5.98,
      currency: 'USD',
      primaryImage: `${MOCKUP_BASE}/${b.slug}-sticker.jpg`,
      variants: [
        {
          id: `var-sticker-${b.slug}-3in`,
          name: 'Satin / 3" × 3"',
          available: true,
          price: 5.5,
          currency: 'USD'
        },
        {
          id: `var-sticker-${b.slug}-4in`,
          name: 'Satin / 4" × 4"',
          available: true,
          price: 5.98,
          currency: 'USD'
        }
      ],
      collections: [b.slug, 'stickers'],
      isSampleBlueprint: true
    });
  }

  return items;
}

/**
 * Builds the complete multi-boutique Preview Showcase Catalog spanning all 17
 * boutiques, 28 audio-complete albums, 4 multi-album bundles, and physical POD gear.
 */
export function buildPreviewShowcaseCatalog(errAlbums = []) {
  const validBoutiqueSlugs = new Set(BOUTIQUES.map((b) => b.slug));
  const albumProducts = buildAlbumPreviewProducts(errAlbums, validBoutiqueSlugs);
  const completeAlbumSlugs = new Set(
    errAlbums
      .filter((a) => Array.isArray(a.tracks) && a.tracks.length > 0 && a.tracks.every((t) => Boolean(t.isPlayable)))
      .map((a) => String(a.slug || ''))
  );
  const eraBundles = buildEraBundles(completeAlbumSlugs);
  const podMerch = buildPhysicalMerchForBoutiques();

  const shirts = podMerch.filter((p) => p.productType === 'shirts');
  const pads = podMerch.filter((p) => p.productType === 'mousepads');
  const mugs = podMerch.filter((p) => p.productType === 'mugs');
  const stickers = podMerch.filter((p) => p.productType === 'stickers');

  const buckets = [eraBundles, shirts, albumProducts, pads, mugs, stickers];
  const maxLen = Math.max(...buckets.map((b) => b.length));
  const interleaved = [];
  for (let i = 0; i < maxLen; i++) {
    for (const bucket of buckets) {
      if (i < bucket.length) interleaved.push(bucket[i]);
    }
  }
  return interleaved;
}
