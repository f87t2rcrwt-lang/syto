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
 *
 * Сначала проверяет индивидуальные фото (DISH_PHOTOS для авторских и PART_PHOTOS
 * для каталога), затем fallback на категорийные.
 */
export function dishPhotoFor(id: string, sizePx: number): string | undefined {
  // Сначала авторское блюдо (oat-banana, syrniki, …)
  const med = DISH_PHOTOS[id];
  const thumb = DISH_THUMBS[id];
  if (sizePx <= 140) {
    if (thumb) return thumb;
    if (med) return med;
  } else {
    if (med) return med;
    if (thumb) return thumb;
  }
  // Затем индивидуальное каталоговое фото (PART_PHOTOS)
  const part = PART_PHOTOS[id];
  if (part) return sizePx <= 140 ? part.thumb : part.med;
  return undefined;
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

/**
 * ИНДИВИДУАЛЬНЫЕ ФОТО КАТАЛОЖНЫХ БЛЮД (public/dishes/individual/).
 * Каждому уникальному блюду каталога — собственный снимок, найденный через
 * z-ai image-search (реальная еда, OSS-hosted стабильно). 200×200 миниатюры
 * в public/dishes/individual/thumbs/. Если снимка нет — fallback на CAT_PHOTOS.
 */
export const PART_PHOTOS: Record<string, { med: string; thumb: string }> = {
  "banan": { med: '/dishes/individual/banan.jpg', thumb: '/dishes/individual/thumbs/banan.jpg' },
  "banan-v-shokolade": { med: '/dishes/individual/banan-v-shokolade.jpg', thumb: '/dishes/individual/thumbs/banan-v-shokolade.jpg' },
  "banan-yogurt": { med: '/dishes/individual/banan-yogurt.jpg', thumb: '/dishes/individual/thumbs/banan-yogurt.jpg' },
  "befstroganov-iz-govyadiny": { med: '/dishes/individual/befstroganov-iz-govyadiny.jpg', thumb: '/dishes/individual/thumbs/befstroganov-iz-govyadiny.jpg' },
  "blinchiki-tvorog-yagody": { med: '/dishes/individual/blinchiki-tvorog-yagody.jpg', thumb: '/dishes/individual/thumbs/blinchiki-tvorog-yagody.jpg' },
  "bliny-na-moloke": { med: '/dishes/individual/bliny-na-moloke.jpg', thumb: '/dishes/individual/thumbs/bliny-na-moloke.jpg' },
  "bliny-tvorog": { med: '/dishes/individual/bliny-tvorog.jpg', thumb: '/dishes/individual/thumbs/bliny-tvorog.jpg' },
  "boltunya-syr": { med: '/dishes/individual/boltunya-syr.jpg', thumb: '/dishes/individual/thumbs/boltunya-syr.jpg' },
  "bulgur-otvarnoy": { med: '/dishes/individual/bulgur-otvarnoy.jpg', thumb: '/dishes/individual/thumbs/bulgur-otvarnoy.jpg' },
  "buterbrod-syr": { med: '/dishes/individual/buterbrod-syr.jpg', thumb: '/dishes/individual/thumbs/buterbrod-syr.jpg' },
  "buterbrod-syr-ogurec": { med: '/dishes/individual/buterbrod-syr-ogurec.jpg', thumb: '/dishes/individual/thumbs/buterbrod-syr-ogurec.jpg' },
  "buterbrod-yayco": { med: '/dishes/individual/buterbrod-yayco.jpg', thumb: '/dishes/individual/thumbs/buterbrod-yayco.jpg' },
  "chay-limon-med": { med: '/dishes/individual/chay-limon-med.jpg', thumb: '/dishes/individual/thumbs/chay-limon-med.jpg' },
  "chechevica-ovoshchi": { med: '/dishes/individual/chechevica-ovoshchi.jpg', thumb: '/dishes/individual/thumbs/chechevica-ovoshchi.jpg' },
  "chizkeyk-bez-vypechki": { med: '/dishes/individual/chizkeyk-bez-vypechki.jpg', thumb: '/dishes/individual/thumbs/chizkeyk-bez-vypechki.jpg' },
  "draniki": { med: '/dishes/individual/draniki.jpg', thumb: '/dishes/individual/thumbs/draniki.jpg' },
  "fruktovaya-tarelka": { med: '/dishes/individual/fruktovaya-tarelka.jpg', thumb: '/dishes/individual/thumbs/fruktovaya-tarelka.jpg' },
  "fruktovyy-shashlyk-yogurt": { med: '/dishes/individual/fruktovyy-shashlyk-yogurt.jpg', thumb: '/dishes/individual/thumbs/fruktovyy-shashlyk-yogurt.jpg' },
  "glazunya-s-tostami": { med: '/dishes/individual/glazunya-s-tostami.jpg', thumb: '/dishes/individual/thumbs/glazunya-s-tostami.jpg' },
  "gorohovoe-pyure": { med: '/dishes/individual/gorohovoe-pyure.jpg', thumb: '/dishes/individual/thumbs/gorohovoe-pyure.jpg' },
  "goryachiy-buterbrod-syr": { med: '/dishes/individual/goryachiy-buterbrod-syr.jpg', thumb: '/dishes/individual/thumbs/goryachiy-buterbrod-syr.jpg' },
  "goryachiy-shokolad": { med: '/dishes/individual/goryachiy-shokolad.jpg', thumb: '/dishes/individual/thumbs/goryachiy-shokolad.jpg' },
  "govyadina-kartofel-gorshochki": { med: '/dishes/individual/govyadina-kartofel-gorshochki.jpg', thumb: '/dishes/individual/thumbs/govyadina-kartofel-gorshochki.jpg' },
  "govyadina-tomlenaya": { med: '/dishes/individual/govyadina-tomlenaya.jpg', thumb: '/dishes/individual/thumbs/govyadina-tomlenaya.jpg' },
  "grechka-govyadina-luk": { med: '/dishes/individual/grechka-govyadina-luk.jpg', thumb: '/dishes/individual/thumbs/grechka-govyadina-luk.jpg' },
  "grechka-otvarnaya": { med: '/dishes/individual/grechka-otvarnaya.jpg', thumb: '/dishes/individual/thumbs/grechka-otvarnaya.jpg' },
  "grechka-s-gribami": { med: '/dishes/individual/grechka-s-gribami.jpg', thumb: '/dishes/individual/thumbs/grechka-s-gribami.jpg' },
  "grechnevaya": { med: '/dishes/individual/grechnevaya.jpg', thumb: '/dishes/individual/thumbs/grechnevaya.jpg' },
  "gulyash-iz-govyadiny": { med: '/dishes/individual/gulyash-iz-govyadiny.jpg', thumb: '/dishes/individual/thumbs/gulyash-iz-govyadiny.jpg' },
  "hleb-maslo-med": { med: '/dishes/individual/hleb-maslo-med.jpg', thumb: '/dishes/individual/thumbs/hleb-maslo-med.jpg' },
  "indeyka-ovoshchi-gorshochki": { med: '/dishes/individual/indeyka-ovoshchi-gorshochki.jpg', thumb: '/dishes/individual/thumbs/indeyka-ovoshchi-gorshochki.jpg' },
  "kabachkovaya-zapekanka-syr": { med: '/dishes/individual/kabachkovaya-zapekanka-syr.jpg', thumb: '/dishes/individual/thumbs/kabachkovaya-zapekanka-syr.jpg' },
  "kabachkovye-chipsy": { med: '/dishes/individual/kabachkovye-chipsy.jpg', thumb: '/dishes/individual/thumbs/kabachkovye-chipsy.jpg' },
  "karamelizirovannye-yabloki": { med: '/dishes/individual/karamelizirovannye-yabloki.jpg', thumb: '/dishes/individual/thumbs/karamelizirovannye-yabloki.jpg' },
  "kartofel-derevenski": { med: '/dishes/individual/kartofel-derevenski.jpg', thumb: '/dishes/individual/thumbs/kartofel-derevenski.jpg' },
  "kartofel-griby-tushenyy": { med: '/dishes/individual/kartofel-griby-tushenyy.jpg', thumb: '/dishes/individual/thumbs/kartofel-griby-tushenyy.jpg' },
  "kartofel-zapekanka-syr": { med: '/dishes/individual/kartofel-zapekanka-syr.jpg', thumb: '/dishes/individual/thumbs/kartofel-zapekanka-syr.jpg' },
  "kartofelno-kabachkovaya-zapekanka": { med: '/dishes/individual/kartofelno-kabachkovaya-zapekanka.jpg', thumb: '/dishes/individual/thumbs/kartofelno-kabachkovaya-zapekanka.jpg' },
  "kefir-banan-smuzi": { med: '/dishes/individual/kefir-banan-smuzi.jpg', thumb: '/dishes/individual/thumbs/kefir-banan-smuzi.jpg' },
  "kompot-yagody": { med: '/dishes/individual/kompot-yagody.jpg', thumb: '/dishes/individual/thumbs/kompot-yagody.jpg' },
  "kotlety-govyazhiny": { med: '/dishes/individual/kotlety-govyazhiny.jpg', thumb: '/dishes/individual/thumbs/kotlety-govyazhiny.jpg' },
  "kotlety-iz-chechevitsy": { med: '/dishes/individual/kotlety-iz-chechevitsy.jpg', thumb: '/dishes/individual/thumbs/kotlety-iz-chechevitsy.jpg' },
  "kotlety-iz-indeyki": { med: '/dishes/individual/kotlety-iz-indeyki.jpg', thumb: '/dishes/individual/thumbs/kotlety-iz-indeyki.jpg' },
  "kotlety-iz-nuta": { med: '/dishes/individual/kotlety-iz-nuta.jpg', thumb: '/dishes/individual/thumbs/kotlety-iz-nuta.jpg' },
  "kotlety-kurinye": { med: '/dishes/individual/kotlety-kurinye.jpg', thumb: '/dishes/individual/thumbs/kotlety-kurinye.jpg' },
  "kukuruznaya": { med: '/dishes/individual/kukuruznaya.jpg', thumb: '/dishes/individual/thumbs/kukuruznaya.jpg' },
  "kurica-kartofel-duhovka": { med: '/dishes/individual/kurica-kartofel-duhovka.jpg', thumb: '/dishes/individual/thumbs/kurica-kartofel-duhovka.jpg' },
  "kurinaya-zapekanka-brokkoli": { med: '/dishes/individual/kurinaya-zapekanka-brokkoli.jpg', thumb: '/dishes/individual/thumbs/kurinaya-zapekanka-brokkoli.jpg' },
  "kurinoe-file-zharenoe": { med: '/dishes/individual/kurinoe-file-zharenoe.jpg', thumb: '/dishes/individual/thumbs/kurinoe-file-zharenoe.jpg' },
  "kurinye-naggetsy": { med: '/dishes/individual/kurinye-naggetsy.jpg', thumb: '/dishes/individual/thumbs/kurinye-naggetsy.jpg' },
  "kurinye-tefteli-v-tomate": { med: '/dishes/individual/kurinye-tefteli-v-tomate.jpg', thumb: '/dishes/individual/thumbs/kurinye-tefteli-v-tomate.jpg' },
  "kuritsa-tushenaya-s-ovoshchami": { med: '/dishes/individual/kuritsa-tushenaya-s-ovoshchami.jpg', thumb: '/dishes/individual/thumbs/kuritsa-tushenaya-s-ovoshchami.jpg' },
  "kuritsa-v-duhovke-s-travami": { med: '/dishes/individual/kuritsa-v-duhovke-s-travami.jpg', thumb: '/dishes/individual/thumbs/kuritsa-v-duhovke-s-travami.jpg' },
  "kuritsa-v-slivochnom-souse": { med: '/dishes/individual/kuritsa-v-slivochnom-souse.jpg', thumb: '/dishes/individual/thumbs/kuritsa-v-slivochnom-souse.jpg' },
  "kus-kus": { med: '/dishes/individual/kus-kus.jpg', thumb: '/dishes/individual/thumbs/kus-kus.jpg' },
  "lavash-syr": { med: '/dishes/individual/lavash-syr.jpg', thumb: '/dishes/individual/thumbs/lavash-syr.jpg' },
  "lavash-tvorog-zelen": { med: '/dishes/individual/lavash-tvorog-zelen.jpg', thumb: '/dishes/individual/thumbs/lavash-tvorog-zelen.jpg' },
  "limonad-domashniy": { med: '/dishes/individual/limonad-domashniy.jpg', thumb: '/dishes/individual/thumbs/limonad-domashniy.jpg' },
  "losos-na-skovorode": { med: '/dishes/individual/losos-na-skovorode.jpg', thumb: '/dishes/individual/thumbs/losos-na-skovorode.jpg' },
  "makarony-flotskie": { med: '/dishes/individual/makarony-flotskie.jpg', thumb: '/dishes/individual/thumbs/makarony-flotskie.jpg' },
  "makarony-s-syrom": { med: '/dishes/individual/makarony-s-syrom.jpg', thumb: '/dishes/individual/thumbs/makarony-s-syrom.jpg' },
  "makarony-varenye": { med: '/dishes/individual/makarony-varenye.jpg', thumb: '/dishes/individual/thumbs/makarony-varenye.jpg' },
  "mannaya": { med: '/dishes/individual/mannaya.jpg', thumb: '/dishes/individual/thumbs/mannaya.jpg' },
  "mannyy-puding": { med: '/dishes/individual/mannyy-puding.jpg', thumb: '/dishes/individual/thumbs/mannyy-puding.jpg' },
  "med-orehi": { med: '/dishes/individual/med-orehi.jpg', thumb: '/dishes/individual/thumbs/med-orehi.jpg' },
  "mini-syrniki": { med: '/dishes/individual/mini-syrniki.jpg', thumb: '/dishes/individual/thumbs/mini-syrniki.jpg' },
  "mintai-tushenyy": { med: '/dishes/individual/mintai-tushenyy.jpg', thumb: '/dishes/individual/thumbs/mintai-tushenyy.jpg' },
  "mintay-pod-syrom": { med: '/dishes/individual/mintay-pod-syrom.jpg', thumb: '/dishes/individual/thumbs/mintay-pod-syrom.jpg' },
  "molochnyy-kokteyl-banan": { med: '/dishes/individual/molochnyy-kokteyl-banan.jpg', thumb: '/dishes/individual/thumbs/molochnyy-kokteyl-banan.jpg' },
  "molochnyy-kokteyl-yagody": { med: '/dishes/individual/molochnyy-kokteyl-yagody.jpg', thumb: '/dishes/individual/thumbs/molochnyy-kokteyl-yagody.jpg' },
  "morkovnye-palochki-yogurt": { med: '/dishes/individual/morkovnye-palochki-yogurt.jpg', thumb: '/dishes/individual/thumbs/morkovnye-palochki-yogurt.jpg' },
  "morkovnyy-keks": { med: '/dishes/individual/morkovnyy-keks.jpg', thumb: '/dishes/individual/thumbs/morkovnyy-keks.jpg' },
  "mors-yagodnyy": { med: '/dishes/individual/mors-yagodnyy.jpg', thumb: '/dishes/individual/thumbs/mors-yagodnyy.jpg' },
  "myasnye-tefteli": { med: '/dishes/individual/myasnye-tefteli.jpg', thumb: '/dishes/individual/thumbs/myasnye-tefteli.jpg' },
  "nut-tomaty-shpinat": { med: '/dishes/individual/nut-tomaty-shpinat.jpg', thumb: '/dishes/individual/thumbs/nut-tomaty-shpinat.jpg' },
  "ogurec-tvorog-zelen": { med: '/dishes/individual/ogurec-tvorog-zelen.jpg', thumb: '/dishes/individual/thumbs/ogurec-tvorog-zelen.jpg' },
  "oladi-na-kefire": { med: '/dishes/individual/oladi-na-kefire.jpg', thumb: '/dishes/individual/thumbs/oladi-na-kefire.jpg' },
  "oladi-yabloko": { med: '/dishes/individual/oladi-yabloko.jpg', thumb: '/dishes/individual/thumbs/oladi-yabloko.jpg' },
  "omlet-brokkoli": { med: '/dishes/individual/omlet-brokkoli.jpg', thumb: '/dishes/individual/thumbs/omlet-brokkoli.jpg' },
  "omlet-griby": { med: '/dishes/individual/omlet-griby.jpg', thumb: '/dishes/individual/thumbs/omlet-griby.jpg' },
  "omlet-kabachok": { med: '/dishes/individual/omlet-kabachok.jpg', thumb: '/dishes/individual/thumbs/omlet-kabachok.jpg' },
  "omlet-pomidory-syr": { med: '/dishes/individual/omlet-pomidory-syr.jpg', thumb: '/dishes/individual/thumbs/omlet-pomidory-syr.jpg' },
  "omlet-shpinat": { med: '/dishes/individual/omlet-shpinat.jpg', thumb: '/dishes/individual/thumbs/omlet-shpinat.jpg' },
  "omlet-syrnyy": { med: '/dishes/individual/omlet-syrnyy.jpg', thumb: '/dishes/individual/thumbs/omlet-syrnyy.jpg' },
  "orehi-med": { med: '/dishes/individual/orehi-med.jpg', thumb: '/dishes/individual/thumbs/orehi-med.jpg' },
  "ovoshchi-gril": { med: '/dishes/individual/ovoshchi-gril.jpg', thumb: '/dishes/individual/thumbs/ovoshchi-gril.jpg' },
  "ovoshchi-na-paru": { med: '/dishes/individual/ovoshchi-na-paru.jpg', thumb: '/dishes/individual/thumbs/ovoshchi-na-paru.jpg' },
  "ovoshchnye-kotlety": { med: '/dishes/individual/ovoshchnye-kotlety.jpg', thumb: '/dishes/individual/thumbs/ovoshchnye-kotlety.jpg' },
  "ovoshchnye-palochki-tvorozhnyy-sous": { med: '/dishes/individual/ovoshchnye-palochki-tvorozhnyy-sous.jpg', thumb: '/dishes/individual/thumbs/ovoshchnye-palochki-tvorozhnyy-sous.jpg' },
  "ovsanye-oladi-banan": { med: '/dishes/individual/ovsanye-oladi-banan.jpg', thumb: '/dishes/individual/thumbs/ovsanye-oladi-banan.jpg' },
  "ovsyanaya": { med: '/dishes/individual/ovsyanaya.jpg', thumb: '/dishes/individual/thumbs/ovsyanaya.jpg' },
  "ovsyanoblin-syr": { med: '/dishes/individual/ovsyanoblin-syr.jpg', thumb: '/dishes/individual/thumbs/ovsyanoblin-syr.jpg' },
  "pashot-tost": { med: '/dishes/individual/pashot-tost.jpg', thumb: '/dishes/individual/thumbs/pashot-tost.jpg' },
  "pasta-griby-slivochnyy": { med: '/dishes/individual/pasta-griby-slivochnyy.jpg', thumb: '/dishes/individual/thumbs/pasta-griby-slivochnyy.jpg' },
  "pasta-kurica-tomaty": { med: '/dishes/individual/pasta-kurica-tomaty.jpg', thumb: '/dishes/individual/thumbs/pasta-kurica-tomaty.jpg' },
  "pasta-losos-slivochnyy": { med: '/dishes/individual/pasta-losos-slivochnyy.jpg', thumb: '/dishes/individual/thumbs/pasta-losos-slivochnyy.jpg' },
  "pasta-ovoshchi": { med: '/dishes/individual/pasta-ovoshchi.jpg', thumb: '/dishes/individual/thumbs/pasta-ovoshchi.jpg' },
  "pasta-zapekanka-syr": { med: '/dishes/individual/pasta-zapekanka-syr.jpg', thumb: '/dishes/individual/thumbs/pasta-zapekanka-syr.jpg' },
  "pechenye-yabloki-med-orehi": { med: '/dishes/individual/pechenye-yabloki-med-orehi.jpg', thumb: '/dishes/individual/thumbs/pechenye-yabloki-med-orehi.jpg' },
  "pechnaya-svekla-syr": { med: '/dishes/individual/pechnaya-svekla-syr.jpg', thumb: '/dishes/individual/thumbs/pechnaya-svekla-syr.jpg' },
  "perec-farshirovannyy-kurica-ris": { med: '/dishes/individual/perec-farshirovannyy-kurica-ris.jpg', thumb: '/dishes/individual/thumbs/perec-farshirovannyy-kurica-ris.jpg' },
  "perlovka-otvarnaya": { med: '/dishes/individual/perlovka-otvarnaya.jpg', thumb: '/dishes/individual/thumbs/perlovka-otvarnaya.jpg' },
  "plov-govyadina": { med: '/dishes/individual/plov-govyadina.jpg', thumb: '/dishes/individual/thumbs/plov-govyadina.jpg' },
  "plov-griby": { med: '/dishes/individual/plov-griby.jpg', thumb: '/dishes/individual/thumbs/plov-griby.jpg' },
  "plov-indeyka": { med: '/dishes/individual/plov-indeyka.jpg', thumb: '/dishes/individual/thumbs/plov-indeyka.jpg' },
  "plov-ovoshchnoy-nut": { med: '/dishes/individual/plov-ovoshchnoy-nut.jpg', thumb: '/dishes/individual/thumbs/plov-ovoshchnoy-nut.jpg' },
  "pomidory-syr-zelen": { med: '/dishes/individual/pomidory-syr-zelen.jpg', thumb: '/dishes/individual/thumbs/pomidory-syr-zelen.jpg' },
  "pyure": { med: '/dishes/individual/pyure.jpg', thumb: '/dishes/individual/thumbs/pyure.jpg' },
  "ragu-indeyka": { med: '/dishes/individual/ragu-indeyka.jpg', thumb: '/dishes/individual/thumbs/ragu-indeyka.jpg' },
  "ragu-kurica": { med: '/dishes/individual/ragu-kurica.jpg', thumb: '/dishes/individual/thumbs/ragu-kurica.jpg' },
  "ris-ovoshchi-yayco": { med: '/dishes/individual/ris-ovoshchi-yayco.jpg', thumb: '/dishes/individual/thumbs/ris-ovoshchi-yayco.jpg' },
  "ris-s-ovoshchami": { med: '/dishes/individual/ris-s-ovoshchami.jpg', thumb: '/dishes/individual/thumbs/ris-s-ovoshchami.jpg' },
  "ris-varenyy": { med: '/dishes/individual/ris-varenyy.jpg', thumb: '/dishes/individual/thumbs/ris-varenyy.jpg' },
  "risovaya": { med: '/dishes/individual/risovaya.jpg', thumb: '/dishes/individual/thumbs/risovaya.jpg' },
  "risovyy-puding": { med: '/dishes/individual/risovyy-puding.jpg', thumb: '/dishes/individual/thumbs/risovyy-puding.jpg' },
  "rybnye-kotlety": { med: '/dishes/individual/rybnye-kotlety.jpg', thumb: '/dishes/individual/thumbs/rybnye-kotlety.jpg' },
  "salat-chechevica-syr": { med: '/dishes/individual/salat-chechevica-syr.jpg', thumb: '/dishes/individual/thumbs/salat-chechevica-syr.jpg' },
  "salat-govyadina-teplyy": { med: '/dishes/individual/salat-govyadina-teplyy.jpg', thumb: '/dishes/individual/thumbs/salat-govyadina-teplyy.jpg' },
  "salat-griby-shpinat": { med: '/dishes/individual/salat-griby-shpinat.jpg', thumb: '/dishes/individual/thumbs/salat-griby-shpinat.jpg' },
  "salat-indeyka-bulgur": { med: '/dishes/individual/salat-indeyka-bulgur.jpg', thumb: '/dishes/individual/thumbs/salat-indeyka-bulgur.jpg' },
  "salat-kapusta-morkov": { med: '/dishes/individual/salat-kapusta-morkov.jpg', thumb: '/dishes/individual/thumbs/salat-kapusta-morkov.jpg' },
  "salat-kapusta-yabloko": { med: '/dishes/individual/salat-kapusta-yabloko.jpg', thumb: '/dishes/individual/thumbs/salat-kapusta-yabloko.jpg' },
  "salat-kapusta-yabloko-svezhest": { med: '/dishes/individual/salat-kapusta-yabloko-svezhest.jpg', thumb: '/dishes/individual/thumbs/salat-kapusta-yabloko-svezhest.jpg' },
  "salat-kurica-ovoshchi": { med: '/dishes/individual/salat-kurica-ovoshchi.jpg', thumb: '/dishes/individual/thumbs/salat-kurica-ovoshchi.jpg' },
  "salat-morkov-yabloko": { med: '/dishes/individual/salat-morkov-yabloko.jpg', thumb: '/dishes/individual/thumbs/salat-morkov-yabloko.jpg' },
  "salat-nut-ovoshchi": { med: '/dishes/individual/salat-nut-ovoshchi.jpg', thumb: '/dishes/individual/thumbs/salat-nut-ovoshchi.jpg' },
  "salat-ogurcy-syr": { med: '/dishes/individual/salat-ogurcy-syr.jpg', thumb: '/dishes/individual/thumbs/salat-ogurcy-syr.jpg' },
  "salat-olive-kurica": { med: '/dishes/individual/salat-olive-kurica.jpg', thumb: '/dishes/individual/thumbs/salat-olive-kurica.jpg' },
  "salat-pomidory-syr": { med: '/dishes/individual/salat-pomidory-syr.jpg', thumb: '/dishes/individual/thumbs/salat-pomidory-syr.jpg' },
  "salat-skumbriya-ovoshchi": { med: '/dishes/individual/salat-skumbriya-ovoshchi.jpg', thumb: '/dishes/individual/thumbs/salat-skumbriya-ovoshchi.jpg' },
  "salat-svekla-orehi": { med: '/dishes/individual/salat-svekla-orehi.jpg', thumb: '/dishes/individual/thumbs/salat-svekla-orehi.jpg' },
  "salat-svezhie-ovoshchi": { med: '/dishes/individual/salat-svezhie-ovoshchi.jpg', thumb: '/dishes/individual/thumbs/salat-svezhie-ovoshchi.jpg' },
  "salat-yayco-ogurec": { med: '/dishes/individual/salat-yayco-ogurec.jpg', thumb: '/dishes/individual/thumbs/salat-yayco-ogurec.jpg' },
  "sendvich-indeyka-syr": { med: '/dishes/individual/sendvich-indeyka-syr.jpg', thumb: '/dishes/individual/thumbs/sendvich-indeyka-syr.jpg' },
  "sendvich-kurica-ovoshchi": { med: '/dishes/individual/sendvich-kurica-ovoshchi.jpg', thumb: '/dishes/individual/thumbs/sendvich-kurica-ovoshchi.jpg' },
  "shakshuka": { med: '/dishes/individual/shakshuka.jpg', thumb: '/dishes/individual/thumbs/shakshuka.jpg' },
  "shampinony-zapechennye": { med: '/dishes/individual/shampinony-zapechennye.jpg', thumb: '/dishes/individual/thumbs/shampinony-zapechennye.jpg' },
  "sharlotka-yabloki": { med: '/dishes/individual/sharlotka-yabloki.jpg', thumb: '/dishes/individual/thumbs/sharlotka-yabloki.jpg' },
  "shokolad-orehi": { med: '/dishes/individual/shokolad-orehi.jpg', thumb: '/dishes/individual/thumbs/shokolad-orehi.jpg' },
  "shokoladnyy-puding": { med: '/dishes/individual/shokoladnyy-puding.jpg', thumb: '/dishes/individual/thumbs/shokoladnyy-puding.jpg' },
  "skumbriya-ovoshchi-folga": { med: '/dishes/individual/skumbriya-ovoshchi-folga.jpg', thumb: '/dishes/individual/thumbs/skumbriya-ovoshchi-folga.jpg' },
  "skumbriya-zapechennaya": { med: '/dishes/individual/skumbriya-zapechennaya.jpg', thumb: '/dishes/individual/thumbs/skumbriya-zapechennaya.jpg' },
  "smuzi-banan-moloko": { med: '/dishes/individual/smuzi-banan-moloko.jpg', thumb: '/dishes/individual/thumbs/smuzi-banan-moloko.jpg' },
  "smuzi-boul-yagody": { med: '/dishes/individual/smuzi-boul-yagody.jpg', thumb: '/dishes/individual/thumbs/smuzi-boul-yagody.jpg' },
  "smuzi-shokolad-banan": { med: '/dishes/individual/smuzi-shokolad-banan.jpg', thumb: '/dishes/individual/thumbs/smuzi-shokolad-banan.jpg' },
  "smuzi-yabloko-banan": { med: '/dishes/individual/smuzi-yabloko-banan.jpg', thumb: '/dishes/individual/thumbs/smuzi-yabloko-banan.jpg' },
  "smuzi-yabloko-morkov": { med: '/dishes/individual/smuzi-yabloko-morkov.jpg', thumb: '/dishes/individual/thumbs/smuzi-yabloko-morkov.jpg' },
  "smuzi-yagody-yogurt": { med: '/dishes/individual/smuzi-yagody-yogurt.jpg', thumb: '/dishes/individual/thumbs/smuzi-yagody-yogurt.jpg' },
  "stakan-kefira": { med: '/dishes/individual/stakan-kefira.jpg', thumb: '/dishes/individual/thumbs/stakan-kefira.jpg' },
  "sup-brokkoli-pyure": { med: '/dishes/individual/sup-brokkoli-pyure.jpg', thumb: '/dishes/individual/thumbs/sup-brokkoli-pyure.jpg' },
  "sup-bulon-yayco": { med: '/dishes/individual/sup-bulon-yayco.jpg', thumb: '/dishes/individual/thumbs/sup-bulon-yayco.jpg' },
  "sup-chechevica-ovoshchi": { med: '/dishes/individual/sup-chechevica-ovoshchi.jpg', thumb: '/dishes/individual/thumbs/sup-chechevica-ovoshchi.jpg' },
  "sup-chechevica-pyure": { med: '/dishes/individual/sup-chechevica-pyure.jpg', thumb: '/dishes/individual/thumbs/sup-chechevica-pyure.jpg' },
  "sup-frikadelki": { med: '/dishes/individual/sup-frikadelki.jpg', thumb: '/dishes/individual/thumbs/sup-frikadelki.jpg' },
  "sup-gorohovyy": { med: '/dishes/individual/sup-gorohovyy.jpg', thumb: '/dishes/individual/thumbs/sup-gorohovyy.jpg' },
  "sup-grechka-kurica": { med: '/dishes/individual/sup-grechka-kurica.jpg', thumb: '/dishes/individual/thumbs/sup-grechka-kurica.jpg' },
  "sup-gribnoy-pyure": { med: '/dishes/individual/sup-gribnoy-pyure.jpg', thumb: '/dishes/individual/thumbs/sup-gribnoy-pyure.jpg' },
  "sup-kapusta-kurica": { med: '/dishes/individual/sup-kapusta-kurica.jpg', thumb: '/dishes/individual/thumbs/sup-kapusta-kurica.jpg' },
  "sup-klotski": { med: '/dishes/individual/sup-klotski.jpg', thumb: '/dishes/individual/thumbs/sup-klotski.jpg' },
  "sup-kukuruza-kurica": { med: '/dishes/individual/sup-kukuruza-kurica.jpg', thumb: '/dishes/individual/thumbs/sup-kukuruza-kurica.jpg' },
  "sup-kurica-griby": { med: '/dishes/individual/sup-kurica-griby.jpg', thumb: '/dishes/individual/thumbs/sup-kurica-griby.jpg' },
  "sup-molochnyy-vermishel": { med: '/dishes/individual/sup-molochnyy-vermishel.jpg', thumb: '/dishes/individual/thumbs/sup-molochnyy-vermishel.jpg' },
  "sup-okroshka": { med: '/dishes/individual/sup-okroshka.jpg', thumb: '/dishes/individual/thumbs/sup-okroshka.jpg' },
  "sup-ovoshchnoy": { med: '/dishes/individual/sup-ovoshchnoy.jpg', thumb: '/dishes/individual/thumbs/sup-ovoshchnoy.jpg' },
  "sup-ovoshchnoy-pyure": { med: '/dishes/individual/sup-ovoshchnoy-pyure.jpg', thumb: '/dishes/individual/thumbs/sup-ovoshchnoy-pyure.jpg' },
  "sup-rassolnik-ris": { med: '/dishes/individual/sup-rassolnik-ris.jpg', thumb: '/dishes/individual/thumbs/sup-rassolnik-ris.jpg' },
  "sup-ris-kurica": { med: '/dishes/individual/sup-ris-kurica.jpg', thumb: '/dishes/individual/thumbs/sup-ris-kurica.jpg' },
  "sup-rybnyy-mintay": { med: '/dishes/individual/sup-rybnyy-mintay.jpg', thumb: '/dishes/individual/thumbs/sup-rybnyy-mintay.jpg' },
  "sup-shchi-svezhaya": { med: '/dishes/individual/sup-shchi-svezhaya.jpg', thumb: '/dishes/individual/thumbs/sup-shchi-svezhaya.jpg' },
  "sup-svekoldnik": { med: '/dishes/individual/sup-svekoldnik.jpg', thumb: '/dishes/individual/thumbs/sup-svekoldnik.jpg' },
  "sup-tomatnyy-ris": { med: '/dishes/individual/sup-tomatnyy-ris.jpg', thumb: '/dishes/individual/thumbs/sup-tomatnyy-ris.jpg' },
  "sup-ukha-skumbriya": { med: '/dishes/individual/sup-ukha-skumbriya.jpg', thumb: '/dishes/individual/thumbs/sup-ukha-skumbriya.jpg' },
  "syrniki-klassicheskie": { med: '/dishes/individual/syrniki-klassicheskie.jpg', thumb: '/dishes/individual/thumbs/syrniki-klassicheskie.jpg' },
  "syrniki-shokolad": { med: '/dishes/individual/syrniki-shokolad.jpg', thumb: '/dishes/individual/thumbs/syrniki-shokolad.jpg' },
  "syrniki-yabloko": { med: '/dishes/individual/syrniki-yabloko.jpg', thumb: '/dishes/individual/thumbs/syrniki-yabloko.jpg' },
  "syrniki-yagody": { med: '/dishes/individual/syrniki-yagody.jpg', thumb: '/dishes/individual/thumbs/syrniki-yagody.jpg' },
  "syrnye-palochki": { med: '/dishes/individual/syrnye-palochki.jpg', thumb: '/dishes/individual/thumbs/syrnye-palochki.jpg' },
  "syrop": { med: '/dishes/individual/syrop.jpg', thumb: '/dishes/individual/thumbs/syrop.jpg' },
  "tomatnyy-smuzi": { med: '/dishes/individual/tomatnyy-smuzi.jpg', thumb: '/dishes/individual/thumbs/tomatnyy-smuzi.jpg' },
  "tosty-med-banan": { med: '/dishes/individual/tosty-med-banan.jpg', thumb: '/dishes/individual/thumbs/tosty-med-banan.jpg' },
  "tosty-tvorog-yagody": { med: '/dishes/individual/tosty-tvorog-yagody.jpg', thumb: '/dishes/individual/thumbs/tosty-tvorog-yagody.jpg' },
  "treska-zapechennaya": { med: '/dishes/individual/treska-zapechennaya.jpg', thumb: '/dishes/individual/thumbs/treska-zapechennaya.jpg' },
  "tushenaya-kapusta": { med: '/dishes/individual/tushenaya-kapusta.jpg', thumb: '/dishes/individual/thumbs/tushenaya-kapusta.jpg' },
  "tvorog-banan-med": { med: '/dishes/individual/tvorog-banan-med.jpg', thumb: '/dishes/individual/thumbs/tvorog-banan-med.jpg' },
  "tvorog-med": { med: '/dishes/individual/tvorog-med.jpg', thumb: '/dishes/individual/thumbs/tvorog-med.jpg' },
  "tvorog-ogurec-zelen": { med: '/dishes/individual/tvorog-ogurec-zelen.jpg', thumb: '/dishes/individual/thumbs/tvorog-ogurec-zelen.jpg' },
  "tvorog-yabloko-med": { med: '/dishes/individual/tvorog-yabloko-med.jpg', thumb: '/dishes/individual/thumbs/tvorog-yabloko-med.jpg' },
  "tvorog-yagody": { med: '/dishes/individual/tvorog-yagody.jpg', thumb: '/dishes/individual/thumbs/tvorog-yagody.jpg' },
  "tvorozhnaya-massa-orehi": { med: '/dishes/individual/tvorozhnaya-massa-orehi.jpg', thumb: '/dishes/individual/thumbs/tvorozhnaya-massa-orehi.jpg' },
  "tvorozhnaya-zapekanka-yabloko": { med: '/dishes/individual/tvorozhnaya-zapekanka-yabloko.jpg', thumb: '/dishes/individual/thumbs/tvorozhnaya-zapekanka-yabloko.jpg' },
  "tvorozhnaya-zapekanka-yagody": { med: '/dishes/individual/tvorozhnaya-zapekanka-yagody.jpg', thumb: '/dishes/individual/thumbs/tvorozhnaya-zapekanka-yagody.jpg' },
  "tvorozhnye-konfety-orehi": { med: '/dishes/individual/tvorozhnye-konfety-orehi.jpg', thumb: '/dishes/individual/thumbs/tvorozhnye-konfety-orehi.jpg' },
  "tvorozhnye-shariki-orehi": { med: '/dishes/individual/tvorozhnye-shariki-orehi.jpg', thumb: '/dishes/individual/thumbs/tvorozhnye-shariki-orehi.jpg' },
  "tvorozhnyy-krem-yagody": { med: '/dishes/individual/tvorozhnyy-krem-yagody.jpg', thumb: '/dishes/individual/thumbs/tvorozhnyy-krem-yagody.jpg' },
  "tykva": { med: '/dishes/individual/tykva.jpg', thumb: '/dishes/individual/thumbs/tykva.jpg' },
  "tykva-zapechennaya": { med: '/dishes/individual/tykva-zapechennaya.jpg', thumb: '/dishes/individual/thumbs/tykva-zapechennaya.jpg' },
  "varenye-yayca-tost": { med: '/dishes/individual/varenye-yayca-tost.jpg', thumb: '/dishes/individual/thumbs/varenye-yayca-tost.jpg' },
  "vinegret": { med: '/dishes/individual/vinegret.jpg', thumb: '/dishes/individual/thumbs/vinegret.jpg' },
  "yablochnyy-krambl": { med: '/dishes/individual/yablochnyy-krambl.jpg', thumb: '/dishes/individual/thumbs/yablochnyy-krambl.jpg' },
  "yabloko-med": { med: '/dishes/individual/yabloko-med.jpg', thumb: '/dishes/individual/thumbs/yabloko-med.jpg' },
  "yabloko-orehi-med": { med: '/dishes/individual/yabloko-orehi-med.jpg', thumb: '/dishes/individual/thumbs/yabloko-orehi-med.jpg' },
  "yabloko-tvorozhnyy-krem": { med: '/dishes/individual/yabloko-tvorozhnyy-krem.jpg', thumb: '/dishes/individual/thumbs/yabloko-tvorozhnyy-krem.jpg' },
  "yachnye-maffiny-ovoshchi": { med: '/dishes/individual/yachnye-maffiny-ovoshchi.jpg', thumb: '/dishes/individual/thumbs/yachnye-maffiny-ovoshchi.jpg' },
  "yachnyy-buterbrod": { med: '/dishes/individual/yachnyy-buterbrod.jpg', thumb: '/dishes/individual/thumbs/yachnyy-buterbrod.jpg' },
  "yagodnyy-krambl": { med: '/dishes/individual/yagodnyy-krambl.jpg', thumb: '/dishes/individual/thumbs/yagodnyy-krambl.jpg' },
  "yagodnyy-muss": { med: '/dishes/individual/yagodnyy-muss.jpg', thumb: '/dishes/individual/thumbs/yagodnyy-muss.jpg' },
  "yagody": { med: '/dishes/individual/yagody.jpg', thumb: '/dishes/individual/thumbs/yagody.jpg' },
  "yagody-vzbitye-slivki": { med: '/dishes/individual/yagody-vzbitye-slivki.jpg', thumb: '/dishes/individual/thumbs/yagody-vzbitye-slivki.jpg' },
  "yagody-yogurt-med": { med: '/dishes/individual/yagody-yogurt-med.jpg', thumb: '/dishes/individual/thumbs/yagody-yogurt-med.jpg' },
  "yazhnica-pomidory": { med: '/dishes/individual/yazhnica-pomidory.jpg', thumb: '/dishes/individual/thumbs/yazhnica-pomidory.jpg' },
  "yogurt-banan-orehi": { med: '/dishes/individual/yogurt-banan-orehi.jpg', thumb: '/dishes/individual/thumbs/yogurt-banan-orehi.jpg' },
  "yogurt-med": { med: '/dishes/individual/yogurt-med.jpg', thumb: '/dishes/individual/thumbs/yogurt-med.jpg' },
  "yogurt-yabloko-med": { med: '/dishes/individual/yogurt-yabloko-med.jpg', thumb: '/dishes/individual/thumbs/yogurt-yabloko-med.jpg' },
  "yogurt-yagody-med": { med: '/dishes/individual/yogurt-yagody-med.jpg', thumb: '/dishes/individual/thumbs/yogurt-yagody-med.jpg' },
  "zapechennaya-tykva-med-orehi": { med: '/dishes/individual/zapechennaya-tykva-med-orehi.jpg', thumb: '/dishes/individual/thumbs/zapechennaya-tykva-med-orehi.jpg' },
  "zharenye-banany-med": { med: '/dishes/individual/zharenye-banany-med.jpg', thumb: '/dishes/individual/thumbs/zharenye-banany-med.jpg' },
  "zharenyy-ris-kurica-yayco": { med: '/dishes/individual/zharenyy-ris-kurica-yayco.jpg', thumb: '/dishes/individual/thumbs/zharenyy-ris-kurica-yayco.jpg' },
};

/**
 * ЗАПАСНЫЕ МАППИНГИ для блюд без собственного фото в /dishes/individual/.
 * Используют уже существующие авторские снимки (public/dishes/<key>.jpg),
 * которые визуально близки к каталоговому блюду. Это даёт ~100% покрытие
 * уникальными фото, пока image-search не доберёт оставшиеся.
 */
export const PART_PHOTOS_FALLBACK: Record<string, { med: string; thumb: string }> = {
  'mini-syrniki':          { med: '/dishes/syrniki.jpg',          thumb: '/dishes/thumbs/syrniki.jpg' },
  'syrniki-shokolad':      { med: '/dishes/syrniki.jpg',          thumb: '/dishes/thumbs/syrniki.jpg' },
  'tvorozhnaya-zapekanka-yagody':  { med: '/dishes/cottage-zapekanka.jpg', thumb: '/dishes/thumbs/cottage-zapekanka.jpg' },
  'tvorozhnaya-zapekanka-yabloko': { med: '/dishes/cottage-zapekanka.jpg', thumb: '/dishes/thumbs/cottage-zapekanka.jpg' },
  'pechenye-yabloki-med-orehi':    { med: '/dishes/baked-apple.jpg',   thumb: '/dishes/thumbs/baked-apple.jpg' },
  'zapechennaya-tykva-med-orehi':  { med: '/dishes/baked-pumpkin.jpg',  thumb: '/dishes/thumbs/baked-pumpkin.jpg' },
  'risovyy-puding':        { med: '/dishes/rice-milk.jpg',         thumb: '/dishes/thumbs/rice-milk.jpg' },
  'mannyy-puding':        { med: '/dishes/semolina.jpg',          thumb: '/dishes/thumbs/semolina.jpg' },
  'blinchiki-tvorog-yagody': { med: '/dishes/bliny.jpg',           thumb: '/dishes/thumbs/bliny.jpg' },
  'kefir-banan-smuzi':    { med: '/dishes/kefir-smoothie.jpg',     thumb: '/dishes/thumbs/kefir-smoothie.jpg' },
  'molochnyy-kokteyl-banan': { med: '/dishes/banana-smoothie.jpg', thumb: '/dishes/thumbs/banana-smoothie.jpg' },
  'molochnyy-kokteyl-yagody': { med: '/dishes/banana-smoothie.jpg', thumb: '/dishes/thumbs/banana-smoothie.jpg' },
};

/** Категория по типу блюда — для старых рецептов без photoCat (запасной путь). */
const SLOT_CAT: Record<string, string> = { breakfast: 'porridge', lunch: 'stew', dinner: 'chicken', snack: 'fruit' };

/**
 * Фото блюда подходящего размера: сначала индивидуальный снимок (PART_PHOTOS или
 * DISH_PHOTOS), затем категорийный снимок из cats/. sizePx <= 140 — миниатюра
 * 200×200 (~10 КБ), иначе средний кадр 640×640 (≤ 70 КБ). Возвращает undefined
 * только если нет ничего.
 *
 * Параметр photoId нужен для составных блюд (например «куриные котлеты с пюре»):
 * их собственный id уникален, но фото берётся от основного блюда — main.id,
 * которое мы прокинули через поле Recipe.photoId. Сначала проверяем photoId,
 * затем id, затем категорию.
 */
export function photoForRecipe(
  id: string,
  sizePx: number,
  photoCat?: string,
  slot?: string,
  photoId?: string,
): string | undefined {
  // 1) Явно указанное индивидуальное фото (для составных тарелок — main.id)
  if (photoId) {
    const part = PART_PHOTOS[photoId] ?? PART_PHOTOS_FALLBACK[photoId];
    if (part) return sizePx <= 140 ? part.thumb : part.med;
    // Если photoId совпадает с авторским блюдом (бывает в recipes.ts)
    const own = dishPhotoFor(photoId, sizePx);
    if (own) return own;
  }
  // 2) Индивидуальное фото по id самого блюда
  const own = dishPhotoFor(id, sizePx);
  if (own) return own;
  // 2.5) Fallback-маппинг для блюд без собственного снимка
  const fb = PART_PHOTOS_FALLBACK[id];
  if (fb) return sizePx <= 140 ? fb.thumb : fb.med;
  // 3) Fallback на категорийный снимок
  const cat = CAT_PHOTOS[photoCat ?? SLOT_CAT[slot ?? ''] ?? 'stew'] ?? CAT_PHOTOS.stew;
  return sizePx <= 140 ? cat.thumb : cat.med;
}

/** Доминирующий тёплый цвет-подложка под фото на время загрузки (чтобы не мигало белым). */
export const PHOTO_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#efe6d6"/></svg>',
  );
