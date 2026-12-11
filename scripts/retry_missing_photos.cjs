#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Retry-скрипт: добирает недостающие индивидуальные фото для каталога СЫТО.
 * Запускается cron'ом через ~60 мин после первичной загрузки, когда
 * image-search quota уже остыла. Скрипт:
 *   1. Находит части каталога без фото в public/dishes/individual/
 *   2. Для каждой вызывает z-ai image-search и скачивает результат
 *   3. Генерирует миниатюру 200×200
 *   4. Перестраивает PART_PHOTOS map в src/syto/data/dishPhotos.ts
 *
 * Без аргументов работает в фоне с retry-on-429. Логирует в stdout.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const https = require('https');
const http = require('http');
const path = require('path');

const ROOT = '/home/z/my-project';
const OUT_DIR = path.join(ROOT, 'public/dishes/individual');
const THUMB_DIR = path.join(OUT_DIR, 'thumbs');
const PHOTOS_FILE = path.join(ROOT, 'src/syto/data/dishPhotos.ts');
const CATS_FILE = path.join(ROOT, 'src/syto/data/dishCatalog.ts');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(THUMB_DIR, { recursive: true });

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function download(url, dest, redirects=0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error('too many redirects'));
    const file = fs.createWriteStream(dest);
    const proto = url.startsWith('https') ? https : http;
    proto.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        file.close(); try { fs.unlinkSync(dest); } catch {}
        download(res.headers.location, dest, redirects + 1).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) {
        file.close(); try { fs.unlinkSync(dest); } catch {}
        reject(new Error('HTTP ' + res.statusCode));
        return;
      }
      res.pipe(file);
      file.on('finish', () => file.close(() => resolve()));
      file.on('error', (e) => { try { fs.unlinkSync(dest); } catch {}; reject(e); });
    }).on('error', (e) => { file.close(); try { fs.unlinkSync(dest); } catch {}; reject(e); });
  });
}

function parseZaiJson(stdout) {
  const idx = stdout.indexOf('{');
  if (idx < 0) throw new Error('no JSON in output');
  let depth = 0, end = -1;
  for (let i = idx; i < stdout.length; i++) {
    if (stdout[i] === '{') depth++;
    else if (stdout[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end < 0) throw new Error('unterminated JSON');
  return JSON.parse(stdout.slice(idx, end + 1));
}

async function runSearchOnce(query) {
  return new Promise((resolve, reject) => {
    const p = spawn('z-ai', ['image-search', '-q', query, '-c', '1', '--gl', 'us', '--no-rank'], { timeout: 90000 });
    let stdout = '', stderr = '';
    p.stdout.on('data', (d) => { stdout += d.toString(); });
    p.stderr.on('data', (d) => { stderr += d.toString(); });
    p.on('error', reject);
    p.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error('exit ' + code + ' ' + stderr.slice(0, 200)));
      }
      try {
        const r = parseZaiJson(stdout);
        if (!r.success || !r.results || !r.results.length) return reject(new Error('no results'));
        resolve(r.results[0].original_url);
      } catch (e) {
        reject(new Error('parse: ' + e.message));
      }
    });
  });
}

// Extract all unique parts from dishCatalog.ts
function extractParts() {
  const src = fs.readFileSync(CATS_FILE, 'utf8');
  const idRegex = /id:\s*'([^']+)'/g;
  const parts = [];
  let m;
  while ((m = idRegex.exec(src)) !== null) {
    const id = m[1];
    const after = src.slice(m.index);
    const nextId = src.slice(m.index + m[0].length).match(/id:\s*'([^']+)'/);
    const endPos = nextId ? nextId.index : after.length;
    const slice = after.slice(0, endPos);
    const nm = slice.match(/name:\s*'([^']+)'/);
    const wt = slice.match(/with:\s*'([^']+)'/);
    const name = nm ? nm[1] : (wt ? wt[1] : null);
    if (!name) continue;
    if (!parts.find(p => p.id === id)) parts.push({ id, name });
  }
  return parts;
}

// Rebuild the PART_PHOTOS map in dishPhotos.ts
function rebuildPartPhotosMap(haveIds) {
  const src = fs.readFileSync(PHOTOS_FILE, 'utf8');
  const startMarker = 'export const PART_PHOTOS: Record<string, { med: string; thumb: string }> = {';
  const endMarker = '\n};\n\n/**\n * ЗАПАСНЫЕ МАППИНГИ';
  const startIdx = src.indexOf(startMarker);
  if (startIdx < 0) throw new Error('PART_PHOTOS marker not found');
  const endIdx = src.indexOf(endMarker, startIdx);
  if (endIdx < 0) throw new Error('PART_PHOTOS end marker not found');
  const before = src.slice(0, startIdx + startMarker.length);
  const after = src.slice(endIdx); // keep "\n};\n\n/**...ЗАПАСНЫЕ МАППИНГИ..." (closing brace of the map)
  // Build new entries
  const entries = [];
  for (const id of haveIds.sort()) {
    entries.push(`  ${JSON.stringify(id)}: { med: '/dishes/individual/${id}.jpg', thumb: '/dishes/individual/thumbs/${id}.jpg' },`);
  }
  const newBlock = before + '\n' + entries.join('\n') + after;
  fs.writeFileSync(PHOTOS_FILE, newBlock);
}

async function fetchOne(id, name) {
  const dest = path.join(OUT_DIR, id + '.jpg');
  if (fs.existsSync(dest) && fs.statSync(dest).size > 5000) return 'skip';
  for (const q of [`${name}, Russian home-cooked dish, served on a plate, top-down photo, natural light, food photography`, name + ' Russian food', name]) {
    try {
      const url = await runSearchOnce(q);
      await download(url, dest);
      const sz = fs.statSync(dest).size;
      if (sz < 3000) throw new Error('file too small: ' + sz);
      console.log('OK', id, sz, 'bytes');
      return 'ok';
    } catch (e) {
      if (e.message.includes('429') || e.message.includes('Too many')) {
        console.log('  429 on', id, '— pause 90s');
        await sleep(90000);
        try {
          const url = await runSearchOnce(q);
          await download(url, dest);
          const sz = fs.statSync(dest).size;
          if (sz < 3000) throw new Error('file too small: ' + sz);
          console.log('OK(after429)', id, sz, 'bytes');
          return 'ok';
        } catch (e2) {
          console.error('FAIL', id, e2.message);
          return 'fail';
        }
      }
      continue;
    }
  }
  console.error('FAIL', id, 'all queries failed');
  return 'fail';
}

async function genThumb(file) {
  try {
    const sharp = require('sharp');
    const src = path.join(OUT_DIR, file);
    const dst = path.join(THUMB_DIR, file);
    if (fs.existsSync(dst) && fs.statSync(dst).size > 3000) return;
    await sharp(src).resize(200, 200, { fit: 'cover', position: 'centre' }).jpeg({ quality: 80, progressive: true, mozjpeg: true }).toFile(dst);
  } catch (e) { console.error('thumb FAIL', file, e.message); }
}

async function main() {
  const parts = extractParts();
  console.log('Total parts:', parts.length);

  // Find missing
  const missing = parts.filter(p => {
    const dest = path.join(OUT_DIR, p.id + '.jpg');
    return !(fs.existsSync(dest) && fs.statSync(dest).size > 5000);
  });
  console.log('Missing photos:', missing.length);

  if (missing.length === 0) {
    console.log('Nothing to fetch. Done.');
    return;
  }

  // Fetch each missing sequentially (avoid 429)
  let ok = 0, fail = 0;
  for (const p of missing) {
    const r = await fetchOne(p.id, p.name);
    if (r === 'ok') ok++;
    else if (r === 'fail') fail++;
    await sleep(2500);
  }
  console.log(`Fetched: ${ok} ok, ${fail} fail`);

  // Generate thumbs for any new photos
  const allJpgs = fs.readdirSync(OUT_DIR).filter(f => f.endsWith('.jpg'));
  for (const f of allJpgs) await genThumb(f);
  console.log('Thumbs done');

  // Rebuild PART_PHOTOS map
  const haveIds = fs.readdirSync(OUT_DIR).filter(f => f.endsWith('.jpg')).map(f => f.replace(/\.jpg$/, ''));
  rebuildPartPhotosMap(haveIds);
  console.log('Rebuilt PART_PHOTOS map with', haveIds.length, 'entries');
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });
