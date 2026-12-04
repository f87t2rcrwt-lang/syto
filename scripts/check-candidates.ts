/**
 * Лист кандидатов для конкретных id: все результаты поиска в сетке с номерами.
 * Запуск: bun scripts/check-candidates.ts semolina buck-milk braised-cabbage
 */
import sharp from 'sharp';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import path from 'path';

const SEARCH_DIR = '/tmp/imgsearch';
const OUT = '/tmp/dish-sheet';
mkdirSync(OUT, { recursive: true });

const ids = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const THUMB = 190;
const COLS = 5;
const LABEL_H = 24;

interface R { original_url: string; source: string; original_width: string; original_height: string }
const WATERMARK = /alamy|shutterstock|dreamstime|istock|getty|123rf|depositphotos|bigstock|agefotostock/i;

async function dl(url: string, dest: string): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 10000) return false;
    writeFileSync(dest, buf);
    return true;
  } catch { return false; }
}

async function main() {
  const cells: { buf: Buffer; label: string }[] = [];
  for (const id of ids) {
    const file = path.join(SEARCH_DIR, `${id}.json`);
    if (!existsSync(file)) continue;
    const raw = readFileSync(file, 'utf8');
    const m = raw.match(/\{\s*"success"\s*:/);
    if (!m) continue;
    let json: { results?: R[] };
    try { json = JSON.parse(raw.slice(m.index)); } catch { continue; }
    const results = json.results ?? [];
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      const ext = r.original_url.split('.').pop()?.split('?')[0] ?? 'jpg';
      const dest = path.join(SEARCH_DIR, `cand-${id}-${i}.${ext}`);
      const ok = await dl(r.original_url, dest);
      const tag = WATERMARK.test(r.source ?? '') ? ' [WM]' : '';
      if (ok) {
        try {
          const buf = await sharp(dest).resize(THUMB, THUMB, { fit: 'cover' }).toBuffer();
          cells.push({ buf, label: `${id}#${i}${tag} ${r.original_width}` });
        } catch { /* skip */ }
      }
    }
  }
  const rows = Math.ceil(cells.length / COLS);
  const W = COLS * THUMB, H = rows * (THUMB + LABEL_H);
  const all: sharp.OverlayOptions[] = [];
  for (let i = 0; i < cells.length; i++) {
    const col = i % COLS, row = Math.floor(i / COLS);
    const left = col * THUMB, top = row * (THUMB + LABEL_H);
    all.push({ input: cells[i].buf, top, left });
    all.push({
      input: Buffer.from(`<svg width="${THUMB}" height="${LABEL_H}"><text x="4" y="16" font-size="12" font-family="sans-serif" fill="#000">${cells[i].label}</text></svg>`),
      top: top + THUMB, left,
    });
  }
  await sharp({ create: { width: W, height: H, channels: 3, background: '#fff' } })
    .composite(all).jpeg({ quality: 84 }).toFile(`${OUT}/candidates.jpg`);
  console.log('DONE', cells.length);
}
main();
