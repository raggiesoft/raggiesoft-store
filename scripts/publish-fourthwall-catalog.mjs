#!/usr/bin/env node
/**
 * @license MIT
 * ============================================================================
 * READ-ALONG TEACHING OVERVIEW: subdomains/store/scripts/publish-fourthwall-catalog.mjs
 * Property: https://store.raggiesoft.com (Rate-Limited Fourthwall Open API Publisher)
 * ============================================================================
 * WHAT THIS FILE IS:
 *   The idempotent, checkpointed, rate-limit-safe catalog publisher that builds
 *   our live Fourthwall store via Fourthwall's Platform Open API
 *   (`https://api.fourthwall.com/open-api/v1.0/`).
 *
 * WHY RATE-LIMIT PACING & CHECKPOINTING MATTER:
 *   Fourthwall enforces three distinct per-shop token-bucket rate limits:
 *     1. `POST /products` & `POST /customizations`: **5 requests / minute**
 *        -> We pace `POST /products` at **>= 13.5 seconds** (`~4.4/min`).
 *     2. `POST /media/upload-url`: **20 requests / minute**
 *        -> We pace `POST /media/upload-url` at **>= 3.5 seconds** (`~17.1/min`).
 *     3. All other Platform API endpoints: **100 requests / 10 seconds**
 *        -> We pace general requests at **>= 350 ms** (`< 30/10s`).
 *   Every completed upload, product, collection, and promotion is saved
 *   immediately to `~/Developer/ai-staging/fourthwall-publish-state.json`
 *   (never committed to Git), so if a network hiccup ever occurs, re-running
 *   resumes from the exact checkpoint without duplicating a single item!
 *
 * FOURTHWALL PLAN QUOTA AWARENESS (`--tier free` vs `--tier pro`):
 *   - `--tier free` (Default — fits Fourthwall Free's `50` max offers [`46`
 *     open slots alongside the 4 legacy bundle rows] and `10.00 GB` digital
 *     storage limit with zero quota errors!):
 *       • **28 Complete Lossless FLAC Master Vault Albums** ($12.00 each,
 *         `9.25 GB / 10.00 GB` total — 100% of audio-complete albums, 0
 *         incomplete albums!)
 *       • **18 Physical POD Products** spanning **ALL 17 Branded Boutiques**
 *         and **ALL 4 Backend-Renderable Merch Categories**:
 *           - 7 Comfort Colors 1717 Heavyweight Crew Tees ($28.00)
 *           - 5 Extended 31.5" × 15.5" Studio Desk Mats ($28.00)
 *           - 3 Dual-Sided Black Glossy Ceramic Studio Mugs ($18.00 / $19.55)
 *           - 3 Weatherproof Contour Die-Cut Vinyl Stickers ($5.50 / $5.98)
 *       • **22 Fourthwall Collections** (17 Boutique Stores + 5 Categories)
 *       • **4 Engine Room Subsidy Bundle Promotions** (`FREEDOMVAULT`,
 *         `APEXCOLDVAULT`, `STATICVAULT`, `ELEVENTHVAULT`)
 *   - `--tier pro` (For Fourthwall Pro `500` max offers / `100 GB` storage):
 *       • Expands all 17 boutiques to all 4 physical POD items (`68` POD items)
 *         plus publishes all 4 Harper digital album editions per complete album:
 *         Standard Digital (`MP3 V0 + OGG Q9`, $8.00), Lossless FLAC ($12.00),
 *         Apple Lossless (`ALAC .m4a`, $12.00), and Uncompressed Studio Master
 *         (`BWF WAV`, $15.00) — automatically grouped into single unified album
 *         cards on `store.raggiesoft.com`.
 *
 * SECURITY (ZERO CREDENTIAL EXPOSURE):
 *   - Credentials from `raggiesoft-deployment-tools/.env` stay strictly in RAM
 *     and pass to `/usr/bin/curl --config -` over `stdin` (never in `ps`).
 *   - Pre-signed Google Cloud Storage `PUT` uploads never receive Fourthwall
 *     credentials.
 * ============================================================================
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BOUTIQUES, ERA_BUNDLE_SPECS } from '../src/data/boutiques-catalog.mjs';
import { buildHarperAlbumDescriptionHtml, escapeHtml, loadEnv } from './fourthwall-admin.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const serversRoot = path.resolve(projectRoot, '../../..');
const developerRoot = path.resolve(serversRoot, '..');
const deployEnvPath = path.join(developerRoot, 'raggiesoft-deployment-tools/.env');
const assetsRoot = path.join(serversRoot, 'raggiesoft-assets');
const vaultsRoot = path.join(serversRoot, 'raggiesoft-vaults');
const errAssetsRoot = path.join(assetsRoot, 'engine-room-records');
const errVaultsRoot = path.join(vaultsRoot, 'engine-room-records');
const errCatalogPath = path.join(errAssetsRoot, 'catalog.json');
const printArtDir = path.join(developerRoot, 'ai-staging/fourthwall-print-art');
const stateFilePath = path.join(developerRoot, 'ai-staging/fourthwall-publish-state.json');

const API_BASE = 'https://api.fourthwall.com/open-api/v1.0';
const FOURTHWALL_MAX_FILE_BYTES = 1_073_741_824; // Fourthwall 1 GiB per-file ceiling

// Rate-limit spacing constants (milliseconds)
const HEAVY_MIN_INTERVAL_MS = 13600; // <= 4.41 req/min (cap: 5 req/min)
const MEDIUM_MIN_INTERVAL_MS = 3500; // <= 17.1 req/min (cap: 20 req/min)
const GENERAL_MIN_INTERVAL_MS = 350; // <= 28.5 req/10s (cap: 100 req/10s)

const lastCallAt = {
  heavy: 0,
  medium: 0,
  general: 0
};

/**
 * Asynchronous sleep helper used by our token-bucket rate-limit pacer.
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Waits until enough wall-clock time has elapsed since the previous call in
 * the requested Fourthwall rate-limit bucket (`'heavy'`, `'medium'`, `'general'`).
 */
async function paceBucket(bucket) {
  const minInterval =
    bucket === 'heavy'
      ? HEAVY_MIN_INTERVAL_MS
      : bucket === 'medium'
        ? MEDIUM_MIN_INTERVAL_MS
        : GENERAL_MIN_INTERVAL_MS;
  const now = Date.now();
  const elapsed = now - (lastCallAt[bucket] || 0);
  if (elapsed < minInterval) {
    const waitMs = minInterval - elapsed;
    await sleep(waitMs);
  }
  lastCallAt[bucket] = Date.now();
}

/**
 * Reads exact pixel dimensions (`{ width, height }`) of a PNG or JPEG file on
 * disk directly from its binary file headers in pure Node.js (zero Python/Pillow
 * dependency, < 0.1 ms per image, cross-platform across macOS, Linux, and Windows),
 * with a `/usr/bin/sips` fallback on macOS for any non-PNG/JPEG formats.
 */
function getImageDimensions(imagePath) {
  const buf = fs.readFileSync(imagePath);

  // 1. PNG (`89 50 4E 47 0D 0A 1A 0A` followed by 4-byte length + `'IHDR'` + 4-byte width + 4-byte height)
  if (
    buf.length >= 24 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf.toString('ascii', 12, 16) === 'IHDR'
  ) {
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20)
    };
  }

  // 2. JPEG (`FF D8` SOI followed by TLV marker segments up to an `SOF0..SOFC` frame header)
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset < buf.length) {
      while (offset < buf.length && buf[offset] !== 0xff) {
        offset += 1;
      }
      while (offset < buf.length && buf[offset] === 0xff) {
        offset += 1;
      }
      if (offset >= buf.length) break;

      const marker = buf[offset];
      offset += 1;

      // Standalone zero-payload markers (`TEM` 0x01, `RST0..RST7` 0xD0..0xD7, `SOI` 0xD8)
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
        continue;
      }
      // `EOI` (0xD9) or `SOS` Start of Scan (0xDA) ends header markers
      if (marker === 0xd9 || marker === 0xda) {
        break;
      }
      if (offset + 2 > buf.length) break;

      const segLen = buf.readUInt16BE(offset);
      if (segLen < 2 || offset + segLen > buf.length) break;

      // All `SOF` Start-of-Frame markers (`0xC0..0xCF` except `0xC4` DHT, `0xC8` JPG, `0xCC` DAC)
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc &&
        segLen >= 7
      ) {
        const height = buf.readUInt16BE(offset + 3);
        const width = buf.readUInt16BE(offset + 5);
        if (width > 0 && height > 0) {
          return { width, height };
        }
      }

      offset += segLen;
    }
  }

  // 3. Fallback to macOS built-in `/usr/bin/sips` for any other image container
  const sips = spawnSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', imagePath], {
    encoding: 'utf-8'
  });
  if (sips.status === 0 && sips.stdout) {
    const wMatch = /pixelWidth:\s*(\d+)/.exec(sips.stdout);
    const hMatch = /pixelHeight:\s*(\d+)/.exec(sips.stdout);
    if (wMatch && hMatch) {
      return {
        width: Number.parseInt(wMatch[1], 10),
        height: Number.parseInt(hMatch[1], 10)
      };
    }
  }

  throw new Error(`Failed reading image dimensions for ${imagePath}`);
}

/**
 * Loads or initializes our atomic checkpoint state in `ai-staging/fourthwall-publish-state.json`.
 */
function loadCheckpointState() {
  if (fs.existsSync(stateFilePath)) {
    try {
      return JSON.parse(fs.readFileSync(stateFilePath, 'utf-8'));
    } catch {
      // Fall through to clean structure
    }
  }
  return {
    updatedAt: new Date().toISOString(),
    mediaUploads: {}, // localPath -> { fileUrl, width, height, size }
    registeredImages: {}, // localPath -> { imageId, fileUrl, width, height }
    podProducts: {}, // key (`tee:the-stardust-engine`) -> { productId, name, boutique, kind }
    digitalProducts: {}, // key (`flac:1987-electric-color`) -> { productId, fileAttached, imageAttached, published, archiveName, sizeBytes }
    collections: {}, // slug -> { id, slug, name }
    promotions: {} // code -> { id, code }
  };
}

/**
 * Atomically writes checkpoint state to disk via temporary file rename so an
 * interrupted run can never leave half-written JSON.
 */
function saveCheckpointState(state) {
  state.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(stateFilePath), { recursive: true });
  const tmpPath = `${stateFilePath}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(state, null, 2)}\n`, 'utf-8');
  fs.renameSync(tmpPath, stateFilePath);
}

/**
 * Calls Fourthwall's Platform Open API via `/usr/bin/curl --config -` over
 * `stdin`, automatically pacing by rate-limit bucket and retrying on HTTP 429
 * or transient 5xx responses with exponential backoff.
 */
async function callFourthwallApi({ method, endpoint, user, pw, body = null, bucket = 'general', timeoutSec = 90 }) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  const backoffScheduleMs = [22000, 45000, 70000, 95000, 120000];

  for (let attempt = 0; attempt <= backoffScheduleMs.length; attempt += 1) {
    await paceBucket(bucket);
    if (bucket !== 'general') {
      lastCallAt.general = Date.now();
    }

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
    if (body !== null) {
      lines.push('header = "Content-Type: application/json"');
      lines.push(`data = "${esc(JSON.stringify(body))}"`);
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

    let data = null;
    try {
      data = rawBody.trim() ? JSON.parse(rawBody) : null;
    } catch {
      data = null;
    }

    if (status === 429 || status === 0 || status === 502 || status === 503 || status === 504) {
      if (attempt < backoffScheduleMs.length) {
        const waitMs = backoffScheduleMs[attempt];
        console.warn(
          `   ⏳ [HTTP ${status || 'TIMEOUT'}] on ${method} ${endpoint} — backing off ${(waitMs / 1000).toFixed(0)}s before retry ${attempt + 1}...`
        );
        await sleep(waitMs);
        continue;
      }
    }

    return { status, data, rawBody };
  }

  throw new Error(`Exhausted retries for ${method} ${endpoint}`);
}

/**
 * Streams a local file directly from disk to Fourthwall's pre-signed Google
 * Cloud Storage `uploadUrl` via `curl --upload-file`, including the mandatory
 * `Content-Type` and `x-goog-content-length-range: 0,<size>` signature headers
 * (and ZERO Fourthwall Basic Auth credentials!).
 */
async function uploadBytesToPresignedGcsUrl({ uploadUrl, filePath, contentType, sizeBytes }) {
  const backoffMs = [10000, 25000, 45000];
  for (let attempt = 0; attempt <= backoffMs.length; attempt += 1) {
    const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const cfgLines = [
      'request = "PUT"',
      `url = "${esc(uploadUrl)}"`,
      'silent',
      'show-error',
      `header = "Content-Type: ${esc(contentType)}"`,
      `header = "x-goog-content-length-range: 0,${sizeBytes}"`,
      `upload-file = "${esc(filePath)}"`,
      'write-out = "\\n__HTTP_STATUS__:%{http_code}"'
    ];

    // Allow up to 40 minutes per multi-disc lossless `.7z` / `.zip` upload on residential upstream
    const res = spawnSync('curl', ['--max-time', '2400', '--config', '-'], {
      input: cfgLines.join('\n'),
      encoding: 'utf-8'
    });

    const out = res.stdout || '';
    const marker = '\n__HTTP_STATUS__:';
    const pos = out.lastIndexOf(marker);
    const status = pos >= 0 ? Number.parseInt(out.slice(pos + marker.length).trim(), 10) : 0;

    if (status >= 200 && status < 300) {
      return;
    }

    if (attempt < backoffMs.length && (status === 0 || status === 429 || status >= 500)) {
      console.warn(
        `   ⏳ GCS PUT returned HTTP ${status || 'TIMEOUT'} for ${path.basename(filePath)} — retrying in ${backoffMs[attempt] / 1000}s...`
      );
      await sleep(backoffMs[attempt]);
      continue;
    }

    throw new Error(
      `GCS PUT failed (HTTP ${status}) for ${path.basename(filePath)}: ${out.slice(0, 300)} ${res.stderr || ''}`
    );
  }
}

/**
 * Uploads an image file (`image/png` or `image/jpeg`) through Fourthwall's
 * `/media/upload-url` endpoint and optionally registers it in `/media/images`
 * when `registerForPod = true`.
 */
async function ensureMediaImageUploaded({ filePath, registerForPod, state, user, pw }) {
  const absPath = path.resolve(filePath);
  const sizeBytes = fs.statSync(absPath).size;
  if (
    registerForPod &&
    state.registeredImages[absPath]?.imageId &&
    state.mediaUploads[absPath]?.size === sizeBytes
  ) {
    return state.registeredImages[absPath];
  }
  if (
    !registerForPod &&
    state.mediaUploads[absPath]?.fileUrl &&
    state.mediaUploads[absPath]?.size === sizeBytes
  ) {
    return state.mediaUploads[absPath];
  }

  const { width, height } = getImageDimensions(absPath);
  const ext = path.extname(absPath).toLowerCase();
  const contentType = ext === '.png' ? 'image/png' : 'image/jpeg';
  const fileName = path.basename(absPath);

  let uploadInfo =
    state.mediaUploads[absPath]?.size === sizeBytes ? state.mediaUploads[absPath] : null;
  if (!uploadInfo?.fileUrl) {
    const reqRes = await callFourthwallApi({
      method: 'POST',
      endpoint: '/media/upload-url',
      user,
      pw,
      bucket: 'medium',
      body: {
        fileName,
        contentType,
        size: sizeBytes
      }
    });
    if (reqRes.status < 200 || reqRes.status >= 300 || !reqRes.data?.uploadUrl) {
      throw new Error(
        `POST /media/upload-url failed (HTTP ${reqRes.status}) for ${fileName}: ${reqRes.rawBody}`
      );
    }

    await uploadBytesToPresignedGcsUrl({
      uploadUrl: reqRes.data.uploadUrl,
      filePath: absPath,
      contentType,
      sizeBytes
    });

    uploadInfo = {
      fileUrl: reqRes.data.fileUrl,
      width,
      height,
      size: sizeBytes
    };
    state.mediaUploads[absPath] = uploadInfo;
    saveCheckpointState(state);
  }

  if (!registerForPod) {
    return uploadInfo;
  }

  const regRes = await callFourthwallApi({
    method: 'POST',
    endpoint: '/media/images',
    user,
    pw,
    bucket: 'general',
    body: {
      fileUrl: uploadInfo.fileUrl,
      width: uploadInfo.width,
      height: uploadInfo.height
    }
  });
  if (regRes.status < 200 || regRes.status >= 300 || !regRes.data?.id) {
    throw new Error(
      `POST /media/images failed (HTTP ${regRes.status}) for ${fileName}: ${regRes.rawBody}`
    );
  }

  const registered = {
    imageId: regRes.data.id,
    fileUrl: uploadInfo.fileUrl,
    width: uploadInfo.width,
    height: uploadInfo.height
  };
  state.registeredImages[absPath] = registered;
  saveCheckpointState(state);
  return registered;
}

/**
 * Discovers all 100%-complete albums on disk (enforcing the strict `tracks.json`
 * + `hq-mp3/` + `web-mp3/` + `vault/wav/` + `vault/archives/*-flac.7z` gate).
 */
function discoverCompleteAlbumsWithVaultArchives() {
  const catalog = JSON.parse(fs.readFileSync(errCatalogPath, 'utf-8'));
  const complete = [];

  for (const album of catalog) {
    const artistSlug = String(album.artistSlug || '').trim();
    const albumSlug = String(album.slug || '').trim();
    if (!artistSlug || !albumSlug) continue;

    const catTracks = Array.isArray(album.tracks) ? album.tracks : [];
    if (catTracks.length === 0 || !catTracks.every((t) => Boolean(t.isPlayable))) continue;
    if (
      album.isComplete === false ||
      String(album.status || '').toLowerCase() === 'in-progress' ||
      String(album.status || '').toLowerCase() === 'coming-soon'
    ) {
      continue;
    }

    const albumAssetsDir = path.join(errAssetsRoot, 'artists', artistSlug, albumSlug);
    const albumJsonPath = path.join(albumAssetsDir, 'album.json');
    if (fs.existsSync(albumJsonPath)) {
      const aj = JSON.parse(fs.readFileSync(albumJsonPath, 'utf-8'));
      const ajStatus = String(aj.status || '').trim().toLowerCase();
      const ajCws = String(aj.creativeWorkStatus || '').trim().toLowerCase();
      const ajPlanned = Number(aj.plannedTrackCount) || 0;
      if (
        aj.isComplete === false ||
        ajStatus === 'in-progress' ||
        ajStatus === 'coming-soon' ||
        ajCws === 'in production' ||
        (ajCws === 'upcoming release' && aj.isComplete !== true) ||
        (ajPlanned > 0 && catTracks.length < ajPlanned)
      ) {
        continue;
      }
    }
    const tracksJsonPath = path.join(albumAssetsDir, 'tracks.json');
    if (!fs.existsSync(tracksJsonPath)) continue;

    const parsed = JSON.parse(fs.readFileSync(tracksJsonPath, 'utf-8'));
    const tjTracks = Array.isArray(parsed) ? parsed : Array.isArray(parsed.tracks) ? parsed.tracks : [];
    if (tjTracks.length === 0) continue;

    const albumVaultDir = path.join(errVaultsRoot, 'artists', artistSlug, albumSlug, 'vault');
    const wavDir = path.join(albumVaultDir, 'wav');
    let allReady = true;
    for (const tr of tjTracks) {
      const fn = String(tr.fileName || tr.file || tr.slug || '').trim();
      if (
        !fn ||
        !fs.existsSync(path.join(albumAssetsDir, 'hq-mp3', `${fn}.mp3`)) ||
        !fs.existsSync(path.join(albumAssetsDir, 'web-mp3', `${fn}.mp3`)) ||
        !fs.existsSync(path.join(wavDir, `${fn}.wav`))
      ) {
        allReady = false;
        break;
      }
    }
    if (!allReady) continue;

    const archDir = path.join(albumVaultDir, 'archives');
    const archFiles = fs.existsSync(archDir)
      ? fs.readdirSync(archDir).filter((f) => /\.(?:zip|7z)$/i.test(f))
      : [];
    const pickArch = (suffix) =>
      archFiles
        .filter((f) => f.endsWith(suffix))
        .sort((a, b) => a.length - b.length)[0] || null;

    const flacFile = pickArch('-flac.7z');
    const alacFile = pickArch('-alac.zip');
    const wavFile = pickArch('-wav.7z');
    const stdFile = pickArch('-standard-archive.zip');
    const coverArtPath = path.join(albumAssetsDir, 'album-art.jpg');

    if (!flacFile || !fs.existsSync(coverArtPath)) {
      throw new Error(`Missing FLAC archive or album-art.jpg for complete album ${artistSlug}/${albumSlug}`);
    }

    const partsDir = path.join(archDir, 'parts');
    const partsManifestPath = path.join(partsDir, 'manifest.json');
    let partsManifest = null;
    if (fs.existsSync(partsManifestPath)) {
      try {
        partsManifest = JSON.parse(fs.readFileSync(partsManifestPath, 'utf-8'));
      } catch {
        partsManifest = null;
      }
    }

    const resolveEditionOffers = (editionKey, singleFileName, contentType, basePrice) => {
      const fullPath = path.join(archDir, singleFileName);
      const fullStat = fs.statSync(fullPath);
      const fullSize = fullStat.size;
      const fullMtimeMs = Math.trunc(fullStat.mtimeMs);

      if (fullSize < FOURTHWALL_MAX_FILE_BYTES) {
        return {
          filePath: fullPath,
          fileName: singleFileName,
          sizeBytes: fullSize,
          offers: [
            {
              stateKeySuffix: '',
              productNameSuffix: '',
              price: basePrice,
              filePath: fullPath,
              fileName: singleFileName,
              sizeBytes: fullSize,
              mtimeMs: fullMtimeMs,
              contentType,
              partNum: 1,
              totalParts: 1
            }
          ]
        };
      }

      // Fourthwall enforces a 1 GiB (`1,073,741,824` byte) ceiling per Offer (`offerId`).
      // For multi-disc box sets exceeding 1 GiB, publish one Offer per standalone disc-grouped
      // volume whose prices sum to the exact edition price (`$8.00` / `$12.00` / `$15.00`),
      // while `store.raggiesoft.com` merges them into ONE single format option that adds all
      // volume `variantId`s to the buyer's bag in a single click!
      const mParts = partsManifest?.editions?.[editionKey]?.parts;
      if (!Array.isArray(mParts) || mParts.length < 2) {
        throw new Error(
          `Archive ${singleFileName} (${fullSize} bytes) exceeds Fourthwall 1 GiB per-offer cap and has no <1 GiB disc parts in ${partsDir}. Run harper/split-fourthwall-parts.mjs first.`
        );
      }

      const totalCents = Math.round(basePrice * 100);
      const basePartCents = Math.floor(totalCents / mParts.length);
      const remainderCents = totalCents - basePartCents * mParts.length;

      const offers = mParts.map((p, idx) => {
        const pPath = path.join(partsDir, p.fileName);
        if (!fs.existsSync(pPath)) {
          throw new Error(`Missing multi-disc part archive on disk: ${pPath}`);
        }
        const pStat = fs.statSync(pPath);
        const pSize = pStat.size;
        if (pSize >= FOURTHWALL_MAX_FILE_BYTES) {
          throw new Error(`Part archive ${p.fileName} (${pSize} bytes) exceeds Fourthwall 1 GiB limit!`);
        }
        const partNum = Number(p.partNum || idx + 1);
        const totalParts = Number(p.totalParts || mParts.length);
        const discLabel =
          p.firstDisc && p.lastDisc
            ? p.firstDisc === p.lastDisc
              ? `Disc ${p.firstDisc}`
              : `Discs ${p.firstDisc}–${p.lastDisc}`
            : `Volume ${partNum}`;
        const partPrice = (basePartCents + (idx < remainderCents ? 1 : 0)) / 100;

        return {
          stateKeySuffix: `:part-${partNum}-of-${totalParts}`,
          productNameSuffix: ` (Part ${partNum} of ${totalParts}: ${discLabel})`,
          price: Number(partPrice.toFixed(2)),
          filePath: pPath,
          fileName: p.fileName,
          sizeBytes: pSize,
          mtimeMs: Math.trunc(pStat.mtimeMs),
          contentType,
          partNum,
          totalParts
        };
      });

      return {
        filePath: fullPath,
        fileName: singleFileName,
        sizeBytes: fullSize,
        offers
      };
    };

    complete.push({
      album,
      artistSlug,
      albumSlug,
      coverArtPath,
      archives: {
        flac: {
          edition: 'flac',
          price: 12.0,
          titleSuffix: 'Lossless FLAC Master Vault',
          contentType: 'application/x-7z-compressed',
          ...resolveEditionOffers('flac', flacFile, 'application/x-7z-compressed', 12.0)
        },
        ...(alacFile
          ? {
              alac: {
                edition: 'alac',
                price: 12.0,
                titleSuffix: 'Apple Lossless Master Vault (ALAC)',
                contentType: 'application/zip',
                ...resolveEditionOffers('alac', alacFile, 'application/zip', 12.0)
              }
            }
          : {}),
        ...(stdFile
          ? {
              standard: {
                edition: 'standard',
                price: 8.0,
                titleSuffix: 'Standard Digital Archive (MP3 & OGG)',
                contentType: 'application/zip',
                ...resolveEditionOffers('standard', stdFile, 'application/zip', 8.0)
              }
            }
          : {}),
        ...(wavFile
          ? {
              wav: {
                edition: 'wav',
                price: 15.0,
                titleSuffix: 'Studio Master Archive (.wav)',
                contentType: 'application/x-7z-compressed',
                ...resolveEditionOffers('wav', wavFile, 'application/x-7z-compressed', 15.0)
              }
            }
          : {})
      }
    });
  }

  return complete;
}

/**
 * Builds the physical Print-on-Demand manifest:
 *   - `--tier free`: 18 curated POD products covering ALL 17 Branded Boutiques
 *     and ALL 4 backend-renderable categories (`7` Crew Tees, `5` Extended 31.5"
 *     Desk Mats, `3` Black Glossy Ceramic Mugs, `3` Die-Cut Vinyl Stickers) so
 *     `28 albums + 18 POD = 46 offers` fits Fourthwall Free (`50` max)!
 *   - `--tier pro`: All `68` POD products (`17` boutiques × `4` categories).
 */
function buildPodManifest(tier = 'free') {
  const boutiqueBySlug = new Map(BOUTIQUES.map((b) => [b.slug, b]));

  const freeMatrix = [
    // 7 Comfort Colors 1717 Heavyweight Crew Tees ($28.00)
    ['tee', 'the-stardust-engine'],
    ['tee', 'crimson-node'],
    ['tee', 'the-paper-wall'],
    ['tee', 'fractured-prisms'],
    ['tee', 'engine-room-records'],
    ['tee', 'project-knox'],
    ['tee', 'raggiesoft'],
    // 5 Extended 31.5" x 15.5" Panoramic Studio Desk Mats ($28.00)
    ['pad', 'the-stardust-engine'],
    ['pad', 'mana-canvas'],
    ['pad', 'silver-gauntlet-of-aethel'],
    ['pad', 'cedar-run'],
    ['pad', 'runebreaker'],
    // 3 Dual-Sided Black Glossy Ceramic Studio Mugs ($18.00 / $19.55)
    ['mug', 'ocean-view-archives'],
    ['mug', 'story-crossroads'],
    ['mug', 'the-arctic-symphony-project'],
    // 3 Contour Die-Cut Satin Vinyl Stickers ($5.50 / $5.98)
    ['sticker', 'firelight'],
    ['sticker', 'the-hoshizora-ensemble'],
    ['sticker', 'storetrainer']
  ];

  const pairs =
    tier === 'pro'
      ? BOUTIQUES.flatMap((b) => [
          ['tee', b.slug],
          ['pad', b.slug],
          ['mug', b.slug],
          ['sticker', b.slug]
        ])
      : freeMatrix;

  return pairs.map(([kind, bSlug]) => {
    const b = boutiqueBySlug.get(bSlug);
    if (!b) throw new Error(`Unknown boutique slug: ${bSlug}`);
    const bName = escapeHtml(b.name);
    const deptLabel =
      b.department === 'music'
        ? 'Engine Room Records'
        : b.department === 'worlds'
          ? 'Ocean View Archives & Story Crossroads'
          : 'RaggieSoft';

    if (kind === 'tee') {
      return {
        key: `tee:${b.slug}`,
        kind: 'tee',
        collectionTypeSlug: 'crew-tees',
        boutique: b.slug,
        artPath: path.join(printArtDir, `${b.slug}-tee-front.png`),
        requestBody: {
          type: 'design',
          productTemplateId: 'pro_8be1acca2fe7403f89',
          name: `${b.name} — Heavyweight Crew Tee`,
          description: [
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
          colors: ['Pepper', 'Black', 'True Navy'],
          sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
          profitMargin: 12.55,
          publishOnCreate: true,
          regionSpec: { region: 'front_large', placementStrategy: 'AUTO' }
        }
      };
    }

    if (kind === 'pad') {
      return {
        key: `pad:${b.slug}`,
        kind: 'pad',
        collectionTypeSlug: 'studio-desk-mats',
        boutique: b.slug,
        artPath: path.join(printArtDir, `${b.slug}-desk-mat.png`),
        requestBody: {
          type: 'design',
          productTemplateId: 'pro_a0e4db25108747b496',
          name: `${b.name} — Extended Studio Desk Mat`,
          description: [
            `<p><strong>Official ${escapeHtml(deptLabel)} Desk &amp; Studio Gear</strong></p>`,
            `<p>Anchor your desk or mixing console with full-bleed widescreen artwork from <strong>${bName}</strong> across an expansive 31.5" &times; 15.5" surface, finished with anti-fray stitched edges and a non-slip natural rubber base.</p>`,
            `<ul>`,
            `<li><strong>Dimensions:</strong> Extended Widescreen 31.5" &times; 15.5"</li>`,
            `<li><strong>Surface:</strong> Low-friction micro-woven polyester cloth calibrated for optical and laser mice</li>`,
            `<li><strong>Base:</strong> Non-slip natural rubber backing with durable stitched edges</li>`,
            `</ul>`,
            `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
            `<p><em><strong>Real-World:</strong> Print-on-demand desk mat featuring original RaggieSoft artwork by Michael P. Ragsdale, fulfilled by Fourthwall.</em></p>`
          ].join('\n'),
          profitMargin: 15.0,
          publishOnCreate: true,
          regionSpec: {
            region: 'default',
            placementStrategy: 'PLACEMENT_ID',
            placementId: 'fullSize'
          }
        }
      };
    }

    if (kind === 'mug') {
      return {
        key: `mug:${b.slug}`,
        kind: 'mug',
        collectionTypeSlug: 'studio-ceramic-mugs',
        boutique: b.slug,
        artPath: path.join(printArtDir, `${b.slug}-mug-wrap.png`),
        requestBody: {
          type: 'design',
          productTemplateId: 'pro_dWMJDO04TgWcXKGQohVnHw',
          name: `${b.name} — Black Glossy Studio Mug`,
          description: [
            `<p><strong>Official ${escapeHtml(deptLabel)} Studio Drinkware</strong></p>`,
            `<p>Enjoy a steaming mug of hot chocolate during late-night reading or studio sessions with the official dual-sided <strong>${bName}</strong> glossy black ceramic mug.</p>`,
            `<ul>`,
            `<li><strong>Design:</strong> Dual-sided ${bName} Emblem &amp; Nameplate</li>`,
            `<li><strong>Material:</strong> Glossy black ceramic (11oz and 15oz sizes)</li>`,
            `<li><strong>Care:</strong> Lead- and BPA-free ceramic construction</li>`,
            `</ul>`,
            `<p><strong><span style="color: #ffc107;">⚠</span> ARCHIVIST &amp; META NOTE:</strong></p>`,
            `<p><em><strong>Real-World:</strong> Print-on-demand ceramic drinkware featuring original RaggieSoft artwork by Michael P. Ragsdale, fulfilled by Fourthwall.</em></p>`
          ].join('\n'),
          sizes: ['11oz', '15oz'],
          profitMargin: 9.05,
          publishOnCreate: true,
          regionSpec: { region: 'default', placementStrategy: 'FULL_REGION' }
        }
      };
    }

    return {
      key: `sticker:${b.slug}`,
      kind: 'sticker',
      collectionTypeSlug: 'die-cut-stickers',
      boutique: b.slug,
      artPath: path.join(printArtDir, `${b.slug}-sticker.png`),
      requestBody: {
        type: 'design',
        productTemplateId: 'pro_Lb6UCK4GSZG78aY5iN4cFQ',
        name: `${b.name} — Die-Cut Vinyl Sticker`,
        description: [
          `<p><strong>Official ${escapeHtml(deptLabel)} Collectibles</strong></p>`,
          `<p>Weatherproof, UV-laminated contour die-cut satin vinyl sticker featuring the official <strong>${bName}</strong> emblem—built for laptops, guitar cases, flight trunks, and water bottles.</p>`,
          `<ul>`,
          `<li><strong>Material:</strong> Thick weather-resistant satin-finish laminated vinyl</li>`,
          `<li><strong>Cut:</strong> Precision contour die-cut with easy-peel backing (3" &times; 3" and 4" &times; 4")</li>`,
          `</ul>`
        ].join('\n'),
        sizes: ['3" x 3"', '4" x 4"'],
        profitMargin: 1.23,
        publishOnCreate: true,
        regionSpec: { region: 'front', placementStrategy: 'AUTO' }
      }
    };
  });
}

/**
 * Fetches every non-archived Fourthwall product across all paginated result pages
 * (`size=50` per page) so `existingByName` never misses items once total offers
 * exceed 100 under Fourthwall Pro.
 */
async function fetchAllNonArchivedProducts({ user, pw }) {
  const all = [];
  for (let page = 0; page < 20; page += 1) {
    const res = await callFourthwallApi({
      method: 'GET',
      endpoint: `/products?page=${page}&size=50`,
      user,
      pw
    });
    if (res.status < 200 || res.status >= 300) break;
    const batch = Array.isArray(res.data?.results) ? res.data.results : [];
    for (const p of batch) {
      if (p?.access?.type !== 'ARCHIVED') all.push(p);
    }
    if (res.data?.paging?.hasNextPage === false || batch.length < 50) break;
  }
  return all;
}

/**
 * Publishes a single physical POD product (`type: "design"`), saving checkpoints
 * after image registration and product creation.
 */
async function publishOnePodItem({ item, existingByName, state, user, pw }) {
  if (state.podProducts[item.key]?.productId) {
    console.log(`   ⏭️  [POD Cached] ${item.requestBody.name} -> ${state.podProducts[item.key].productId}`);
    return state.podProducts[item.key].productId;
  }

  const preExisting = existingByName.get(item.requestBody.name);
  if (preExisting) {
    state.podProducts[item.key] = {
      productId: preExisting.id,
      name: item.requestBody.name,
      boutique: item.boutique,
      kind: item.kind
    };
    saveCheckpointState(state);
    console.log(`   ♻️  [POD Adopted] ${item.requestBody.name} -> ${preExisting.id}`);
    return preExisting.id;
  }

  if (!fs.existsSync(item.artPath)) {
    throw new Error(`Missing print-ready PNG: ${item.artPath}`);
  }

  console.log(`   🎨 Uploading & registering print PNG for: ${item.requestBody.name}...`);
  const regImg = await ensureMediaImageUploaded({
    filePath: item.artPath,
    registerForPod: true,
    state,
    user,
    pw
  });

  const { regionSpec, ...baseReq } = item.requestBody;
  const payload = {
    ...baseReq,
    regions: [
      {
        ...regionSpec,
        imageId: regImg.imageId
      }
    ]
  };

  console.log(`   👕 Creating Fourthwall POD product: ${item.requestBody.name}...`);
  let res = null;
  for (let podTry = 1; podTry <= 3; podTry += 1) {
    res = await callFourthwallApi({
      method: 'POST',
      endpoint: '/products',
      user,
      pw,
      bucket: 'heavy',
      timeoutSec: 120,
      body: payload
    });

    if (res.status >= 200 && res.status < 300 && res.data?.productId) {
      break;
    }

    // Fourthwall's sync design pipeline occasionally returns HTTP 500 after 57s
    // while `CREATING_OFFER` finishes asynchronously 2–10s later. Always check
    // `GET /products` before retrying so we never create a duplicate offer!
    if (res.status >= 500 && podTry < 3) {
      console.warn(
        `   ⏳ POD pipeline returned HTTP ${res.status} on attempt ${podTry} for ${item.requestBody.name} — waiting 18s and checking if offer completed asynchronously...`
      );
      await sleep(18000);
      const refreshedList = await fetchAllNonArchivedProducts({ user, pw });
      const foundAsync = refreshedList.find(
        (p) => String(p.name || '') === item.requestBody.name
      );
      if (foundAsync?.id) {
        state.podProducts[item.key] = {
          productId: foundAsync.id,
          name: item.requestBody.name,
          boutique: item.boutique,
          kind: item.kind
        };
        saveCheckpointState(state);
        console.log(`   ♻️  [POD Completed Async] ${item.requestBody.name} -> ${foundAsync.id}`);
        return foundAsync.id;
      }
      console.warn(`   🔁 Offer not found yet — retrying POST /products (attempt ${podTry + 1}/3)...`);
      continue;
    }
    break;
  }

  if (!res || res.status < 200 || res.status >= 300 || !res.data?.productId) {
    throw new Error(
      `POST /products (POD) failed (HTTP ${res?.status}) for ${item.requestBody.name}: ${res?.rawBody}`
    );
  }

  state.podProducts[item.key] = {
    productId: res.data.productId,
    customizationId: res.data.customizationId || null,
    name: item.requestBody.name,
    boutique: item.boutique,
    kind: item.kind
  };
  saveCheckpointState(state);
  console.log(
    `   ✅ [POD Live] ${item.requestBody.name} -> ${res.data.productId} (${(res.data.images || []).length} mockups rendered)`
  );
  return res.data.productId;
}

/**
 * Publishes a single Harper Vault digital album edition (`type: "digital"`),
 * attaches its downloadable archive from `raggiesoft-vaults` and its `album-art.jpg`
 * showcase cover, and flips its state to `PUBLIC`.
 *
 * When `refreshDigital = true` (`--refresh-digital`), any pre-reset or outdated
 * Fourthwall digital product matching this edition is archived via
 * `DELETE /open-api/v1.0/products/{oldId}` and replaced with a freshly created
 * product carrying the updated Two-Tier Collector Studio Master HTML description
 * and newly rebuilt Harper Vault archive. Checkpointed via `refreshedTwoTier` +
 * `archiveMtimeMs` so an interrupted refresh resumes cleanly without re-uploading
 * already-refreshed albums.
 */
async function publishOneDigitalAlbum({
  entry,
  editionKey,
  existingList,
  existingByName,
  state,
  user,
  pw,
  refreshDigital = false
}) {
  const spec = entry.archives[editionKey];
  if (!spec) return [];

  const offers =
    Array.isArray(spec.offers) && spec.offers.length > 0
      ? spec.offers
      : [
          {
            stateKeySuffix: '',
            productNameSuffix: '',
            price: spec.price,
            filePath: spec.filePath,
            fileName: spec.fileName,
            sizeBytes: spec.sizeBytes,
            mtimeMs: Math.trunc(fs.statSync(spec.filePath).mtimeMs),
            contentType: spec.contentType,
            partNum: 1,
            totalParts: 1
          }
        ];

  // If this edition split into multi-part Offers (`offers.length > 1`), clean any obsolete
  // un-suffixed checkpoint record left over from an unsplit attempt.
  if (offers.length > 1 && state.digitalProducts[`${editionKey}:${entry.albumSlug}`]) {
    const staleRec = state.digitalProducts[`${editionKey}:${entry.albumSlug}`];
    if (staleRec?.productId) {
      await callFourthwallApi({
        method: 'DELETE',
        endpoint: `/products/${staleRec.productId}`,
        user,
        pw,
        bucket: 'general'
      });
    }
    delete state.digitalProducts[`${editionKey}:${entry.albumSlug}`];
    saveCheckpointState(state);
  }

  let coverUpload = null;
  const publishedIds = [];

  for (const offerSpec of offers) {
    const currentMtimeMs = offerSpec.mtimeMs;
    const stateKey = `${editionKey}:${entry.albumSlug}${offerSpec.stateKeySuffix}`;
    const productName = `${entry.album.title} — ${spec.titleSuffix}${offerSpec.productNameSuffix}`;
    let record = state.digitalProducts[stateKey];

    if (refreshDigital) {
      const isCurrentRefresh = Boolean(
        record?.refreshedTwoTier &&
          record?.archiveMtimeMs === currentMtimeMs &&
          record?.sizeBytes === offerSpec.sizeBytes &&
          record?.productId &&
          record?.fileAttached &&
          record?.imageAttached &&
          record?.published
      );
      if (isCurrentRefresh) {
        console.log(`   ⏭️  [Album Refreshed & Current] ${productName} -> ${record.productId}`);
        publishedIds.push(record.productId);
        continue;
      }

      // Collect every pre-reset Fourthwall product matching this SKU (from checkpoint + live shop list)
      const matchingLive = (existingList || []).filter((p) => String(p?.name || '') === productName);
      const oldIdsToArchive = [
        ...new Set([record?.productId, ...matchingLive.map((p) => p.id)].filter(Boolean))
      ];

      for (const oldId of oldIdsToArchive) {
        const delRes = await callFourthwallApi({
          method: 'DELETE',
          endpoint: `/products/${oldId}`,
          user,
          pw,
          bucket: 'general'
        });
        if ((delRes.status >= 200 && delRes.status < 300) || delRes.status === 404) {
          console.log(`   🗑️  Archived pre-reset digital SKU ${oldId} (${productName})`);
        } else {
          const hideRes = await callFourthwallApi({
            method: 'PUT',
            endpoint: `/products/${oldId}/state`,
            user,
            pw,
            bucket: 'general',
            body: { state: 'HIDDEN' }
          });
          if (hideRes.status < 200 || hideRes.status >= 300) {
            throw new Error(
              `Failed archiving/hiding pre-reset digital SKU ${oldId} (DELETE HTTP ${delRes.status}, PUT state HTTP ${hideRes.status}): ${delRes.rawBody}`
            );
          }
          console.warn(`   ⚠️  Hid pre-reset digital SKU ${oldId} (DELETE returned HTTP ${delRes.status})`);
        }
      }

      if (Array.isArray(existingList)) {
        for (let idx = existingList.length - 1; idx >= 0; idx -= 1) {
          if (oldIdsToArchive.includes(existingList[idx]?.id)) {
            existingList.splice(idx, 1);
          }
        }
      }
      existingByName.delete(productName);
      record = null;
      delete state.digitalProducts[stateKey];
      saveCheckpointState(state);
    } else if (record?.productId && record.fileAttached && record.imageAttached && record.published) {
      console.log(`   ⏭️  [Album Cached] ${productName} -> ${record.productId}`);
      publishedIds.push(record.productId);
      continue;
    }

    if (!record?.productId && !refreshDigital) {
      const preExisting = existingByName.get(productName);
      if (preExisting) {
        record = {
          productId: preExisting.id,
          name: productName,
          albumSlug: entry.albumSlug,
          boutique: entry.artistSlug,
          edition: editionKey,
          archiveName: offerSpec.fileName,
          sizeBytes: offerSpec.sizeBytes,
          archiveMtimeMs: currentMtimeMs,
          fileAttached: Array.isArray(preExisting.digitalFiles) && preExisting.digitalFiles.length > 0,
          imageAttached: Array.isArray(preExisting.images) && preExisting.images.length > 0,
          published: preExisting?.access?.type === 'PUBLIC'
        };
        state.digitalProducts[stateKey] = record;
        saveCheckpointState(state);
      }
    }

    // 1. Ensure cover art is uploaded to `/media/upload-url` first
    if (!coverUpload) {
      coverUpload = await ensureMediaImageUploaded({
        filePath: entry.coverArtPath,
        registerForPod: false,
        state,
        user,
        pw
      });
    }

    // 2. Create digital product shell (`publishOnCreate: false` until archive + art are attached!)
    if (!record?.productId) {
      const descriptionHtml = buildHarperAlbumDescriptionHtml(
        entry.album,
        editionKey,
        offerSpec.totalParts
      );
      console.log(
        `   💿 Creating digital album shell: ${productName} ($${offerSpec.price.toFixed(2)}, ${(offerSpec.sizeBytes / (1024 * 1024)).toFixed(1)} MB)...`
      );
      const createRes = await callFourthwallApi({
        method: 'POST',
        endpoint: '/products',
        user,
        pw,
        bucket: 'heavy',
        body: {
          type: 'digital',
          name: productName,
          description: descriptionHtml,
          price: offerSpec.price,
          publishOnCreate: false
        }
      });

      if (createRes.status < 200 || createRes.status >= 300 || !createRes.data?.productId) {
        throw new Error(
          `POST /products (digital) failed (HTTP ${createRes.status}) for ${productName}: ${createRes.rawBody}`
        );
      }

      record = {
        productId: createRes.data.productId,
        name: productName,
        albumSlug: entry.albumSlug,
        boutique: entry.artistSlug,
        edition: editionKey,
        archiveName: offerSpec.fileName,
        sizeBytes: offerSpec.sizeBytes,
        archiveMtimeMs: currentMtimeMs,
        partNum: offerSpec.partNum,
        totalParts: offerSpec.totalParts,
        refreshedTwoTier: true,
        fileAttached: false,
        imageAttached: false,
        published: false
      };
      state.digitalProducts[stateKey] = record;
      saveCheckpointState(state);
    }

    // 3. Upload & confirm the `< 1 GiB` Harper Vault archive
    if (!record.fileAttached) {
      console.log(
        `      ↳ Uploading ${offerSpec.fileName} (${(offerSpec.sizeBytes / (1024 * 1024)).toFixed(1)} MB) to Fourthwall GCS...`
      );
      const urlRes = await callFourthwallApi({
        method: 'POST',
        endpoint: `/products/${record.productId}/digital-files/upload-url`,
        user,
        pw,
        bucket: 'general',
        body: {
          fileName: offerSpec.fileName,
          contentType: offerSpec.contentType,
          size: offerSpec.sizeBytes
        }
      });
      if (urlRes.status < 200 || urlRes.status >= 300 || !urlRes.data?.uploadUrl) {
        throw new Error(
          `POST /digital-files/upload-url failed (HTTP ${urlRes.status}) for ${offerSpec.fileName}: ${urlRes.rawBody}`
        );
      }

      await uploadBytesToPresignedGcsUrl({
        uploadUrl: urlRes.data.uploadUrl,
        filePath: offerSpec.filePath,
        contentType: offerSpec.contentType,
        sizeBytes: offerSpec.sizeBytes
      });

      const confirmRes = await callFourthwallApi({
        method: 'POST',
        endpoint: `/products/${record.productId}/digital-files`,
        user,
        pw,
        bucket: 'general',
        body: {
          fileUrl: urlRes.data.fileUrl,
          fileName: offerSpec.fileName
        }
      });
      if (confirmRes.status < 200 || confirmRes.status >= 300) {
        throw new Error(
          `POST /digital-files confirm failed (HTTP ${confirmRes.status}) for ${offerSpec.fileName}: ${confirmRes.rawBody}`
        );
      }

      record.fileAttached = true;
      saveCheckpointState(state);
    }

    // 4. Attach showcase album cover image
    if (!record.imageAttached) {
      const imgRes = await callFourthwallApi({
        method: 'POST',
        endpoint: `/products/${record.productId}/images`,
        user,
        pw,
        bucket: 'general',
        body: {
          images: [
            {
              url: coverUpload.fileUrl,
              width: coverUpload.width,
              height: coverUpload.height
            }
          ]
        }
      });
      if (imgRes.status < 200 || imgRes.status >= 300) {
        throw new Error(
          `POST /products/${record.productId}/images failed (HTTP ${imgRes.status}): ${imgRes.rawBody}`
        );
      }
      record.imageAttached = true;
      saveCheckpointState(state);
    }

    // 5. Transition lifecycle state from `HIDDEN` -> `PUBLIC`
    if (!record.published) {
      const pubRes = await callFourthwallApi({
        method: 'PUT',
        endpoint: `/products/${record.productId}/state`,
        user,
        pw,
        bucket: 'general',
        body: { state: 'PUBLIC' }
      });
      if (pubRes.status < 200 || pubRes.status >= 300) {
        throw new Error(
          `PUT /products/${record.productId}/state PUBLIC failed (HTTP ${pubRes.status}): ${pubRes.rawBody}`
        );
      }
      record.published = true;
      saveCheckpointState(state);
    }

    console.log(`   ✅ [Album Live] ${productName} -> ${record.productId}`);
    publishedIds.push(record.productId);
  }

  return publishedIds;
}

/**
 * Synchronizes all 17 Boutique Collections + 5 Product Category Collections on
 * Fourthwall so both Fourthwall's Storefront API (`/v1/collections/<slug>/products`)
 * and `store.raggiesoft.com` share clean structured collections!
 */
async function syncFourthwallCollections({ boutiqueOfferIds, categoryOfferIds, state, user, pw }) {
  console.log('\n🗂️  Synchronizing Fourthwall Collections...');
  const listRes = await callFourthwallApi({
    method: 'GET',
    endpoint: '/collections?page=0&size=100',
    user,
    pw
  });
  const existingCols = Array.isArray(listRes.data?.results) ? listRes.data.results : [];
  const byName = new Map(existingCols.map((c) => [String(c.name || '').toLowerCase(), c]));
  const bySlug = new Map(existingCols.map((c) => [String(c.slug || '').toLowerCase(), c]));

  // Hide legacy pre-rebuild empty sub-collections so `/collections` stays 100% clean
  const legacyHideSlugs = new Set([
    'fractured-prisms-the-audiophile-vault',
    'the-stardust-engine-albums',
    'the-audiophile-vault'
  ]);
  for (const col of existingCols) {
    if (legacyHideSlugs.has(String(col.slug || '').toLowerCase()) && col.available !== false) {
      await callFourthwallApi({
        method: 'PUT',
        endpoint: `/collections/${col.id}/availability`,
        user,
        pw,
        body: { available: false }
      });
    }
  }

  const desired = [];
  for (const b of BOUTIQUES) {
    const ids = boutiqueOfferIds.get(b.slug) || [];
    if (ids.length === 0) continue;
    desired.push({
      key: b.slug,
      name: b.name,
      description: b.summary,
      offerIds: ids
    });
  }

  const categorySpecs = [
    ['lossless-albums', 'Lossless Album Vaults (FLAC, Apple Lossless & WAV)', 'Bit-for-bit Lossless FLAC, Apple Lossless (.m4a), uncompressed Studio Master WAV, and MP3/OGG album archives packed by Harper with digital booklets, timed lyrics, studio prompts, and 4K cover art.'],
    ['crew-tees', 'Comfort Colors Heavyweight Crew Tees', 'Garment-dyed 100% ring-spun Comfort Colors 1717 cotton tees across Engine Room Records, Ocean View Archives, and RaggieSoft.'],
    ['studio-desk-mats', 'Extended Studio Desk Mats', 'Full-bleed 31.5" x 15.5" panoramic widescreen desk mats with stitched borders and non-slip rubber backing.'],
    ['studio-ceramic-mugs', 'Glossy Ceramic Studio Mugs', 'Dual-sided black glossy 11oz and 15oz ceramic studio mugs for reading rooms and late-night sessions.'],
    ['die-cut-stickers', 'Contour Die-Cut Vinyl Stickers', 'Weatherproof satin-laminated contour die-cut emblems for laptops, guitar cases, and water bottles.']
  ];
  for (const [slug, name, description] of categorySpecs) {
    const ids = categoryOfferIds.get(slug) || [];
    if (ids.length === 0) continue;
    desired.push({ key: slug, name, description, offerIds: ids });
  }

  for (const col of desired) {
    const found =
      bySlug.get(col.key.toLowerCase()) ||
      byName.get(col.name.toLowerCase()) ||
      (state.collections[col.key]?.id ? { id: state.collections[col.key].id, slug: state.collections[col.key].slug } : null);

    if (found?.id) {
      const upd = await callFourthwallApi({
        method: 'PUT',
        endpoint: `/collections/${found.id}`,
        user,
        pw,
        body: {
          name: col.name,
          description: col.description,
          offerIds: col.offerIds
        }
      });
      if (upd.status >= 200 && upd.status < 300) {
        await callFourthwallApi({
          method: 'PUT',
          endpoint: `/collections/${found.id}/availability`,
          user,
          pw,
          body: { available: true }
        });
        state.collections[col.key] = { id: upd.data?.id || found.id, slug: upd.data?.slug || found.slug, name: col.name };
        saveCheckpointState(state);
        console.log(`   ✅ Updated collection: ${col.name} (${col.offerIds.length} items)`);
        continue;
      }
    }

    const created = await callFourthwallApi({
      method: 'POST',
      endpoint: '/collections',
      user,
      pw,
      body: {
        name: col.name,
        description: col.description,
        offerIds: col.offerIds
      }
    });
    if (created.status >= 200 && created.status < 300 && created.data?.id) {
      state.collections[col.key] = {
        id: created.data.id,
        slug: created.data.slug,
        name: col.name
      };
      saveCheckpointState(state);
      console.log(`   ✅ Created collection: ${col.name} -> /collections/${created.data.slug} (${col.offerIds.length} items)`);
    } else {
      console.warn(`   ⚠️  Collection ${col.name} returned HTTP ${created.status}: ${created.rawBody}`);
    }
  }
}

/**
 * Creates the 4 Engine Room Subsidy Bundle Promotions (`FREEDOMERA`,
 * `APEXCOLDWAR`, `STATICSILENCE`, `ELEVENTHCHILD`) via `POST /open-api/v1.0/promotions`
 * so adding any Multi-Album Collector Bundle on `store.raggiesoft.com` delivers
 * genuine bundle discount pricing at Fourthwall checkout without duplicating GBs!
 */
async function syncBundlePromotions({ albumProductIdBySlug, state, user, pw }) {
  console.log('\n🎟️  Synchronizing Engine Room Subsidy Bundle Promotions...');
  const listRes = await callFourthwallApi({
    method: 'GET',
    endpoint: '/promotions?page=0&size=100',
    user,
    pw
  });
  const existingPromos = Array.isArray(listRes.data?.results) ? listRes.data.results : [];
  const byCode = new Map(existingPromos.map((p) => [String(p.code || '').toUpperCase(), p]));

  for (const b of ERA_BUNDLE_SPECS) {
    const productIds = (b.requiredAlbumSlugs || [])
      .map((s) => albumProductIdBySlug.get(s))
      .filter(Boolean);
    if (productIds.length !== b.requiredAlbumSlugs.length) {
      continue; // Skip incomplete Firelight trilogy bundle
    }

    const code = String(b.promoCode || '').toUpperCase();
    if (byCode.has(code)) {
      state.promotions[code] = { id: byCode.get(code).id, code };
      saveCheckpointState(state);
      console.log(`   ⏭️  [Promo Exists] ${code} ($${b.flacDiscountUsd} off ${b.title})`);
      continue;
    }

    const res = await callFourthwallApi({
      method: 'POST',
      endpoint: '/promotions',
      user,
      pw,
      body: {
        type: 'SHOP_SINGLE',
        code,
        discount: {
          type: 'FLAT_RATE',
          money: {
            value: b.flacDiscountUsd,
            currency: 'USD'
          },
          freeShipping: false
        },
        requirements: {
          minimumOrderValue: {
            value: b.flacCompareAt,
            currency: 'USD'
          }
        },
        appliesToProducts: {
          productIds,
          oncePerOrder: true
        },
        limits: {
          oneUsePerCustomer: false
        }
      }
    });

    if (res.status >= 200 && res.status < 300 && res.data?.id) {
      state.promotions[code] = { id: res.data.id, code };
      saveCheckpointState(state);
      console.log(`   ✅ Created bundle promo ${code} (-$${b.flacDiscountUsd}.00 on ${productIds.length} albums)`);
    } else {
      console.warn(`   ⚠️  Promo ${code} returned HTTP ${res.status}: ${res.rawBody}`);
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dry-run');
  const isPilot = args.includes('--pilot');
  const refreshDigital = args.includes('--refresh-digital');
  const tierIdx = args.indexOf('--tier');
  const tier = tierIdx >= 0 && args[tierIdx + 1] ? args[tierIdx + 1].toLowerCase() : 'free';
  const albumIdx = args.indexOf('--album');
  const onlyAlbumSlug = albumIdx >= 0 && args[albumIdx + 1] ? args[albumIdx + 1].trim() : '';

  const allCompleteAlbums = discoverCompleteAlbumsWithVaultArchives();
  const completeAlbums = onlyAlbumSlug
    ? allCompleteAlbums.filter((a) => a.albumSlug === onlyAlbumSlug)
    : allCompleteAlbums;
  if (onlyAlbumSlug && completeAlbums.length === 0) {
    throw new Error(`--album "${onlyAlbumSlug}" was not found among verified audio-complete albums.`);
  }

  const podManifest = onlyAlbumSlug ? [] : buildPodManifest(tier);
  const editionsToPublish = tier === 'pro' ? ['flac', 'alac', 'standard', 'wav'] : ['flac'];

  const totalAlbumProducts = completeAlbums.reduce(
    (sum, a) => sum + editionsToPublish.filter((ed) => Boolean(a.archives[ed])).length,
    0
  );
  const totalDigitalOffers = completeAlbums.reduce(
    (sum, a) =>
      sum +
      editionsToPublish.reduce(
        (s2, ed) => s2 + (a.archives[ed]?.offers?.length || (a.archives[ed] ? 1 : 0)),
        0
      ),
    0
  );
  const totalStorageBytes = completeAlbums.reduce(
    (sum, a) =>
      sum +
      editionsToPublish.reduce(
        (s2, ed) =>
          s2 +
          (a.archives[ed]?.offers
            ? a.archives[ed].offers.reduce((s3, o) => s3 + (o.sizeBytes || 0), 0)
            : a.archives[ed]?.sizeBytes || 0),
        0
      ),
    0
  );

  console.log('========================================================================');
  console.log(
    `🛍️  RaggieSoft Fourthwall Open API Publisher (Tier: ${tier.toUpperCase()}${refreshDigital ? ' • REFRESH-DIGITAL' : ''}${onlyAlbumSlug ? ` • ALBUM: ${onlyAlbumSlug}` : ''})`
  );
  console.log('========================================================================');
  console.log(` • Audio-Complete Albums Verified : ${completeAlbums.length} (incomplete albums excluded)`);
  console.log(` • Harper Album SKUs Planned      : ${totalAlbumProducts} (${editionsToPublish.join(', ').toUpperCase()} across ${totalDigitalOffers} <1 GiB Offers)`);
  console.log(` • Physical POD Products Planned  : ${podManifest.length} across ${new Set(podManifest.map((p) => p.boutique)).size} Boutiques`);
  console.log(` • Total Fourthwall Offers        : ${totalDigitalOffers + podManifest.length}`);
  console.log(` • Total Digital Archive Storage  : ${(totalStorageBytes / 1e9).toFixed(2)} GB (${totalStorageBytes.toLocaleString()} bytes)`);

  if (isDryRun) {
    console.log('\n✅ Dry-run manifest verified cleanly. Pass `--pilot` or omit `--dry-run` to execute.');
    return;
  }

  const env = loadEnv(deployEnvPath);
  const user = env.FOURTHWALL_OPEN_API_USER || '';
  const pw = env.FOURTHWALL_OPEN_API_PASSWORD || '';
  if (!user || !pw) {
    throw new Error('Missing FOURTHWALL_OPEN_API_USER or FOURTHWALL_OPEN_API_PASSWORD in .env');
  }

  // Fetch all current live/hidden non-archived products on Fourthwall across all pages to avoid duplicates
  const existingList = await fetchAllNonArchivedProducts({ user, pw });

  // Retire (`DELETE`, falling back to `HIDDEN`) any pre-existing Fourthwall digital album SKUs
  // whose album is marked incomplete (`isComplete: false` / `status: "in-progress"`) so incomplete
  // albums are NEVER offered for sale on Fourthwall or `store.raggiesoft.com`!
  if (!onlyAlbumSlug) {
    const allowedDigitalNames = new Set();
    for (const entry of completeAlbums) {
      for (const spec of Object.values(entry.archives)) {
        const offers = Array.isArray(spec.offers) && spec.offers.length > 0
          ? spec.offers
          : [{ productNameSuffix: '' }];
        for (const o of offers) {
          allowedDigitalNames.add(`${entry.album.title} — ${spec.titleSuffix}${o.productNameSuffix}`);
        }
      }
    }
    for (let idx = existingList.length - 1; idx >= 0; idx -= 1) {
      const p = existingList[idx];
      const pName = String(p?.name || '');
      const isHarperDigitalSku =
        String(p?.type || '').toUpperCase() === 'DIGITAL' ||
        (Array.isArray(p?.digitalFiles) && p.digitalFiles.length > 0) ||
        /(?:—|•)\s*(?:Lossless FLAC Master Vault|Apple Lossless Master Vault|Standard Digital Archive|Studio Master Archive)/i.test(pName);
      if (isHarperDigitalSku && !allowedDigitalNames.has(pName)) {
        console.log(`   🧹 Retiring incomplete/unlisted digital album SKU from Fourthwall: ${pName} (${p.id})...`);
        const delRes = await callFourthwallApi({
          method: 'DELETE',
          endpoint: `/products/${p.id}`,
          user,
          pw,
          bucket: 'general'
        });
        if (delRes.status < 200 || delRes.status >= 300) {
          await callFourthwallApi({
            method: 'PUT',
            endpoint: `/products/${p.id}/state`,
            user,
            pw,
            bucket: 'general',
            body: { state: 'HIDDEN' }
          });
        }
        existingList.splice(idx, 1);
      }
    }
  }

  const existingByName = new Map(
    existingList.map((p) => [String(p.name || ''), p])
  );

  const state = loadCheckpointState();

  if (isPilot) {
    console.log('\n🚀 Running 2-Item Pilot Test (1 Comfort Colors Crew Tee + 1 Harper Lossless FLAC Album)...');
    const pilotPod = podManifest[0]; // The Stardust Engine — Heavyweight Crew Tee
    const pilotAlbum =
      completeAlbums.find((a) => a.albumSlug === '1987-electric-color') ||
      completeAlbums[0];

    await publishOnePodItem({ item: pilotPod, existingByName, state, user, pw });
    await publishOneDigitalAlbum({
      entry: pilotAlbum,
      editionKey: 'flac',
      existingList,
      existingByName,
      state,
      user,
      pw,
      refreshDigital
    });
    console.log('\n🎉 Pilot Test Succeeded! Check Storefront API & quota status.');
    return;
  }

  const boutiqueOfferIds = new Map();
  const categoryOfferIds = new Map();
  const albumProductIdBySlug = new Map();

  const recordCollectionMembership = (boutiqueSlug, categorySlug, offerId) => {
    if (!offerId) return;
    const bList = boutiqueOfferIds.get(boutiqueSlug) || [];
    if (!bList.includes(offerId)) bList.push(offerId);
    boutiqueOfferIds.set(boutiqueSlug, bList);

    const cList = categoryOfferIds.get(categorySlug) || [];
    if (!cList.includes(offerId)) cList.push(offerId);
    categoryOfferIds.set(categorySlug, cList);
  };

  if (!onlyAlbumSlug) {
    console.log(`\n👕 Phase 1/4: Publishing ${podManifest.length} Physical POD Products...`);
    for (let i = 0; i < podManifest.length; i += 1) {
      const item = podManifest[i];
      console.log(`\n[POD ${i + 1}/${podManifest.length}] ${item.requestBody.name}`);
      const prodId = await publishOnePodItem({ item, existingByName, state, user, pw });
      recordCollectionMembership(item.boutique, item.collectionTypeSlug, prodId);
    }
  }

  console.log(
    `\n💿 Phase 2/${onlyAlbumSlug ? '2' : '4'}: ${refreshDigital ? 'Refreshing' : 'Publishing'} ${totalAlbumProducts} Harper Collector Album Vaults...`
  );
  let albumCounter = 0;
  for (const entry of completeAlbums) {
    for (const ed of editionsToPublish) {
      albumCounter += 1;
      console.log(
        `\n[Album ${albumCounter}/${totalAlbumProducts}] ${entry.album.artist} — ${entry.album.title} (${ed.toUpperCase()})`
      );
      const prodIds = await publishOneDigitalAlbum({
        entry,
        editionKey: ed,
        existingList,
        existingByName,
        state,
        user,
        pw,
        refreshDigital
      });
      const idList = Array.isArray(prodIds) ? prodIds : prodIds ? [prodIds] : [];
      if (ed === 'flac' && idList.length === 1) {
        albumProductIdBySlug.set(entry.albumSlug, idList[0]);
      }
      for (const pid of idList) {
        recordCollectionMembership(entry.artistSlug, 'lossless-albums', pid);
      }
    }
  }

  if (onlyAlbumSlug) {
    console.log(`\n🎉 Scoped album publish/refresh completed cleanly for ${onlyAlbumSlug}!`);
    return;
  }

  console.log('\n🗂️  Phase 3/4: Publishing Fourthwall Collections...');
  await syncFourthwallCollections({ boutiqueOfferIds, categoryOfferIds, state, user, pw });

  console.log('\n🎟️  Phase 4/4: Publishing Engine Room Subsidy Bundle Promotions...');
  await syncBundlePromotions({ albumProductIdBySlug, state, user, pw });

  console.log('\n🎉 All Fourthwall Products, Collections, and Bundle Promotions Published Cleanly!');
}

main().catch((err) => {
  console.error('\n❌ Publisher halted with error:', err?.message || err);
  process.exit(1);
});
