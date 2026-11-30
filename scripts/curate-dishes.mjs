// Курирование фото блюд: list — собрать кандидатов (titles) из Commons;
// fetch — скачать выбранные в picks.json titles.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';

const API = 'https://commons.wikimedia.org/w/api.php';
const OUT = new URL('../public/dishes/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const UA = { 'User-Agent': 'SytoFamilyNutritionDemo/1.0 (local prototype; food photo research)', Accept: 'application/json' };
const MODE = process.argv[2] ?? 'list';

const CATS = JSON.parse(readFileSync(new URL('./dish-cats.json', import.meta.url), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

async function api(params) {
  const url = API + '?' + new URLSearchParams({ format: 'json', ...params });
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(25000) });
      const j = JSON.parse(await res.text());
      if (!j.error) { await sleep(1100); return j; }
    } catch { /* retry */ }
    await sleep(1500 * (i + 1));
  }
  return null;
}

const OV = 'https://api.openverse.org/v1/images/';
async function ovApi(params, path = '') {
  const url = OV + path + (path ? '' : '?' + new URLSearchParams(params));
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(25000) });
      if (res.ok) { await sleep(1200); return await res.json(); }
    } catch { /* retry */ }
    await sleep(2000 * (i + 1));
  }
  return null;
}
const ovLicense = (r) => ({
  cc0: 'CC0 1.0', pdm: 'Public Domain',
  by: 'CC BY ' + (r.license_version || ''), 'by-sa': 'CC BY-SA ' + (r.license_version || ''),
}[r.license] || 'see Openverse');

function thumbify(url, width = 1280) {
  const m = url.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[^/]+)\/(.+)$/);
  if (!m) return url;
  const name = m[2].split('/').pop();
  return `${m[1]}/thumb/${m[2]}/${width}px-${name}`;
}

async function pickFromSearch(term) {
  const j = await api({
    action: 'query', generator: 'search', gsrsearch: 'filetype:bitmap ' + term,
    gsrnamespace: '6', gsrlimit: '8',
    prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '1280',
  });
  for (const p of Object.values(j?.query?.pages ?? {})) {
    const ii = p.imageinfo?.[0];
    if (!ii || !/image\/(jpeg|png)/.test(ii.thumbmime ?? ii.mime)) continue;
    if ((ii.thumbwidth ?? ii.width) < 480) continue;
    return {
      url: ii.thumburl ?? ii.url,
      author: strip(ii.extmetadata?.Artist?.value) || 'Unknown',
      license: strip(ii.extmetadata?.LicenseShortName?.value) || 'see Commons',
      source: p.title,
    };
  }
  return null;
}

async function pickFromWiki(lang, title) {
  try {
    const res = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, { headers: UA, signal: AbortSignal.timeout(20000) });
    const j = await res.json();
    const src = j.originalimage?.source ?? j.thumbnail?.source;
    if (!src) return null;
    await sleep(600);
    return { url: thumbify(src), orig: src, author: 'Wikipedia lead image', license: 'see file page', source: `${lang}:${title}` };
  } catch { return null; }
}

if (MODE === 'list') {
  const out = {};
  for (const [id, cats] of Object.entries(CATS)) {
    const titles = [];
    for (const cat of cats) {
      const j = await api({ action: 'query', list: 'categorymembers', cmtitle: 'Category:' + cat, cmtype: 'file', cmlimit: '10' });
      for (const m of j?.query?.categorymembers ?? [])
        if (/\.(jpe?g|png)$/i.test(m.title) && !titles.includes(m.title)) titles.push(m.title);
      if (titles.length >= 10) break;
    }
    out[id] = titles.slice(0, 12);
    console.log('LIST', id, out[id].length);
  }
  writeFileSync(OUT + 'candidates.json', JSON.stringify(out, null, 2));
  console.log('DONE list');
} else if (MODE === 'probe') {
  const probe = JSON.parse(readFileSync(new URL('../probe.json', import.meta.url), 'utf8'));
  const TMP = new URL('../.qwen/tmp/probe/', import.meta.url).pathname;
  mkdirSync(TMP, { recursive: true });
  const tiles = [];
  for (const [id, terms] of Object.entries(probe)) {
    let n = 0;
    for (const term of Array.isArray(terms) ? terms : [terms]) {
      if (n >= 6) break;
      if (term.startsWith('ov:')) {
        const j = await ovApi({ q: term.slice(3), page_size: '6', license: 'cc0,pdm,by,by-sa' });
        for (const r of j?.results ?? []) {
          if (tiles.some((t) => t.id === id && t.title === 'ov:' + r.id)) continue;
          try {
            const res = await fetch(r.thumbnail ?? r.url, { headers: UA, signal: AbortSignal.timeout(20000) });
            if (!res.ok) continue;
            writeFileSync(TMP + `${id}__${n}.jpg`, Buffer.from(await res.arrayBuffer()));
            tiles.push({ id, n, title: 'ov:' + r.id });
            n++;
          } catch { /* skip candidate */ }
          if (n >= 6) break;
        }
        continue;
      }
      if (term.startsWith('File:')) {
        const j = await api({ action: 'query', titles: term, prop: 'imageinfo', iiprop: 'url|mime|size', iiurlwidth: '300' });
        const p = Object.values(j?.query?.pages ?? {})[0];
        const ii = p?.imageinfo?.[0];
        if (ii && /image\/(jpeg|png)/.test(ii.thumbmime ?? ii.mime)) {
          try {
            const res = await fetch(ii.thumburl ?? ii.url, { headers: UA, signal: AbortSignal.timeout(20000) });
            if (res.ok) {
              writeFileSync(TMP + `${id}__${n}.jpg`, Buffer.from(await res.arrayBuffer()));
              tiles.push({ id, n, title: p.title });
              n++;
            }
          } catch { /* skip candidate */ }
        }
        continue;
      }
      if (term.startsWith('wiki:')) {
        const [, lang, title] = term.split(':');
        try {
          const res = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, { headers: UA, signal: AbortSignal.timeout(20000) });
          const j = await res.json();
          const src = j.thumbnail?.source ?? j.originalimage?.source;
          if (src) {
            const dl = await fetch(src, { headers: UA, signal: AbortSignal.timeout(20000) });
            if (dl.ok) {
              writeFileSync(TMP + `${id}__${n}.jpg`, Buffer.from(await dl.arrayBuffer()));
              tiles.push({ id, n, title: `wiki:${lang}:${title}` });
              n++;
            }
          }
        } catch { /* skip candidate */ }
        await sleep(600);
        continue;
      }
      const j = term.startsWith('cat:')
        ? await api({
          action: 'query', generator: 'categorymembers', gcmtitle: 'Category:' + term.slice(4),
          gcmtype: 'file', gcmlimit: '10',
          prop: 'imageinfo', iiprop: 'url|mime|size', iiurlwidth: '300',
        })
        : await api({
          action: 'query', generator: 'search', gsrsearch: 'filetype:bitmap ' + term,
          gsrnamespace: '6', gsrlimit: '6',
          prop: 'imageinfo', iiprop: 'url|mime|size', iiurlwidth: '300',
        });
      for (const p of Object.values(j?.query?.pages ?? {})) {
        const ii = p.imageinfo?.[0];
        if (!ii || !/image\/(jpeg|png)/.test(ii.thumbmime ?? ii.mime)) continue;
        if (tiles.some((t) => t.id === id && t.title === p.title)) continue;
        try {
          const res = await fetch(ii.thumburl ?? ii.url, { headers: UA, signal: AbortSignal.timeout(20000) });
          if (!res.ok) continue;
          writeFileSync(TMP + `${id}__${n}.jpg`, Buffer.from(await res.arrayBuffer()));
          tiles.push({ id, n, title: p.title });
          n++;
        } catch { /* skip candidate */ }
        if (n >= 6) break;
      }
      if (n >= 6) break;
    }
    console.log('PROBE', id, n);
  }
  writeFileSync(TMP + 'index.json', JSON.stringify(tiles, null, 2));
  const html = `<body style="margin:0;background:#fff;font:12px sans-serif">
<div style="display:grid;grid-template-columns:repeat(6,170px);gap:6px;padding:6px">
${tiles.map((t) => `<div><img src="file://${TMP}${t.id}__${t.n}.jpg" style="width:170px;height:170px;object-fit:cover;display:block"><div style="padding:2px 0 6px">${t.id} #${t.n}</div></div>`).join('')}
</div></body>`;
  writeFileSync(new URL('../.qwen/tmp/probe.html', import.meta.url).pathname, html);
  console.log('DONE probe', tiles.length);
} else {
  const picks = JSON.parse(readFileSync(new URL('../picks.json', import.meta.url), 'utf8'));
  const FORCE = process.argv.includes('--force');
  const manifest = existsSync(OUT + 'manifest.json') ? JSON.parse(readFileSync(OUT + 'manifest.json', 'utf8')) : {};
  for (const [id, pick] of Object.entries(picks)) {
    if (!FORCE && manifest[id]?.pick === pick && existsSync(OUT + id + '.jpg')) { console.log('SKIP', id); continue; }
    let meta = null;
    if (pick.startsWith('ov:')) {
      const r = await ovApi(null, pick.slice(3) + '/');
      if (r?.url) meta = {
        url: r.url,
        author: r.creator || 'Unknown',
        license: ovLicense(r),
        source: r.foreign_landing_url || r.title || pick,
      };
    } else if (pick.startsWith('wiki:')) {
      const [, lang, title] = pick.split(':');
      meta = await pickFromWiki(lang, title);
    } else if (pick.startsWith('search:')) {
      meta = await pickFromSearch(pick.slice(7));
    } else {
      for (let attempt = 0; attempt < 2 && !meta; attempt++) {
        const j = await api({ action: 'query', titles: pick, prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '1280' });
        const ii = Object.values(j?.query?.pages ?? {})[0]?.imageinfo?.[0];
        if (ii) meta = {
          url: ii.thumburl ?? ii.url,
          author: strip(ii.extmetadata?.Artist?.value) || 'Unknown',
          license: strip(ii.extmetadata?.LicenseShortName?.value) || 'see Commons',
          source: pick,
        };
        else await sleep(2500);
      }
    }
    if (!meta) { console.log('MISS', id, pick); continue; }
    let res = await fetch(meta.url, { headers: UA, signal: AbortSignal.timeout(30000) });
    if (!res.ok && meta.orig) res = await fetch(meta.orig, { headers: UA, signal: AbortSignal.timeout(40000) });
    if (!res.ok) { console.log('MISS(dl)', id); continue; }
    writeFileSync(OUT + id + '.jpg', Buffer.from(await res.arrayBuffer()));
    manifest[id] = { path: '/dishes/' + id + '.jpg', author: meta.author, license: meta.license, source: meta.source, pick };
    writeFileSync(OUT + 'manifest.json', JSON.stringify(manifest, null, 2));
    console.log('OK', id, meta.source);
    await sleep(700);
  }
  const map = Object.fromEntries(Object.entries(manifest).map(([id, m]) => [id, m.path]));
  const credits = Object.entries(manifest).map(([id, m]) => `- ${id}.jpg — ${m.source} · ${m.author} · ${m.license}`);
  writeFileSync(
    new URL('../src/data/dishPhotos.ts', import.meta.url).pathname,
    '// Реальные фото блюд: Wikimedia Commons и Openverse, лицензии в public/dishes/CREDITS.md\n' +
    'export const DISH_PHOTOS: Record<string, string> = ' + JSON.stringify(map, null, 2) + ';\n',
  );
  writeFileSync(OUT + 'CREDITS.md', '# Фото блюд — Wikimedia Commons и Openverse\n\n' + credits.join('\n') + '\n');
  console.log('DONE fetch', Object.keys(map).length);
}