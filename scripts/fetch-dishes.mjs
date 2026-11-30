// Скачивает реальные фото блюд из Wikimedia Commons (свободные лицензии) в public/dishes/
// и генерирует src/data/dishPhotos.ts + public/dishes/CREDITS.md.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';

const API = 'https://commons.wikimedia.org/w/api.php';
const OUT = new URL('../public/dishes/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const UA = { 'User-Agent': 'SytoFamilyNutritionDemo/1.0 (local prototype; food photo research)', Accept: 'application/json' };
const MANIFEST = OUT + 'manifest.json';
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};

const CATS = {
  'oat-banana': ['Oatmeal porridge', 'Oatmeal', 'Porridge with fruit', 'Porridge'],
  syrniki: ['Syrniki', 'Cottage cheese pancakes', 'Fritters'],
  omelet: ['Omelettes', 'Omelette with vegetables'],
  'buck-milk': ['Buckwheat porridge', 'Buckwheat dishes', 'Porridge'],
  'egg-toast': ['Egg sandwiches', 'Toast', 'Sandwiches'],
  'chicken-soup': ['Chicken noodle soup', 'Chicken soup', 'Noodle soup'],
  'buck-chicken': ['Buckwheat dishes', 'Buckwheat porridge'],
  'lentil-soup': ['Lentil soup', 'Red lentil soup'],
  'pasta-turkey': ['Pasta dishes', 'Pasta with sauce'],
  'cod-potato': ['Cod dishes', 'Baked fish with potatoes', 'Fish dishes'],
  'salmon-broccoli': ['Salmon dishes', 'Steamed salmon', 'Salmon fillet'],
  'turkey-zucchini': ['Turkey dishes', 'Turkey meat dishes', 'Stewed turkey'],
  'beef-stew': ['Beef stew', 'Braised beef', 'Beef dishes'],
  'mush-buck': ['Buckwheat dishes', 'Buckwheat with mushrooms', 'Mushroom dishes'],
  'fit-bowl': ['Buddha bowls', 'Salad bowls', 'Chicken salad'],
  'curry-chickpea': ['Chickpea curry', 'Curries', 'Chana masala'],
  'yogurt-berries': ['Yogurt with fruit', 'Yogurt dishes', 'Berries with cream'],
  'baked-apple': ['Baked apples', 'Stuffed apples'],
  'banana-smoothie': ['Banana smoothies', 'Smoothies', 'Milkshakes'],
  'cheese-cucumber': ['Cheese sandwiches', 'Cucumber sandwiches', 'Sandwiches'],
  'cottage-zapekanka': ['Zapekanka', 'Cottage cheese casseroles', 'Cottage cheese dishes'],
  'rice-milk': ['Rice pudding', 'Rice porridge'],
  semolina: ['Semolina porridge', 'Semolina dishes', 'Porridge'],
  'oven-omelet': ['Baked omelettes', 'Omelettes', 'Frittata'],
  bliny: ['Blini', 'Russian pancakes', 'Crepes'],
  'kefir-oladyi': ['Oladi', 'Fritters', 'Pancakes'],
  'lazy-vareniki': ['Varenyky', 'Cottage cheese dumplings', 'Dumplings'],
  grenki: ['French toast', 'Toast'],
  'oat-pancake': ['Oat pancakes', 'Pancakes', 'Crepes'],
  'corn-pumpkin': ['Polenta', 'Pumpkin dishes', 'Cornmeal porridge'],
  borscht: ['Borscht', 'Borsch'],
  shchi: ['Shchi', 'Cabbage soup'],
  rassolnik: ['Rassolnik', 'Pickle soup'],
  'pea-soup': ['Pea soup', 'Split pea soup'],
  'mushroom-barley-soup': ['Mushroom soup', 'Barley soup'],
  'pumpkin-cream': ['Pumpkin soup', 'Cream of pumpkin soup'],
  ukha: ['Ukha', 'Fish soup', 'Salmon soup'],
  'plov-chicken': ['Pilaf', 'Plov', 'Chicken pilaf'],
  'lazy-golubtsy': ['Golubtsy', 'Cabbage rolls', 'Stuffed cabbage'],
  'grechka-kupecheski': ['Buckwheat dishes', 'Buckwheat with meat'],
  azu: ['Azu', 'Turkey dishes', 'Beef stew'],
  befstroganov: ['Beef Stroganoff', 'Beef stroganoff with mashed potatoes'],
  'fish-cakes': ['Fish cakes', 'Fish patties'],
  'meatball-soup': ['Meatball soup', 'Soup with meatballs'],
  'chicken-cutlets': ['Chicken cutlets', 'Cutlets', 'Chicken patties'],
  tefteli: ['Meatballs in sauce', 'Meatballs', 'Russian meatballs'],
  golubtsy: ['Cabbage rolls', 'Golubtsy', 'Stuffed cabbage'],
  'stuffed-peppers': ['Stuffed peppers', 'Stuffed bell peppers'],
  'potato-casserole': ['Potato casseroles', 'Casseroles', 'Shepherd’s pie'],
  'braised-cabbage': ['Braised cabbage', 'Cabbage dishes', 'Stewed cabbage'],
  'veg-ragu': ['Vegetable stew', 'Ratatouille', 'Vegetable ragout'],
  'baked-mackerel': ['Baked mackerel', 'Mackerel dishes', 'Grilled mackerel'],
  'pollock-marinade': ['Pollock dishes', 'Baked fish with vegetables', 'Fish dishes'],
  'pasta-bolognese': ['Spaghetti bolognese', 'Bolognese sauce', 'Pasta with meat sauce'],
  'baked-chicken-veg': ['Roast chicken with vegetables', 'Roast chicken', 'Baked chicken'],
  'turkey-bulgur': ['Bulgur dishes', 'Turkey dishes', 'Bulgur'],
  'barley-mushrooms': ['Barley dishes', 'Mushroom dishes', 'Pearl barley'],
  'couscous-chickpea': ['Couscous dishes', 'Couscous', 'Chickpea dishes'],
  'homemade-shawarma': ['Shawarma', 'Doner kebab', 'Wraps'],
  'stuffed-zucchini': ['Stuffed zucchini', 'Zucchini dishes', 'Stuffed vegetables'],
  'cottage-berries': ['Cottage cheese dishes', 'Cottage cheese with berries', 'Quark dishes'],
  'kefir-smoothie': ['Kefir drinks', 'Smoothies', 'Banana smoothies'],
  'carrot-hummus': ['Hummus', 'Hummus with vegetables', 'Crudités'],
  'apple-chips': ['Apple chips', 'Dried apples', 'Apple rings'],
  'banana-icecream': ['Banana ice cream', 'Nice cream', 'Ice cream'],
  'veg-sticks': ['Crudités', 'Vegetable sticks', 'Raw vegetables'],
  'baked-pumpkin': ['Baked pumpkin', 'Pumpkin dishes', 'Roasted pumpkin'],
  'fruit-salad': ['Fruit salad', 'Fruit salads with yogurt'],
};

const RETRY = {
  'chicken-soup': ['Chicken soups', 'Noodle soup', 'Soups with chicken'],
  'lentil-soup': ['Lentil dishes', 'Soups with lentils', 'Red lentil dishes'],
  'turkey-zucchini': ['Zucchini dishes', 'Turkey meat dishes', 'Stewed meat'],
  'curry-chickpea': ['Chickpea dishes', 'Chana masala', 'Curries'],
  'yogurt-berries': ['Yogurt', 'Yogurt dishes', 'Dairy desserts'],
  'cottage-zapekanka': ['Cottage cheese dishes', 'Baked cottage cheese', 'Quark dishes'],
  'rice-milk': ['Rice porridge', 'Milk rice', 'Rice dishes'],
  semolina: ['Semolina', 'Semolina dishes', 'Porridge'],
  'kefir-oladyi': ['Fritters', 'Oladyi', 'Pancakes'],
  borscht: ['Borscht', 'Borsch', 'Beet soups'],
  'pumpkin-cream': ['Pumpkin soup', 'Cream soups', 'Pumpkin dishes'],
  ukha: ['Fish soup', 'Fish soups', 'Salmon dishes'],
  befstroganov: ['Beef stroganoff', 'Beef Stroganoff', 'Beef dishes'],
  'fish-cakes': ['Fish patties', 'Fried fish', 'Fish dishes'],
  'meatball-soup': ['Soups with meatballs', 'Meatball dishes', 'Meatballs'],
  'stuffed-peppers': ['Stuffed bell peppers', 'Stuffed peppers', 'Pepper dishes'],
  'baked-mackerel': ['Mackerel', 'Grilled mackerel', 'Baked fish'],
  'pasta-bolognese': ['Bolognese sauce', 'Spaghetti with meat sauce', 'Pasta with meat sauce'],
  'turkey-bulgur': ['Bulgur', 'Bulgur dishes', 'Turkey dishes'],
  'barley-mushrooms': ['Pearl barley', 'Barley dishes', 'Mushroom dishes'],
  'cottage-berries': ['Cottage cheese with berries', 'Quark dishes', 'Cottage cheese dishes'],
  'veg-sticks': ['Crudités', 'Raw vegetables', 'Vegetable dishes'],
  'fruit-salad': ['Fruit salads', 'Fruit salad', 'Fruit dishes'],
};

const SEARCH = {
  'cottage-zapekanka': ['cottage cheese casserole', 'tvorog zapekanka', 'baked cottage cheese dish'],
  'rice-milk': ['rice pudding milk', 'rice porridge', 'milchreis'],
  semolina: ['semolina porridge', 'semolina pudding', 'griesbrei'],
  'pasta-bolognese': ['spaghetti bolognese', 'pasta bolognese', 'ragu alla bolognese pasta'],
  'barley-mushrooms': ['pearl barley mushrooms', 'barley mushroom dish', 'orzotto mushrooms'],
  'cottage-berries': ['cottage cheese berries', 'quark with berries', 'tvorog with berries'],
};

async function pickFromSearch(term) {
  const j = await api({
    action: 'query', generator: 'search', gsrsearch: 'filetype:bitmap ' + term,
    gsrnamespace: '6', gsrlimit: '8',
    prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '640',
  });
  const pages = Object.values(j?.query?.pages ?? {});
  for (const p of pages) {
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

async function api(params) {
  const url = API + '?' + new URLSearchParams({ format: 'json', ...params });
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(25000) });
      const text = await res.text();
      const j = JSON.parse(text);
      if (!j.error) { await sleep(1200); return j; }
    } catch { /* rate limit / network — retry */ }
    await sleep(1500 * (i + 1));
  }
  return null;
}

async function pickFromCategory(cat) {
  const j = await api({
    action: 'query', list: 'categorymembers', cmtitle: 'Category:' + cat,
    cmtype: 'file', cmlimit: '12',
  });
  const files = (j?.query?.categorymembers ?? [])
    .map((m) => m.title)
    .filter((t) => /\.(jpe?g|png)$/i.test(t));
  if (!files.length) return null;
  const info = await api({
    action: 'query', titles: files.slice(0, 10).join('|'),
    prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '640',
  });
  const pages = Object.values(info?.query?.pages ?? {});
  for (const p of pages) {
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

const missing = [];
for (const [id, cats] of Object.entries(CATS)) {
  if (manifest[id] && existsSync(OUT + id + '.jpg')) { console.log('SKIP', id); continue; }
  let pick = null;
  for (const cat of [...(RETRY[id] ?? []), ...cats]) {
    pick = await pickFromCategory(cat);
    if (pick) break;
  }
  if (!pick) for (const term of SEARCH[id] ?? []) {
    pick = await pickFromSearch(term);
    if (pick) break;
  }
  if (!pick) { missing.push(id); console.log('MISS', id); continue; }
  const res = await fetch(pick.url, { headers: UA, signal: AbortSignal.timeout(30000) });
  if (!res.ok) { missing.push(id); console.log('MISS(download)', id); continue; }
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(OUT + id + '.jpg', buf);
  manifest[id] = { path: '/dishes/' + id + '.jpg', author: pick.author, license: pick.license, source: pick.source };
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
  console.log('OK', id, (buf.length / 1024).toFixed(0) + 'kB');
  await sleep(800);
}

const map = Object.fromEntries(Object.entries(manifest).map(([id, m]) => [id, m.path]));
const credits = Object.entries(manifest).map(([id, m]) => `- ${id}.jpg — ${m.source} · ${m.author} · ${m.license}`);
writeFileSync(
  new URL('../src/data/dishPhotos.ts', import.meta.url).pathname,
  '// Реальные фото блюд: Wikimedia Commons, лицензии в public/dishes/CREDITS.md\n' +
  'export const DISH_PHOTOS: Record<string, string> = ' + JSON.stringify(map, null, 2) + ';\n',
);
writeFileSync(OUT + 'CREDITS.md', '# Фото блюд — Wikimedia Commons\n\n' + credits.join('\n') + '\n');
console.log('DONE', Object.keys(map).length, 'missing:', missing.join(', ') || 'none');