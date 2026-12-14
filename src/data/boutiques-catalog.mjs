/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/src/data/boutiques-catalog.mjs
 * Property: https://store.raggiesoft.com (17-Boutique Multi-Universe Storefront)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The master taxonomy and Preview Showcase Catalog generator for
 *   `store.raggiesoft.com`. Because Fourthwall's internal collections are flat,
 *   this module organizes products across three orthogonal dimensions:
 *     1. `department`: `'music'` | `'worlds'` | `'games-and-studio'`
 *     2. `boutique`:   One of our 17 custom-branded Artist, Book Saga, or Game
 *                      boutiques (each with its own transparent header emblem,
 *                      hero banner, accent color palette, and sister-site link).
 *     3. `productType`: `'albums-wav'` | `'albums-digital'` | `'bundles'` |
 *                      `'shirts'` | `'mousepads'` | `'phone-cases'` | `'stickers'`
 *
 *   During `?preview=1` review (before items are pushed to Fourthwall's API),
 *   `buildPreviewShowcaseCatalog()` combines `catalog.json` (all playable
 *   Engine Room Records albums) with our 68 deterministic studio POD mockups
 *   so Michael can inspect every boutique header, category filter, 5-part album
 *   description, size/model selector, and Shopping Bag interaction end to end!
 * ============================================================================
 */

const CDN_ORIGIN = 'https://assets.raggiesoft.com';
const LOGO_BASE = `${CDN_ORIGIN}/raggiesoft-store/images/boutique-logos`;
const MOCKUP_BASE = `${CDN_ORIGIN}/raggiesoft-store/images/preview-mockups`;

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
      'Official Forger Nation vault and apparel shop for Ryan, Cassidy, and Holly O’Connell and twin cousins Evan and Tyler Wright—featuring uncompressed studio masters, era collections, Comfort Colors crew tees, and hardware shells.',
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
      'Official Albemarle Garage Studio shop for Crimson Node—home of the glowing twenty-sided crimson emblem, uncompressed WAV masters, desk mats, clear iPhone shells, and crew apparel.',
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
      'Official archive boutique for The Paper Wall—featuring full multi-book concept rock opera masters (Guiding Stars, Static & Silence, The Eleventh Child) and golden open-book crest merchandise.',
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
      'Official boutique for Rhys and Claire Manning’s Fractured Prisms—home of Carnaby Street, 1883, Live at Independence Stadium lossless masters, and geometric prism apparel.',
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
      'Official Mana Canvas boutique bridging classic console RPG synthesis with live symphonic rock—featuring Runebreaker soundtrack masters, stitched desk mats, and crest gear.',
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
      'Official Firelight boutique featuring the sweeping orchestral rock trilogy recordings of The Silver Gauntlet of Aethel alongside twin-suns apparel and accessories.',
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
      'Official winter concert boutique for The Arctic Symphony Project—featuring A Symphony of Snow and Tales from the Solstice studio master vaults and aurora-accented merchandise.',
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
      'Official maritime concert boutique for The Hoshizora Ensemble—featuring Voyages on the Seto Inland Sea lossless masters and starlight-crested studio keepsakes.',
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
      'Official label-wide studio gear from Engine Room Records—featuring the stamped iron gear seal across Comfort Colors studio crew shirts, mixing-desk mousepads, iPhone shells, and vinyl stickers.',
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
      'Official saga boutique for The Silver Gauntlet of Aethel—featuring panoramic widescreen fantasy desk mats, royal crest crew tees, clear iPhone shells, and die-cut vinyl emblems.',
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
      'Official literary imprint shop for Ocean View Archives—celebrating our complete free library of illustrated contemporary and historical novels with coastal reading-room apparel and desk accessories.',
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
      'Official imprint boutique for RaggieSoft Story Crossroads—featuring the multi-way compass emblem across garment-dyed tees, writer’s desk mats, phone shells, and laptop stickers.',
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
      'Official trailhead outfitter for Cedar Run—featuring Milky Way alpine meadow desk mats, campfire crest crew tees, trail-tough iPhone shells, and die-cut wilderness stickers.',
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
      'Official field-division boutique for Project: KNOX and The Quantum Directive trilogy—featuring tactical cyan insignia tees, command-desk mousepads, clear hardware shells, and stickers.',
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
      'Official adventurer’s shop for Runebreaker—featuring gauntlet battle-art desk mats, retro 16-bit crest tees, clear iPhone shells, and die-cut rune stickers.',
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
      'Official retro-computing boutique for RaggieSoft StoreTrainer—celebrating 1998 desktop nostalgia with Quantum OS 98 desk mats, ST98 badge tees, phone shells, and stickers.',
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
      'Official flagship gear celebrating the RaggieSoft creative and desktop ecosystem—Comfort Colors crew tees, stitched studio desk mats, clear hardware shells, and die-cut emblems.',
    logoUrl: `${LOGO_BASE}/raggiesoft.png`,
    heroUrl: `${CDN_ORIGIN}/raggiesoft-store/images/og/og-store-home.jpg`,
    sisterUrl: 'https://raggiesoft.com'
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
 * Generates ONE unified Album listing per 100%-complete album in `catalog.json`,
 * offering both `$8.00 Standard Digital (320 kbps MP3)` and `$15.00 Lossless Studio
 * Master (.wav)` variants inside a single card (zero duplicate album cards, and zero
 * incomplete albums!).
 */
function buildAlbumPreviewProducts(errAlbums, validBoutiqueSlugs) {
  const out = [];

  for (const album of errAlbums) {
    const artistSlug = String(album.artistSlug || '').trim();
    if (!validBoutiqueSlugs.has(artistSlug)) continue;

    // Defense-in-depth completeness gate: every track in the album manifest MUST be playable!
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
      `<p><strong>Engine Room Records: Official Album Archive (MP3 &amp; Lossless .wav)</strong></p>`,
      `<p>Collect the complete ${yearStr} release <em>${albumTitle}</em> by ${artistName} in your choice of portable High-Quality Digital MP3 or uncompressed Lossless Studio Master WAV.</p>`,
      albumDesc ? `<p>${albumDesc}</p>` : '',
      `<p><strong>OFFICIAL TRACKLISTING (${allTracks.length} TRACKS)</strong></p>`,
      `<ol>${olItems}</ol>`,
      `<p><strong>CHOOSE YOUR EDITION</strong></p>`,
      `<ul>`,
      `<li><strong>Standard Digital Edition ($8.00):</strong> Universal 320 kbps High-Quality MP3 files for all ${allTracks.length} tracks + complete digital lyric &amp; lore booklet + 4K cover art in a standard ZIP archive.</li>`,
      `<li><strong>Lossless Studio Master Vault ($15.00):</strong> Pure, uncompressed studio master WAV renders for all ${allTracks.length} tracks + complete digital lyric &amp; lore booklet + 4K cover art in a standard ZIP archive.</li>`,
      `</ul>`,
      `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
      `<p><em><strong>In-Universe:</strong> ${artistName} is a fictional musical project operating within the narrative universe of RaggieSoft.<br><strong>Real-World:</strong> Original digital audio release (2026) by Michael P. Ragsdale under Engine Room Records, co-produced using a commercial Suno license. (Also available to stream free anytime in <a href="https://music.raggiesoft.com/${encodeURIComponent(artistSlug)}/${encodeURIComponent(album.slug)}">The Listening Room</a>.)</em></p>`
    ]
      .filter(Boolean)
      .join('\n');

    out.push({
      id: `preview-album-${album.slug}`,
      slug: `${album.slug}-album-archive`,
      name: `${album.title}${album.year ? ` (${album.year})` : ''}`,
      department: 'music',
      boutique: artistSlug,
      productType: 'albums',
      badgeLabel: 'MP3 & WAV Album',
      descriptionHtml: unifiedDescHtml,
      available: true,
      minPrice: 8,
      maxPrice: 15,
      currency: 'USD',
      primaryImage: artworkUrl,
      variants: [
        {
          id: `var-std-${album.slug}`,
          name: 'Standard Digital Edition (320 kbps MP3 + Booklet + 4K Art)',
          available: true,
          price: 8,
          currency: 'USD'
        },
        {
          id: `var-wav-${album.slug}`,
          name: 'Lossless Studio Master Vault (.wav + Booklet + 4K Art)',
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
 * Curated Multi-Album Era & Rock Opera Bundles (preserving Michael's exact
 * "Freedom Era" and Apex "Cold War" Subsidy copywriting + multi-book rock operas!).
 */
function buildEraBundles(completeAlbumSlugs) {
  const bundleSpecs = [
    {
      slug: 'the-freedom-era-collection',
      boutique: 'the-stardust-engine',
      artistName: 'The Stardust Engine',
      title: 'The "Freedom Era" Collection (5-Album Vault Bundle)',
      requiredAlbumSlugs: [
        '1995-the-warehouse-tapes',
        '1996-ad-astra-single',
        '1997-hard-reset',
        '1997-forger-nation-war-chest',
        '2001-midnight-drivers'
      ],
      wavPrice: 45,
      wavCompareAt: 75,
      stdPrice: 25,
      stdCompareAt: 40,
      savingsPct: 38,
      image: `${CDN_ORIGIN}/engine-room-records/artists/the-stardust-engine/1997-hard-reset/album-art.jpg`,
      lead: 'The sound of absolute independence. After voiding their oppressive contract with Apex Records, The Stardust Engine retreated to a concrete warehouse studio and forged their five-album independent renaissance (58 tracks total).',
      subsidy:
        'In 1997, a coalition of major labels filed an antitrust injunction against Engine Room Records over Hard Reset’s low fan-first pricing—and failed. Acting as manager, Holly O’Connell subsidized manufacturing through family Treasury Bond yields. We honor that Kitchen Table Consensus directly here.',
      albums: [
        'The Warehouse Tapes (1995) – 6-track underground EP',
        'Escape Velocity: Ad Astra (1996) – Progressive rock suite',
        'Hard Reset (1997) – 16-track double album comeback',
        'Forger Nation War Chest (1997) – 17-track retrospective',
        'Midnight Drivers (2001) – 14-track concept album'
      ]
    },
    {
      slug: 'the-apex-cold-war-collection',
      boutique: 'the-stardust-engine',
      artistName: 'The Stardust Engine',
      title: 'The Apex "Cold War" Collection (3-Album Vault Bundle)',
      requiredAlbumSlugs: ['1987-electric-color', '1989-neon-hearts', '1990-live-in-chicago'],
      wavPrice: 32,
      wavCompareAt: 45,
      stdPrice: 18,
      stdCompareAt: 24,
      savingsPct: 28,
      image: `${CDN_ORIGIN}/engine-room-records/artists/the-stardust-engine/1987-electric-color/album-art.jpg`,
      lead: 'The complete corporate years (1987–1990). Collects the studio-mandated synth-pop hits of Electric Color and Neon Hearts alongside the fiery 1990 Live in Chicago vault recording (32 tracks total).',
      subsidy:
        'Reclaimed masters priced directly for Forger Nation without major-label markup.',
      albums: [
        'Electric Color (1987) – 13-track breakout debut',
        'Neon Hearts (1989) – 12-track sophomore album',
        'Live in Chicago (1990) – Vault live recording'
      ]
    },
    {
      slug: 'static-and-silence-complete-opera-bundle',
      boutique: 'the-paper-wall',
      artistName: 'The Paper Wall',
      title: 'Static & Silence — Complete Two-Book Rock Opera Bundle',
      requiredAlbumSlugs: ['2001-static-and-silence-book-1', '2001-static-and-silence-book-2'],
      wavPrice: 24,
      wavCompareAt: 30,
      stdPrice: 13,
      stdCompareAt: 16,
      savingsPct: 20,
      image: `${CDN_ORIGIN}/engine-room-records/artists/the-paper-wall/2001-static-and-silence-book-1/album-art.jpg`,
      lead: 'Both acts of The Paper Wall’s cross-country 2001 theatrical rock opera (Book 1: The Long Road West & Book 2: Sanctuary in the Sky) in one unified collector archive.',
      subsidy: 'Complete multi-act narrative booklet and 4K cover sleeves included.',
      albums: [
        'Static & Silence, Book 1: The Long Road West (2001)',
        'Static & Silence, Book 2: Sanctuary in the Sky (2001)'
      ]
    },
    {
      slug: 'eleventh-child-complete-opera-bundle',
      boutique: 'the-paper-wall',
      artistName: 'The Paper Wall',
      title: 'The Eleventh Child — Complete Two-Book Rock Opera Bundle',
      requiredAlbumSlugs: ['2003-eleventh-child-book-1', '2003-eleventh-child-book-2'],
      wavPrice: 24,
      wavCompareAt: 30,
      stdPrice: 13,
      stdCompareAt: 16,
      savingsPct: 20,
      image: `${CDN_ORIGIN}/engine-room-records/artists/the-paper-wall/2003-eleventh-child-book-1/album-art.jpg`,
      lead: 'Both volumes of The Paper Wall’s 2003 resilience rock opera (Book 1: System.Crash & Book 2: System.Restore) paired with complete digital librettos.',
      subsidy: 'Complete multi-act narrative booklet and 4K cover sleeves included.',
      albums: [
        'The Eleventh Child, Book 1: System.Crash (2003)',
        'The Eleventh Child, Book 2: System.Restore (2003)'
      ]
    },
    {
      slug: 'silver-gauntlet-trilogy-soundtrack-bundle',
      boutique: 'firelight',
      artistName: 'Firelight',
      title: 'The Silver Gauntlet of Aethel — Complete Trilogy Score Bundle',
      requiredAlbumSlugs: [
        '2017-silver-gauntlet-of-aethel-book-i',
        '2017-silver-gauntlet-of-aethel-book-ii',
        '2017-silver-gauntlet-of-aethel-book-iii'
      ],
      wavPrice: 32,
      wavCompareAt: 45,
      stdPrice: 18,
      stdCompareAt: 24,
      savingsPct: 28,
      image: `${CDN_ORIGIN}/engine-room-records/artists/firelight/2017-silver-gauntlet-of-aethel/album-art.jpg`,
      lead: 'Every recorded symphonic fantasy rock movement from Firelight’s Twin-Suns saga bundled with 4K trilogy cover art and lore notes.',
      subsidy: 'Direct-to-fan collector bundle across the Aethel recordings.',
      albums: [
        'The Silver Gauntlet of Aethel (Book I, Book II & Book III Symphonic Editions)'
      ]
    }
  ];

  // Never include any bundle unless 100% of its constituent albums are audio-complete!
  const completeBundles = bundleSpecs.filter((b) =>
    (b.requiredAlbumSlugs || []).every((reqSlug) => completeAlbumSlugs.has(reqSlug))
  );

  return completeBundles.map((b) => {
    const olHtml = b.albums.map((a) => `<li><strong>${escapeHtml(a)}</strong></li>`).join('');
    const descHtml = [
      `<p><strong>Engine Room Records: Multi-Album Collector Bundle</strong></p>`,
      `<p>${escapeHtml(b.lead)}</p>`,
      `<p><strong>THE ENGINE ROOM SUBSIDY</strong><br>${escapeHtml(b.subsidy)}</p>`,
      `<p><strong>INCLUDED IN THIS BUNDLE</strong></p>`,
      `<ol>${olHtml}</ol>`,
      `<p><strong>CHOOSE YOUR ARCHIVE FORMAT</strong></p>`,
      `<ul>`,
      `<li><strong>Standard Digital Bundle ($${b.stdPrice}.00):</strong> High-fidelity 320 kbps MP3 archives + digital booklets + 4K cover art.</li>`,
      `<li><strong>Studio Master Vault (.wav) ($${b.wavPrice}.00):</strong> Uncompressed studio WAV masters + digital booklets + 4K cover art.</li>`,
      `</ul>`,
      `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
      `<p><em><strong>In-Universe:</strong> ${escapeHtml(b.artistName)} is a fictional musical project within the RaggieSoft universe.<br><strong>Real-World:</strong> Original digital audio release (2026) by Michael P. Ragsdale under Engine Room Records.</em></p>`
    ].join('\n');

    return {
      id: `preview-bundle-${b.slug}`,
      slug: b.slug,
      name: b.title,
      department: 'music',
      boutique: b.boutique,
      productType: 'bundles',
      badgeLabel: 'Multi-Album Bundle',
      descriptionHtml: descHtml,
      available: true,
      minPrice: b.stdPrice,
      maxPrice: b.wavPrice,
      compareAtMin: b.stdCompareAt,
      compareAtMax: b.wavCompareAt,
      savingsPct: b.savingsPct,
      currency: 'USD',
      primaryImage: b.image,
      variants: [
        {
          id: `var-bundle-std-${b.slug}`,
          name: 'Standard Digital Bundle (320 kbps MP3 + Booklets + 4K Art)',
          available: true,
          price: b.stdPrice,
          currency: 'USD'
        },
        {
          id: `var-bundle-wav-${b.slug}`,
          name: 'Lossless Studio Master Bundle (.wav + Booklets + 4K Art)',
          available: true,
          price: b.wavPrice,
          currency: 'USD'
        }
      ],
      collections: [b.boutique, 'albums', 'bundles'],
      isSampleBlueprint: true
    };
  });
}

/**
 * Generates the 4 Physical POD Merchandise items (Crew Tee $28, Desk Mousepad $22,
 * Clear iPhone Hardware Shell $24, Die-Cut Vinyl Sticker $5) for every one of our
 * 17 Branded Boutiques!
 */
function buildPhysicalMerchForBoutiques() {
  const teeSizes = ['S', 'M', 'L', 'XL', '2XL', '3XL'];
  const iphoneModels = [
    'iPhone 16',
    'iPhone 16 Pro',
    'iPhone 16 Pro Max',
    'iPhone 15',
    'iPhone 15 Pro',
    'iPhone 15 Pro Max',
    'iPhone 14'
  ];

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
        `<li><strong>Graphic:</strong> Official ${bName} High-Definition Emblem</li>`,
        `<li><strong>Garment:</strong> Comfort Colors 1717 (100% ring-spun garment-dyed cotton, Pepper / Obsidian Charcoal)</li>`,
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
        name: `Pepper Charcoal / Size ${sz}`,
        available: true,
        price: 28,
        currency: 'USD'
      })),
      collections: [b.slug, 'shirts'],
      isSampleBlueprint: true
    });

    // 2. Stitched-Edge Extended Desk Mousepad ($22.00 / $28.00)
    items.push({
      id: `preview-pad-${b.slug}`,
      slug: `${b.slug}-stitched-desk-mousepad`,
      name: `${b.name} — Stitched Studio Desk Mousepad`,
      department: b.department,
      boutique: b.slug,
      productType: 'mousepads',
      badgeLabel: 'Desk Mousepad',
      descriptionHtml: [
        `<p><strong>Official ${escapeHtml(deptLabel)} Desk &amp; Studio Gear</strong></p>`,
        `<p>Anchor your desk or mixing console with full-bleed widescreen artwork from <strong>${bName}</strong>, finished with anti-fray overlock stitched edges and a non-slip natural rubber base.</p>`,
        `<ul>`,
        `<li><strong>Surface:</strong> Low-friction micro-woven polyester cloth calibrated for optical and laser mice</li>`,
        `<li><strong>Edge Finish:</strong> Durable 360-degree stitched border</li>`,
        `<li><strong>Base:</strong> Thick 4mm grippy rubber backing</li>`,
        `</ul>`,
        `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
        `<p><em><strong>Real-World:</strong> Print-on-demand desk mat featuring original RaggieSoft artwork by Michael P. Ragsdale, fulfilled by Fourthwall.</em></p>`
      ].join('\n'),
      available: true,
      minPrice: 22,
      maxPrice: 28,
      currency: 'USD',
      primaryImage: `${MOCKUP_BASE}/${b.slug}-mousepad.jpg`,
      variants: [
        {
          id: `var-pad-${b.slug}-18x12`,
          name: 'Standard Desk Mat (18" × 12")',
          available: true,
          price: 22,
          currency: 'USD'
        },
        {
          id: `var-pad-${b.slug}-31x15`,
          name: 'Extended Studio Desk Mat (31" × 15.5")',
          available: true,
          price: 28,
          currency: 'USD'
        }
      ],
      collections: [b.slug, 'mousepads'],
      isSampleBlueprint: true
    });

    // 3. Clear Hardware Shell — iPhone Case ($24.00)
    items.push({
      id: `preview-case-${b.slug}`,
      slug: `${b.slug}-clear-iphone-hardware-shell`,
      name: `${b.name} — Clear iPhone Hardware Shell`,
      department: b.department,
      boutique: b.slug,
      productType: 'phone-cases',
      badgeLabel: 'iPhone Case',
      descriptionHtml: [
        `<p><strong>Official ${escapeHtml(deptLabel)} Mobile Hardware</strong></p>`,
        `<p>Protect your phone with the official insignia of <strong>${bName}</strong>. Built with a rigid, scratch-resistant polycarbonate backplate and shock-absorbing flexible sides, keeping a slim pocket profile with raised screen and camera-lens bezels.</p>`,
        `<ul>`,
        `<li><strong>Design:</strong> Centered ${bName} Emblem</li>`,
        `<li><strong>Material:</strong> Solid polycarbonate back with flexible shock-absorbing TPU bumper</li>`,
        `<li><strong>Compatibility:</strong> Wireless-charging compatible across modern iPhone models</li>`,
        `</ul>`,
        `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
        `<p><em><strong>Real-World:</strong> Print-on-demand phone case featuring original RaggieSoft artwork by Michael P. Ragsdale, fulfilled by Fourthwall.</em></p>`
      ].join('\n'),
      available: true,
      minPrice: 24,
      currency: 'USD',
      primaryImage: `${MOCKUP_BASE}/${b.slug}-case.jpg`,
      variants: iphoneModels.map((m, idx) => ({
        id: `var-case-${b.slug}-${idx}`,
        name: m,
        available: true,
        price: 24,
        currency: 'USD'
      })),
      collections: [b.slug, 'phone-cases'],
      isSampleBlueprint: true
    });

    // 4. Die-Cut Vinyl Sticker ($5.00 / $6.00)
    items.push({
      id: `preview-sticker-${b.slug}`,
      slug: `${b.slug}-die-cut-vinyl-sticker`,
      name: `${b.name} — Die-Cut Vinyl Sticker`,
      department: b.department,
      boutique: b.slug,
      productType: 'stickers',
      badgeLabel: 'Die-Cut Sticker',
      descriptionHtml: [
        `<p><strong>Official ${escapeHtml(deptLabel)} Collectibles</strong></p>`,
        `<p>Weatherproof, UV-laminated contour die-cut vinyl sticker featuring the official <strong>${bName}</strong> emblem—built for laptops, guitar cases, flight trunks, and water bottles.</p>`,
        `<ul>`,
        `<li><strong>Material:</strong> Thick weather-resistant matte/gloss laminated vinyl</li>`,
        `<li><strong>Cut:</strong> Precision contour die-cut with easy-peel backing</li>`,
        `</ul>`
      ].join('\n'),
      available: true,
      minPrice: 5,
      maxPrice: 6,
      currency: 'USD',
      primaryImage: `${MOCKUP_BASE}/${b.slug}-sticker.jpg`,
      variants: [
        {
          id: `var-sticker-${b.slug}-3in`,
          name: '3" × 3" Laptop & Bottle Size',
          available: true,
          price: 5,
          currency: 'USD'
        },
        {
          id: `var-sticker-${b.slug}-4in`,
          name: '4" × 4" Guitar & Flight Case Size',
          available: true,
          price: 6,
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
 * Builds the complete multi-boutique Preview Showcase Catalog (`~150` items
 * spanning all 17 boutiques, 39 playable albums in both $15 .wav & $8 Digital
 * formats, 5 multi-album bundles, and 68 studio POD merch items!).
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
  const cases = podMerch.filter((p) => p.productType === 'phone-cases');
  const stickers = podMerch.filter((p) => p.productType === 'stickers');

  // Round-robin interleave across categories so "Sort: Featured" showcases a
  // vibrant department-store mix across bands, worlds, apparel, desk gear, & albums!
  const buckets = [eraBundles, shirts, albumProducts, pads, cases, stickers];
  const maxLen = Math.max(...buckets.map((b) => b.length));
  const interleaved = [];
  for (let i = 0; i < maxLen; i++) {
    for (const bucket of buckets) {
      if (i < bucket.length) interleaved.push(bucket[i]);
    }
  }
  return interleaved;
}
