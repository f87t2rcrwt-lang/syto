/**
 * Выбор и загрузка лучших кандидатов из результатов image-search + пережатие ВСЕХ фото проекта.
 *  - выбор кандидата: ширина >= 600, адекватные пропорции;
 *  - кроп 900×675 (4:3, cover), mozjpeg q74 progressive -> public/dishes/<id>.jpg
 *  - миниатюра 200×200 q70 -> public/dishes/thumbs/<id>.jpg
 * Запуск: bun scripts/apply-dish-photos.ts
 */
import sharp from 'sharp';
import { mkdirSync, existsSync, writeFileSync, readFileSync, readdirSync } from 'fs';
import path from 'path';

const DISH_DIR = '/home/z/my-project/public/dishes';
const THUMB_DIR = path.join(DISH_DIR, 'thumbs');
const SEARCH_DIR = '/tmp/imgsearch';
const FAILED: string[] = [];

// Кандидаты на замену: id -> файл поиска
const REPLACE_IDS = [
  'oat-pancake', 'borscht', 'oat-banana', 'braised-cabbage', 'buck-milk', 'buck-chicken',
  'mush-buck', 'pollock-marinade', 'shchi', 'rice-milk', 'rassolnik', 'yogurt-berries',
  'veg-sticks', 'pasta-turkey', 'plov-chicken', 'semolina', 'corn-pumpkin', 'bliny',
  'syrniki', 'befstroganov', 'cod-potato', 'baked-apple', 'pea-soup',
];

interface SearchResult {
  original_url: string;
  source: string;
  original_width: string;
  original_height: string;
}

/** Стоковые сайты с водяными знаками — их фото бракуем сразу. */
const WATERMARK_SOURCES = /alamy|shutterstock|dreamstime|istock|getty|123rf|depositphotos|bigstock|agefotostock/i;

async function download(url: string, dest: string): Promise<void> {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 15000) throw new Error('too small');
  writeFileSync(dest, buf);
}

function parsePx(v: string | undefined): number {
  const n = parseInt((v ?? '').replace(/\D/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
}

async function pickCandidate(id: string): Promise<string | null> {
  const file = path.join(SEARCH_DIR, `${id}.json`);
  if (!existsSync(file)) return null;
  const raw = readFileSync(file, 'utf8');
  // CLI печатает преамбулу (🚀/🔎/✅) перед JSON — ищем настоящий объект
  const m = raw.match(/\{\s*"success"\s*:/);
  if (!m || m.index === undefined) return null;
  let json: { success?: boolean; results?: SearchResult[] };
  try {
    json = JSON.parse(raw.slice(m.index));
  } catch {
    return null;
  }
  if (json.success === false) return null;
  const results: SearchResult[] = (json.results ?? []).filter((r) => !WATERMARK_SOURCES.test(r.source ?? ''));
  // Приоритет: достаточная ширина, не слишком вытянутые, jpg/jpeg
  const ok = results
    .filter((r) => parsePx(r.original_width) >= 600)
    .filter((r) => {
      const w = parsePx(r.original_width), h = parsePx(r.original_height);
      if (!h) return true;
      const ratio = w / h;
      return ratio > 0.45 && ratio < 2.4;
    });
  const ordered = [...ok, ...results];
  for (const r of ordered) {
    const ext = r.original_url.split('.').pop()?.toLowerCase() ?? '';
    const tmp = path.join(SEARCH_DIR, `dl-${id}.${ext}`);
    try {
      await download(r.original_url, tmp);
      return tmp;
    } catch { /* следующий кандидат */ }
  }
  return null;
}

async function processOne(src: string, id: string): Promise<{ medKB: number; thumbKB: number }> {
  mkdirSync(THUMB_DIR, { recursive: true });
  const medBuf = await sharp(src)
    .rotate() // по EXIF
    .resize(900, 675, { fit: 'cover', position: 'attention' }) // фокус на «вкусной» части
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 74, progressive: true, mozjpeg: true })
    .toBuffer();
  const thumbBuf = await sharp(src)
    .rotate()
    .resize(200, 200, { fit: 'cover', position: 'attention' })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 70, progressive: true, mozjpeg: true })
    .toBuffer();
  writeFileSync(path.join(DISH_DIR, `${id}.jpg`), medBuf);
  writeFileSync(path.join(THUMB_DIR, `${id}.jpg`), thumbBuf);
  return { medKB: Math.round(medBuf.length / 1024), thumbKB: Math.round(thumbBuf.length / 1024) };
}

async function main() {
  const report: string[] = [];

  // Аргументы командной строки: обрабатываем только перечисленные id
  const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const replaceIds = only.length > 0 ? only : REPLACE_IDS;

  // 1. Замены из поиска
  for (const id of replaceIds) {
    const cand = await pickCandidate(id);
    if (!cand) { FAILED.push(id); report.push(`REPLACE ${id}: NO CANDIDATE`); continue; }
    try {
      const { medKB, thumbKB } = await processOne(cand, id);
      report.push(`REPLACE ${id}: ${path.basename(cand)} -> med ${medKB}KB, thumb ${thumbKB}KB`);
    } catch (e) {
      FAILED.push(id);
      report.push(`REPLACE ${id}: FAILED ${e}`);
    }
  }

  // 2. Пережатие всех остальных фото (у которых нет thumbs или файл большой)
  const all = readdirSync(DISH_DIR).filter((f) => f.endsWith('.jpg'));
  for (const f of all) {
    const id = f.replace('.jpg', '');
    const thumbPath = path.join(THUMB_DIR, f);
    const medPath = path.join(DISH_DIR, f);
    const medSize = existsSync(medPath) ? (await sharp(medPath).metadata()).size ?? 0 : 0;
    // Уже пережатые замены пропускаем (медийка <= 220 КБ и есть thumb)
    if (existsSync(thumbPath) && medSize <= 220 * 1024 && !REPLACE_IDS.includes(id)) continue;
    try {
      const { medKB, thumbKB } = await processOne(medPath, id);
      report.push(`OPTIMIZE ${id}: med ${medKB}KB, thumb ${thumbKB}KB`);
    } catch (e) {
      report.push(`OPTIMIZE ${id}: FAILED ${e}`);
    }
  }

  console.log(report.join('\n'));
  if (FAILED.length) console.log('FAILED IDS:', FAILED.join(', '));

  // Итоговый вес
  const { execSync } = await import('child_process');
  console.log(execSync('du -sh /home/z/my-project/public/dishes').toString());
}

main();
