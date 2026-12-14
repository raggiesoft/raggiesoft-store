#!/usr/bin/env node
/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/fourthwall-admin.mjs
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The zero-leak local Antigravity CLI utility for managing our Fourthwall
 *   catalog dynamically via Fourthwall's Platform Open API (`api.fourthwall.com/open-api/v1.0/`)
 *   and generating canonical 5-part **Engine Room Records: Lossless Audio Division**
 *   product descriptions straight from `raggiesoft-assets/engine-room-records/catalog.json`!
 *
 * SECURITY ARCHITECTURE (ZERO CREDENTIAL EXPOSURE):
 *   - Reads `FOURTHWALL_OPEN_API_USER` and `FOURTHWALL_OPEN_API_PASSWORD` from
 *     `~/Developer/raggiesoft-deployment-tools/.env` strictly in memory.
 *   - Invokes `/usr/bin/curl --config -` over `stdin` so HTTP Basic Auth credentials
 *     NEVER appear in terminal arguments (`ps`), Git commits, or console output.
 *
 * COMMANDS:
 *   1. `node scripts/fourthwall-admin.mjs status`
 *      Verifies Open API authentication (`/shops/current` & `/products`) and
 *      Storefront API status.
 *   2. `node scripts/fourthwall-admin.mjs draft-album <artistSlug>/<albumSlug>`
 *      Generates the exact 5-part Engine Room Records HTML description (Imprint
 *      Header + Narrative & Sonic Hook + `OFFICIAL TRACKLISTING` with bold titles
 *      and `M:SS` runtimes + `THE AUDIOPHILE PAYLOAD` + `ARCHIVIST & META NOTE`)
 *      from `catalog.json` so new lossless album archives preserve the exact voice
 *      Michael authored for the original releases!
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
function loadEnv(filePath) {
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
 * Executes an HTTPS request via `/usr/bin/curl --config -` over `stdin`.
 */
function curlOpenApi(method, url, user = '', pw = '', jsonBody = null) {
  const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const lines = [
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

  const res = spawnSync('curl', ['--max-time', '25', '--config', '-'], {
    input: lines.join('\n'),
    encoding: 'utf-8'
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
  return { status, data: parsed };
}

/**
 * Escapes HTML special characters (`&`, `<`, `>`, `"`, `'`) so dynamic album
 * and track titles render safely inside Fourthwall HTML descriptions.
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
 * Builds the canonical 5-part Engine Room Records Lossless Studio Master HTML
 * description for any album in `engine-room-records/catalog.json`, preserving
 * the exact editorial voice backed up in `ai-staging/fourthwall-existing-descriptions-reference.md`.
 */
function buildLosslessAlbumDescriptionHtml(album) {
  const playableTracks = (album.tracks || []).filter((t) => t.isPlayable);
  const trackItems = playableTracks
    .map(
      (t) =>
        `<li><strong>${escapeHtml(t.title)}${t.version ? ` (${escapeHtml(t.version)})` : ''}</strong> &ndash; ${escapeHtml(t.duration || '0:00')}</li>`
    )
    .join('');

  return [
    `<p><strong>Engine Room Records: Lossless Audio Division</strong></p>`,
    `<p>Experience <em>${escapeHtml(album.title)}</em> exactly as it sounded on the studio monitors. This vault release contains the uncompressed, bit-for-bit studio master files for ${escapeHtml(album.artist)}&rsquo;s ${escapeHtml(album.year || '')} release.</p>`,
    `<p>${escapeHtml(album.description || '')}</p>`,
    `<p><strong>OFFICIAL TRACKLISTING</strong></p>`,
    `<ol>${trackItems}</ol>`,
    `<p><strong>THE AUDIOPHILE PAYLOAD</strong></p>`,
    `<ul>`,
    `<li><strong>Lossless Masters:</strong> Pure, uncompressed WAV files for all ${playableTracks.length} tracks, preserving the exact bit-depth and sample rate of the original studio masters.</li>`,
    `<li><strong>The Master Booklet:</strong> Comprehensive digital booklet featuring complete lyrics, archivist liner notes, and studio production details.</li>`,
    `<li><strong>Gallery Art:</strong> High-resolution 4K digital cover artwork.</li>`,
    `<li><strong>Free Streaming Companion:</strong> Every track also streams free in 320 kbps High Quality anytime at <code>music.raggiesoft.com</code>.</li>`,
    `</ul>`,
    `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
    `<p><em><strong>In-Universe:</strong> ${escapeHtml(album.artist)} is a fictional musical project operating within the narrative universe of RaggieSoft.<br><strong>Real-World:</strong> This is an original digital audio release (Release Year: 2026). The underlying narrative, lyrics, and character personas are original creations by Michael P. Ragsdale, with music co-produced using a commercial Suno studio license and mastered in-house under Engine Room Records.</em></p>`
  ].join('\n');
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

  const prods = curlOpenApi(
    'GET',
    'https://api.fourthwall.com/open-api/v1.0/products?page=0&size=100',
    user,
    pw
  );
  if (prods.status === 200) {
    const list = prods.data?.results || [];
    const avail = list.filter((p) => p?.state?.type === 'AVAILABLE');
    const archived = list.filter((p) => p?.state?.type !== 'AVAILABLE');
    console.log(
      `📦 Open API Products: ${avail.length} AVAILABLE, ${archived.length} ARCHIVED/SOLD_OUT (${list.length} total)`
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
      `🛍️  Storefront API: HTTP ${sf.status} (${sfAvail.length} AVAILABLE / ${sfList.length} listed)`
    );
  }
}

function cmdDraftAlbum(targetSpec) {
  if (!targetSpec || !targetSpec.includes('/')) {
    console.error('Usage: node scripts/fourthwall-admin.mjs draft-album <artistSlug>/<albumSlug>');
    process.exit(1);
  }
  const [artistSlug, albumSlug] = targetSpec.split('/');
  const catalog = JSON.parse(fs.readFileSync(errCatalogPath, 'utf-8'));
  const album = catalog.find((a) => a.artistSlug === artistSlug && a.slug === albumSlug);
  if (!album) {
    console.error(`Album not found in catalog.json: ${targetSpec}`);
    process.exit(1);
  }
  console.log(`=== ${album.title} - Studio Master Archive (.wav) ===\n`);
  console.log(buildLosslessAlbumDescriptionHtml(album));
}

const [, , subcommand, arg1] = process.argv;
if (subcommand === 'draft-album') {
  cmdDraftAlbum(arg1);
} else {
  cmdStatus();
}
