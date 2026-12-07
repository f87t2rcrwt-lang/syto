/**
 * Реальные фото блюд, два размера для быстрой загрузки:
 *  - DISH_PHOTOS   — средние (~900px): showcase/hero, карточки рецептов, плитки-категории;
 *  - DISH_THUMBS   — миниатюры (200×200): круглые превью в списках (44–64px),
 *    чтобы на каждое блюдо не качался полноразмерный кадр.
 * Исходники — Wikimedia Commons и Openverse, лицензии в public/dishes/CREDITS.md.
 * Все файлы пережаты (mozjpeg, прогрессивные) — суммарный вес < 3 МБ вместо 44 МБ.
 */
const MEDIUM: Record<string, string> = {
  "oat-banana": "/dishes/oat-banana.jpg",
  "syrniki": "/dishes/syrniki.jpg",
  "omelet": "/dishes/omelet.jpg",
  "buck-milk": "/dishes/buck-milk.jpg",
  "egg-toast": "/dishes/egg-toast.jpg",
  "buck-chicken": "/dishes/buck-chicken.jpg",
  "pasta-turkey": "/dishes/pasta-turkey.jpg",
  "cod-potato": "/dishes/cod-potato.jpg",
  "salmon-broccoli": "/dishes/salmon-broccoli.jpg",
  "beef-stew": "/dishes/beef-stew.jpg",
  "mush-buck": "/dishes/mush-buck.jpg",
  "fit-bowl": "/dishes/fit-bowl.jpg",
  "baked-apple": "/dishes/baked-apple.jpg",
  "banana-smoothie": "/dishes/banana-smoothie.jpg",
  "cheese-cucumber": "/dishes/cheese-cucumber.jpg",
  "oven-omelet": "/dishes/oven-omelet.jpg",
  "bliny": "/dishes/bliny.jpg",
  "lazy-vareniki": "/dishes/lazy-vareniki.jpg",
  "grenki": "/dishes/grenki.jpg",
  "oat-pancake": "/dishes/oat-pancake.jpg",
  "corn-pumpkin": "/dishes/corn-pumpkin.jpg",
  "shchi": "/dishes/shchi.jpg",
  "rassolnik": "/dishes/rassolnik.jpg",
  "pea-soup": "/dishes/pea-soup.jpg",
  "mushroom-barley-soup": "/dishes/mushroom-barley-soup.jpg",
  "plov-chicken": "/dishes/plov-chicken.jpg",
  "lazy-golubtsy": "/dishes/lazy-golubtsy.jpg",
  "grechka-kupecheski": "/dishes/grechka-kupecheski.jpg",
  "azu": "/dishes/azu.jpg",
  "chicken-cutlets": "/dishes/chicken-cutlets.jpg",
  "tefteli": "/dishes/tefteli.jpg",
  "golubtsy": "/dishes/golubtsy.jpg",
  "potato-casserole": "/dishes/potato-casserole.jpg",
  "braised-cabbage": "/dishes/braised-cabbage.jpg",
  "veg-ragu": "/dishes/veg-ragu.jpg",
  "pollock-marinade": "/dishes/pollock-marinade.jpg",
  "baked-chicken-veg": "/dishes/baked-chicken-veg.jpg",
  "couscous-chickpea": "/dishes/couscous-chickpea.jpg",
  "homemade-shawarma": "/dishes/homemade-shawarma.jpg",
  "stuffed-zucchini": "/dishes/stuffed-zucchini.jpg",
  "kefir-smoothie": "/dishes/kefir-smoothie.jpg",
  "carrot-hummus": "/dishes/carrot-hummus.jpg",
  "apple-chips": "/dishes/apple-chips.jpg",
  "banana-icecream": "/dishes/banana-icecream.jpg",
  "baked-pumpkin": "/dishes/baked-pumpkin.jpg",
  "chicken-soup": "/dishes/chicken-soup.jpg",
  "lentil-soup": "/dishes/lentil-soup.jpg",
  "turkey-zucchini": "/dishes/turkey-zucchini.jpg",
  "curry-chickpea": "/dishes/curry-chickpea.jpg",
  "yogurt-berries": "/dishes/yogurt-berries.jpg",
  "kefir-oladyi": "/dishes/kefir-oladyi.jpg",
  "borscht": "/dishes/borscht.jpg",
  "pumpkin-cream": "/dishes/pumpkin-cream.jpg",
  "ukha": "/dishes/ukha.jpg",
  "befstroganov": "/dishes/befstroganov.jpg",
  "fish-cakes": "/dishes/fish-cakes.jpg",
  "meatball-soup": "/dishes/meatball-soup.jpg",
  "stuffed-peppers": "/dishes/stuffed-peppers.jpg",
  "baked-mackerel": "/dishes/baked-mackerel.jpg",
  "turkey-bulgur": "/dishes/turkey-bulgur.jpg",
  "veg-sticks": "/dishes/veg-sticks.jpg",
  "fruit-salad": "/dishes/fruit-salad.jpg",
  "cottage-zapekanka": "/dishes/cottage-zapekanka.jpg",
  "rice-milk": "/dishes/rice-milk.jpg",
  "semolina": "/dishes/semolina.jpg",
  "pasta-bolognese": "/dishes/pasta-bolognese.jpg",
  "barley-mushrooms": "/dishes/barley-mushrooms.jpg",
  "cottage-berries": "/dishes/cottage-berries.jpg"
};

/** Миниатюры: тот же набор id, путь в /dishes/thumbs/ (200×200, ~10 КБ). */
export const DISH_THUMBS: Record<string, string> = Object.fromEntries(
  Object.entries(MEDIUM).map(([id, path]) => [id, path.replace('/dishes/', '/dishes/thumbs/')]),
);

/** Средние фото: главный источник для карточек и showcase. */
export const DISH_PHOTOS = MEDIUM;

/**
 * Фото подходящего размера под конкретный визуальный размер (px).
 * <=140px — круглые превью в списках: достаточно 200×200 миниатюры;
 * больше — средний кадр (шерость не появляется на retina).
 */
export function dishPhotoFor(id: string, sizePx: number): string | undefined {
  const med = DISH_PHOTOS[id];
  const thumb = DISH_THUMBS[id];
  if (sizePx <= 140) return thumb ?? med;
  return med ?? thumb;
}

/*
 * КАТЕГОРНЫЕ ФОТО (public/dishes/cats): 24 красивых снимка, к которым привязаны
 * все 1000 блюд каталога по типу (каша, сырники, суп, борщ, котлеты, рыба…).
 * Один файл на категорию → браузер грузит 20–60 КБ один раз и кэширует,
 * а не сотни уникальных фото. Ленивая загрузка — в компоненте DishPhoto.
 */
export const CAT_PHOTOS: Record<string, { med: string; thumb: string }> = {
  porridge: { med: '/dishes/cats/porridge.jpg', thumb: '/dishes/cats/thumbs/porridge.jpg' },
  pancakes: { med: '/dishes/cats/pancakes.jpg', thumb: '/dishes/cats/thumbs/pancakes.jpg' },
  omelet: { med: '/dishes/cats/omelet.jpg', thumb: '/dishes/cats/thumbs/omelet.jpg' },
  toast: { med: '/dishes/cats/toast.jpg', thumb: '/dishes/cats/thumbs/toast.jpg' },
  soup: { med: '/dishes/cats/soup.jpg', thumb: '/dishes/cats/thumbs/soup.jpg' },
  borscht: { med: '/dishes/cats/borscht.jpg', thumb: '/dishes/cats/thumbs/borscht.jpg' },
  creamsoup: { med: '/dishes/cats/creamsoup.jpg', thumb: '/dishes/cats/thumbs/creamsoup.jpg' },
  salad: { med: '/dishes/cats/salad.jpg', thumb: '/dishes/cats/thumbs/salad.jpg' },
  chicken: { med: '/dishes/cats/chicken.jpg', thumb: '/dishes/cats/thumbs/chicken.jpg' },
  beef: { med: '/dishes/cats/beef.jpg', thumb: '/dishes/cats/thumbs/beef.jpg' },
  fish: { med: '/dishes/cats/fish.jpg', thumb: '/dishes/cats/thumbs/fish.jpg' },
  cutlets: { med: '/dishes/cats/cutlets.jpg', thumb: '/dishes/cats/thumbs/cutlets.jpg' },
  pasta: { med: '/dishes/cats/pasta.jpg', thumb: '/dishes/cats/thumbs/pasta.jpg' },
  plov: { med: '/dishes/cats/plov.jpg', thumb: '/dishes/cats/thumbs/plov.jpg' },
  stew: { med: '/dishes/cats/stew.jpg', thumb: '/dishes/cats/thumbs/stew.jpg' },
  potatoes: { med: '/dishes/cats/potatoes.jpg', thumb: '/dishes/cats/thumbs/potatoes.jpg' },
  groats: { med: '/dishes/cats/groats.jpg', thumb: '/dishes/cats/thumbs/groats.jpg' },
  veg: { med: '/dishes/cats/veg.jpg', thumb: '/dishes/cats/thumbs/veg.jpg' },
  casserole: { med: '/dishes/cats/casserole.jpg', thumb: '/dishes/cats/thumbs/casserole.jpg' },
  dessert: { med: '/dishes/cats/dessert.jpg', thumb: '/dishes/cats/thumbs/dessert.jpg' },
  fruit: { med: '/dishes/cats/fruit.jpg', thumb: '/dishes/cats/thumbs/fruit.jpg' },
  dairy: { med: '/dishes/cats/dairy.jpg', thumb: '/dishes/cats/thumbs/dairy.jpg' },
  snack: { med: '/dishes/cats/snack.jpg', thumb: '/dishes/cats/thumbs/snack.jpg' },
  drink: { med: '/dishes/cats/drink.jpg', thumb: '/dishes/cats/thumbs/drink.jpg' },
};

/** Категория по типу блюда — для старых рецептов без photoCat (запасной путь). */
const SLOT_CAT: Record<string, string> = { breakfast: 'porridge', lunch: 'stew', dinner: 'chicken', snack: 'fruit' };

/**
 * Фото блюда подходящего размера: сначала авторский снимок блюда (если есть),
 * затем категорийный снимок из cats/. sizePx <= 140 — миниатюра 200×200 (~10 КБ),
 * иначе средний кадр 640×640 (≤ 70 КБ). Возвращает undefined только если нет ничего.
 */
export function photoForRecipe(
  id: string,
  sizePx: number,
  photoCat?: string,
  slot?: string,
): string | undefined {
  const own = dishPhotoFor(id, sizePx);
  if (own) return own;
  const cat = CAT_PHOTOS[photoCat ?? SLOT_CAT[slot ?? ''] ?? 'stew'] ?? CAT_PHOTOS.stew;
  return sizePx <= 140 ? cat.thumb : cat.med;
}

/** Доминирующий тёплый цвет-подложка под фото на время загрузки (чтобы не мигало белым). */
export const PHOTO_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#efe6d6"/></svg>',
  );
