#!/usr/bin/env node
/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/fourthwall-admin.mjs
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The zero-leak local Antigravity CLI utility and shared description builder
 *   for managing our Fourthwall catalog dynamically via Fourthwall's Platform
 *   Open API (`api.fourthwall.com/open-api/v1.0/`) and generating canonical
 *   5-part **Engine Room Records** product descriptions straight from
 *   `raggiesoft-assets/engine-room-records/catalog.json` — aligned 1:1 with the
 *   exact archive payloads produced by `harper.sh` (`harper/05-archiver.sh`)!
 *
 * HOW `harper.sh` (`harper/05-archiver.sh`) PACKS PRIVATE VAULT ARCHIVES:
 *   1. `flac` (`<year>-<album>-flac.7z` — $12.00):
 *      Bit-for-bit Lossless FLAC audio (`*.flac`) with embedded metadata tags
 *      and cover art, plus `album-art.jpg`, `read-me.txt`, complete Markdown
 *      lyric & lore booklet (`lyrics/*.md` + synchronized lyric timing files),
 *      per-song studio metadata sheets (`metadata/*.md`), and CC BY-SA 4.0
 *      recreation prompt sheets (`suno-prompts/*.md`).
 *   2. `alac` (`<year>-<album>-alac.zip` — $12.00):
 *      Bit-for-bit Apple Lossless audio (`*.m4a` ALAC) with embedded metadata
 *      tags and cover art for instant playback across Mac, iPhone, iPad, Apple
 *      Music, and CarPlay, plus the complete digital booklet, lyrics, metadata,
 *      prompts, and 4K cover art in a universal `.zip` archive.
 *   3. `wav` (`<year>-<album>-wav.7z` — $15.00):
 *      Uncompressed Broadcast Wave (BWF) Studio Master WAV files (`*.wav`)
 *      stamped with official US ISRC (`QTAHP`) headers, plus the complete
 *      digital booklet, lyrics, metadata, prompts, and 4K cover art.
 *   4. `standard` (`<year>-<album>-standard-archive.zip` — $8.00):
 *      Combined High-Fidelity LAME V0 Variable-Bitrate MP3 (`mp3/*.mp3`) AND
 *      Ogg Vorbis Q9 OGG (`ogg/*.ogg`) audio, plus the complete digital booklet,
 *      lyrics, metadata, prompts, and 4K cover art in a universal `.zip` file.
 *
 * CONSUMER LANGUAGE SAFETY RULE (`GEMINI.md`):
 *   - Visible HTML descriptions never expose banned developer/archive tokens
 *     like literal `.7z` or `.vtt`; instead they explain extraction in friendly,
 *     everyday language ("high-efficiency solid archive — opens free with 7-Zip
 *     on Windows or Keka / The Unarchiver on Mac").
 *
 * SECURITY ARCHITECTURE (ZERO CREDENTIAL EXPOSURE):
 *   - Reads `FOURTHWALL_OPEN_API_USER` and `FOURTHWALL_OPEN_API_PASSWORD` from
 *     `~/Developer/raggiesoft-deployment-tools/.env` strictly in memory.
 *   - Invokes `/usr/bin/curl --config -` over `stdin` so HTTP Basic Auth
 *     credentials NEVER appear in terminal arguments (`ps`), Git commits, or
 *     console logs.
 * ============================================================================
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const deployEnvPath = path.resolve(projectRoot, '../../../../raggiesoft-deployment-tools/.env');
const errCatalogPath = path.resolve(
  projectRoot,
  '../../../raggiesoft-assets/engine-room-records/catalog.json'
);

/**
 * Loads `.env` key-value pairs into memory without logging values.
 */
export function loadEnv(filePath = deployEnvPath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  for (const line of fs.readFileSync(filePath, 'utf-8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const idx = trimmed.indexOf('=');
    env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
  }
  return env;
}

/**
 * Executes an HTTPS request via `/usr/bin/curl --config -` over `stdin` so
 * credentials never appear on the process command line.
 */
export function curlOpenApi(method, url, user = '', pw = '', jsonBody = null, timeoutSec = 40) {
  const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const lines = [
    'compressed',
    `request = "${esc(method)}"`,
    `url = "${esc(url)}"`,
    'silent',
    'show-error',
    'header = "Accept: application/json"',
    'write-out = "\\n__HTTP_STATUS__:%{http_code}"'
  ];
  if (user || pw) {
    lines.push(`user = "${esc(user)}:${esc(pw)}"`);
  }
  if (jsonBody !== null) {
    lines.push('header = "Content-Type: application/json"');
    lines.push(`data = "${esc(JSON.stringify(jsonBody))}"`);
  }

  const res = spawnSync('curl', ['--max-time', String(timeoutSec), '--config', '-'], {
    input: lines.join('\n'),
    encoding: 'utf-8',
    maxBuffer: 50 * 1024 * 1024
  });
  const out = res.stdout || '';
  const marker = '\n__HTTP_STATUS__:';
  const pos = out.lastIndexOf(marker);
  const rawBody = pos >= 0 ? out.slice(0, pos) : out;
  const status = pos >= 0 ? Number.parseInt(out.slice(pos + marker.length).trim(), 10) : 0;

  let parsed = null;
  try {
    parsed = rawBody.trim() ? JSON.parse(rawBody) : null;
  } catch {
    parsed = null;
  }
  return { status, data: parsed, rawBody };
}

/**
 * Escapes HTML special characters (`&`, `<`, `>`, `"`, `'`) so dynamic album
 * and track titles render safely inside Fourthwall HTML descriptions.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds the canonical 5-part Engine Room Records HTML description for any
 * complete album in `engine-room-records/catalog.json`, accurately describing
 * the exact files packed by `harper.sh` (`harper/05-archiver.sh`) for the
 * requested edition (`'flac'`, `'alac'`, `'wav'`, or `'standard'`), including
 * multi-part disc-grouped delivery notes when `partCount > 1`.
 */
export function buildHarperAlbumDescriptionHtml(album, edition = 'flac', partCount = 1) {
  const playableTracks = (album.tracks || []).filter((t) => t.isPlayable);
  const trackItems = playableTracks
    .map(
      (t) =>
        `<li><strong>${escapeHtml(t.title)}${t.version ? ` (${escapeHtml(t.version)})` : ''}</strong> &ndash; ${escapeHtml(t.duration || '0:00')}</li>`
    )
    .join('');

  const artistName = escapeHtml(album.artist || album.artistSlug);
  const albumTitle = escapeHtml(album.title || album.slug);
  const yearStr = escapeHtml(album.year || '');
  const artistSlug = encodeURIComponent(String(album.artistSlug || ''));
  const albumSlug = encodeURIComponent(String(album.slug || ''));
  const listeningUrl = `https://music.raggiesoft.com/${artistSlug}/${albumSlug}`;
  const multiPartZipNote =
    partCount > 1
      ? ` Delivered as ${partCount} standalone disc-grouped <code>.zip</code> downloads on your order page for fast, reliable downloading—every volume opens independently.`
      : '';
  const multiPartSolidNote =
    partCount > 1
      ? ` Delivered as ${partCount} standalone disc-grouped solid archives on your order page for fast, reliable downloading—every volume opens independently.`
      : '';

  let divisionHeader = 'Engine Room Records: Lossless Audio Division';
  let leadSentence = `Experience <em>${albumTitle}</em> (${yearStr}) by ${artistName} with bit-for-bit lossless studio fidelity. Packed directly by our in-house Harper mastering archiver, this collector vault edition delivers lossless FLAC audio masters alongside complete lyrics, studio notes, and high-resolution artwork.`;
  let payloadHeading = 'THE HARPER LOSSLESS VAULT PAYLOAD (FLAC)';
  let audioBullet = `<li><strong>Bit-for-Bit Lossless FLAC Masters:</strong> Pure lossless FLAC audio files for all ${playableTracks.length} tracks—preserving 100% of the uncompressed studio master samples with full embedded track metadata, US ISRC codes, and cover art.</li>`;
  let containerBullet = `<li><strong>Archive Delivery:</strong> Packaged in a high-efficiency solid archive to keep downloads fast (opens free with 7-Zip on Windows or Keka and The Unarchiver on Mac).${multiPartSolidNote}</li>`;

  if (edition === 'alac') {
    leadSentence = `Experience <em>${albumTitle}</em> (${yearStr}) by ${artistName} in native Apple Lossless studio fidelity. Packed directly by our in-house Harper mastering archiver, this collector vault edition delivers bit-for-bit Apple Lossless (.m4a) audio masters alongside complete lyrics, studio notes, and high-resolution artwork.`;
    payloadHeading = 'THE HARPER APPLE LOSSLESS VAULT PAYLOAD (ALAC)';
    audioBullet = `<li><strong>Bit-for-Bit Apple Lossless Masters:</strong> Pure lossless ALAC audio files (<code>.m4a</code>) for all ${playableTracks.length} tracks—ready for instant playback in Apple Music, Finder, iPhone, iPad, Mac, and CarPlay with embedded track metadata, US ISRC codes, and cover art.</li>`;
    containerBullet = `<li><strong>Archive Delivery:</strong> Packaged in a universal standard <code>.zip</code> archive that opens natively on Mac, iPhone, iPad, Windows, and Linux.${multiPartZipNote}</li>`;
  } else if (edition === 'wav') {
    leadSentence = `Experience <em>${albumTitle}</em> (${yearStr}) by ${artistName} exactly as it sounded on the studio monitors. Packed directly by our Harper mastering archiver, this vault edition delivers uncompressed Broadcast Wave studio master files alongside complete lyrics, studio notes, and 4K cover art.`;
    payloadHeading = 'THE HARPER STUDIO MASTER PAYLOAD (UNCOMPRESSED WAV)';
    audioBullet = `<li><strong>Uncompressed BWF Studio Masters:</strong> Pure, uncompressed WAV master renders for all ${playableTracks.length} tracks stamped with official US ISRC headers, preserving the exact bit-depth and sample rate of the studio session.</li>`;
  } else if (edition === 'standard') {
    divisionHeader = 'Official Engine Room Records Digital Archive (MP3 &amp; OGG)';
    leadSentence = `Collect the complete ${yearStr} release <em>${albumTitle}</em> by ${artistName} in universal high-fidelity portable formats. Packed directly by our Harper mastering archiver, this archive includes both LAME V0 MP3 and Ogg Vorbis Q9 OGG editions in one convenient ZIP download.`;
    payloadHeading = 'THE HARPER STANDARD DIGITAL PAYLOAD (MP3 V0 + OGG Q9)';
    audioBullet = `<li><strong>Dual Universal Audio Formats:</strong> Both High-Fidelity LAME V0 MP3 (<code>mp3/</code>) and Ogg Vorbis Q9 OGG (<code>ogg/</code>) encodings for all ${playableTracks.length} tracks.</li>`;
    containerBullet = `<li><strong>Archive Delivery:</strong> Packaged in a universal standard <code>.zip</code> archive that opens natively on every computer, tablet, and phone.${multiPartZipNote}</li>`;
  }

  return [
    `<p><strong>${divisionHeader}</strong></p>`,
    `<p>${leadSentence}</p>`,
    album.description ? `<p>${escapeHtml(album.description)}</p>` : '',
    `<p><strong>OFFICIAL TRACKLISTING (${playableTracks.length} TRACKS)</strong></p>`,
    `<ol>${trackItems}</ol>`,
    `<p><strong>${payloadHeading}</strong></p>`,
    `<ul>`,
    audioBullet,
    `<li><strong>Complete Digital Booklet &amp; Timed Lyrics:</strong> Full song lyrics, synchronized sing-along timing files (<code>lyrics/</code>), per-song studio metadata sheets (<code>metadata/</code>), and Collector Studio Master license notes (<code>read-me.txt</code>).</li>`,
    `<li><strong>Personal-Use Collector License:</strong> All enclosed high-bitrate and lossless studio audio files are Copyright &copy; Michael P. Ragsdale (Engine Room Records) &mdash; All Rights Reserved for your personal DRM-free listening and backup across all your devices (public redistribution prohibited).</li>`,
    `<li><strong>Open Studio Recreation Prompts &amp; Free 128 kbps Sharing:</strong> Includes our open CC BY-SA 4.0 studio prompt sheets (<code>suno-prompts/</code>) and lyrics, while the separate 128 kbps MP3 Community Edition streams and shares free anytime inside <a href="${listeningUrl}">RaggieSoft Engine Room</a>.</li>`,
    `<li><strong>4K Gallery Cover Art:</strong> High-resolution digital album cover artwork (<code>album-art.jpg</code>).</li>`,
    containerBullet,
    `</ul>`,
    `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
    `<p><em><strong>In-Universe:</strong> ${artistName} is a fictional musical project operating within the narrative universe of RaggieSoft.<br><strong>Real-World:</strong> Original digital audio release (2026) with narrative, lyrics, and character personas created by Michael P. Ragsdale, co-produced using a commercial Suno studio license and mastered in-house under Engine Room Records.</em></p>`
  ]
    .filter(Boolean)
    .join('\n');
}

function cmdStatus() {
  const env = loadEnv(deployEnvPath);
  const user = env.FOURTHWALL_OPEN_API_USER || '';
  const pw = env.FOURTHWALL_OPEN_API_PASSWORD || '';
  const ptkn = env.FOURTHWALL_STOREFRONT_TOKEN || '';

  if (!user || !pw) {
    console.error('❌ Missing FOURTHWALL_OPEN_API_USER or FOURTHWALL_OPEN_API_PASSWORD in .env');
    process.exit(1);
  }

  const shop = curlOpenApi('GET', 'https://api.fourthwall.com/open-api/v1.0/shops/current', user, pw);
  console.log(
    shop.status === 200
      ? `✅ Open API Shop: ${shop.data?.name} (domain: ${shop.data?.domain}, publicDomain: ${shop.data?.publicDomain || 'n/a'})`
      : `❌ Open API /shops/current returned HTTP ${shop.status}`
  );

  const sub = curlOpenApi('GET', 'https://api.fourthwall.com/open-api/v1.0/pro-subscription', user, pw);
  if (sub.status === 200 && sub.data?.usage) {
    const offers = sub.data.usage.offers || {};
    const storage = sub.data.usage.digitalProductsStorageBytes || {};
    console.log(
      `📊 Plan Quota (${sub.data?.plan?.name || 'Free'}): Offers ${offers.usage}/${offers.limit} | Digital Storage ${(Number(storage.usage || 0) / 1e9).toFixed(2)}/${(Number(storage.limit || 0) / 1e9).toFixed(2)} GB`
    );
  }

  const allOpenProds = [];
  for (let page = 0; page < 20; page += 1) {
    const prods = curlOpenApi(
      'GET',
      `https://api.fourthwall.com/open-api/v1.0/products?page=${page}&size=50`,
      user,
      pw
    );
    if (prods.status !== 200) break;
    const batch = Array.isArray(prods.data?.results) ? prods.data.results : [];
    allOpenProds.push(...batch);
    if (prods.data?.paging?.hasNextPage === false || batch.length < 50) break;
  }
  if (allOpenProds.length > 0) {
    const avail = allOpenProds.filter((p) => p?.state?.type === 'AVAILABLE' && p?.access?.type === 'PUBLIC');
    const other = allOpenProds.length - avail.length;
    console.log(
      `📦 Open API Products: ${avail.length} PUBLIC AVAILABLE, ${other} HIDDEN/ARCHIVED/SOLD_OUT (${allOpenProds.length} total)`
    );
  }

  if (ptkn) {
    const sf = curlOpenApi(
      'GET',
      `https://storefront-api.fourthwall.com/v1/collections/all/products?storefront_token=${encodeURIComponent(ptkn)}&size=50`
    );
    const sfList = sf.data?.results || [];
    const sfAvail = sfList.filter((p) => p?.state?.type === 'AVAILABLE');
    console.log(
      `🛍️  Storefront API: HTTP ${sf.status} (${sfAvail.length} AVAILABLE / ${sfList.length} on page 0)`
    );
  }
}

function cmdDraftAlbum(targetSpec, edition = 'flac') {
  if (!targetSpec || !targetSpec.includes('/')) {
    console.error('Usage: node scripts/fourthwall-admin.mjs draft-album <artistSlug>/<albumSlug> [flac|alac|wav|standard]');
    process.exit(1);
  }
  const [artistSlug, albumSlug] = targetSpec.split('/');
  const catalog = JSON.parse(fs.readFileSync(errCatalogPath, 'utf-8'));
  const album = catalog.find((a) => a.artistSlug === artistSlug && a.slug === albumSlug);
  if (!album) {
    console.error(`Album not found in catalog.json: ${targetSpec}`);
    process.exit(1);
  }
  console.log(`=== ${album.title} — Harper Edition: ${edition.toUpperCase()} ===\n`);
  console.log(buildHarperAlbumDescriptionHtml(album, edition));
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const [, , subcommand, arg1, arg2] = process.argv;
  if (subcommand === 'draft-album') {
    cmdDraftAlbum(arg1, arg2 || 'flac');
  } else {
    cmdStatus();
  }
}
