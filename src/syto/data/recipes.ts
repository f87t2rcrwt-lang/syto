import type { Recipe } from '../lib/types';
import { nutritionFromIngredients } from '../lib/dishArt';
import { CATALOG } from './dishCatalog';

export const RECIPES: Recipe[] = [
  {
    id: 'oat-banana', title: 'Овсянка с бананом и мёдом', emoji: '🥣', slot: 'breakfast',
    time: 12, kcal100: 95, p100: 3, f100: 2.5, c100: 16, baseGrams: 500,
    tags: ['быстро', 'детское', 'вегетарианское'],
    ingredients: [
      { productId: 'oats', grams: 120 }, { productId: 'milk', grams: 400 },
      { productId: 'banana', grams: 200 }, { productId: 'honey', grams: 30 },
    ],
    steps: [
      'Молоко доведите до кипения в сотейнике на среднем огне.',
      'Всыпьте хлопья, убавьте огонь и варите 5–7 минут, помешивая.',
      'Банан разомните вилкой и вмешайте в кашу, прогрейте ещё минуту.',
      'Снимите с огня, накройте крышкой и дайте постоять 3 минуты.',
      'Разложите по тарелкам и полейте мёдом.',
    ],
  },
  {
    id: 'syrniki', title: 'Сырники с йогуртом', emoji: '🥞', slot: 'breakfast',
    time: 25, kcal100: 180, p100: 14, f100: 7, c100: 14, baseGrams: 600,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'cottage', grams: 400 }, { productId: 'eggs', grams: 110 },
      { productId: 'oats', grams: 60 }, { productId: 'honey', grams: 40 },
      { productId: 'oil', grams: 15 }, { productId: 'yogurt', grams: 150 },
    ],
    steps: [
      'Хлопья измельчите в блендере в муку.',
      'Творог разомните с яйцом и мёдом, вмешайте овсяную муку. Дайте тесту постоять 10 минут.',
      'Сформируйте сырники толщиной 1,5 см, обваляйте в овсяной муке.',
      'Жарьте на разогретом масле по 3–4 минуты с каждой стороны до золотистой корочки.',
      'Доведите до готовности под крышкой на слабом огне 3 минуты. Подавайте с йогуртом.',
    ],
  },
  {
    id: 'omelet', title: 'Омлет с томатами и шпинатом', emoji: '🍳', slot: 'breakfast',
    time: 15, kcal100: 120, p100: 9, f100: 8, c100: 3, baseGrams: 650,
    tags: ['фитнес', 'быстро', 'вегетарианское'],
    ingredients: [
      { productId: 'eggs', grams: 330 }, { productId: 'milk', grams: 100 },
      { productId: 'tomato', grams: 150 }, { productId: 'spinach', grams: 50 },
      { productId: 'cheese', grams: 40 }, { productId: 'oil', grams: 10 },
    ],
    steps: [
      'Яйца взбейте с молоком и щепоткой соли до однородности.',
      'Помидоры нарежьте кубиком, обжарьте на масле 2 минуты.',
      'Добавьте шпинат и прогрейте, пока он не осядет.',
      'Влейте яичную смесь, готовьте под крышкой на слабом огне 6–7 минут.',
      'Посыпьте тёртым сыром и дайте ему расплавиться.',
    ],
  },
  {
    id: 'buck-milk', title: 'Гречневая каша на молоке', emoji: '🥛', slot: 'breakfast',
    time: 25, kcal100: 110, p100: 4, f100: 3, c100: 17, baseGrams: 700,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'buckwheat', grams: 150 }, { productId: 'milk', grams: 450 },
      { productId: 'butter', grams: 20 }, { productId: 'apple', grams: 150 },
    ],
    steps: [
      'Гречку промойте, залейте 200 мл воды и варите 10 минут до впитывания.',
      'Влейте горячее молоко, варите ещё 8–10 минут на слабом огне.',
      'Яблоко нарежьте кубиком и добавьте в кашу, прогрейте 2 минуты.',
      'Снимите с огня, добавьте масло и дайте настояться под крышкой 5 минут.',
    ],
  },
  {
    id: 'egg-toast', title: 'Тосты с яйцом и сыром', emoji: '🥪', slot: 'breakfast',
    time: 10, kcal100: 210, p100: 11, f100: 11, c100: 17, baseGrams: 500,
    tags: ['быстро'],
    ingredients: [
      { productId: 'bread', grams: 120 }, { productId: 'eggs', grams: 220 },
      { productId: 'cheese', grams: 60 }, { productId: 'tomato', grams: 100 },
    ],
    steps: [
      'Хлеб подсушите в тостере или на сухой сковороде.',
      'Яйца приготовьте пашот или глазунью — 3–4 минуты.',
      'Сыр нарежьте тонкими ломтиками и выложите на горячий хлеб.',
      'Сверху — яйцо и кружочки помидора. Поперчите по вкусу.',
    ],
  },
  {
    id: 'chicken-soup', title: 'Куриный суп с лапшой', emoji: '🍲', slot: 'lunch',
    time: 45, kcal100: 65, p100: 5, f100: 1.5, c100: 7, baseGrams: 1400,
    tags: ['детское'],
    ingredients: [
      { productId: 'chicken', grams: 300 }, { productId: 'potato', grams: 250 },
      { productId: 'carrot', grams: 100 }, { productId: 'onion', grams: 80 },
      { productId: 'pasta', grams: 80 }, { productId: 'oil', grams: 10 },
    ],
    steps: [
      'Филе залейте 1,5 л холодной воды, доведите до кипения и снимите пену. Варите 20 минут.',
      'Картофель нарежьте кубиком, добавьте в бульон.',
      'Лук и морковь мелко нарежьте, пассеруйте на масле 5 минут и отправьте в суп.',
      'Через 10 минут всыпьте лапшу, варите до готовности 6–8 минут.',
      'Посолите, дайте супу настояться 10 минут под крышкой.',
    ],
  },
  {
    id: 'buck-chicken', title: 'Гречка с курицей и овощами', emoji: '🍛', slot: 'lunch',
    time: 35, kcal100: 130, p100: 10, f100: 3.5, c100: 15, baseGrams: 1000,
    tags: ['фитнес'],
    ingredients: [
      { productId: 'buckwheat', grams: 200 }, { productId: 'chicken', grams: 350 },
      { productId: 'carrot', grams: 100 }, { productId: 'onion', grams: 60 },
      { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Гречку отварите в подсоленной воде 15 минут (1 часть крупы к 2 частям воды).',
      'Курицу нарежьте кубиком и обжарьте на сильном огне до корочки, 5 минут.',
      'Добавьте лук и морковь, жарьте ещё 5 минут на среднем огне.',
      'Соедините с гречкой, влейте 100 мл воды и томите под крышкой 7 минут.',
    ],
  },
  {
    id: 'lentil-soup', title: 'Чечевичный суп-пюре', emoji: '🫘', slot: 'lunch',
    time: 35, kcal100: 85, p100: 5, f100: 2.5, c100: 11, baseGrams: 1300,
    tags: ['вегетарианское', 'фитнес'],
    ingredients: [
      { productId: 'lentil', grams: 250 }, { productId: 'potato', grams: 200 },
      { productId: 'carrot', grams: 100 }, { productId: 'onion', grams: 80 },
      { productId: 'oil', grams: 20 }, { productId: 'cream', grams: 100 },
    ],
    steps: [
      'Чечевицу промойте, залейте 1,2 л воды и варите 15 минут.',
      'Лук и морковь обжарьте на масле до мягкости.',
      'Добавьте картофель кубиком и зажарку в кастрюлю, варите ещё 10 минут.',
      'Пробейте суп блендером до кремовой текстуры, влейте сливки.',
      'Прогрейте 2 минуты, не доводя до кипения. Посолите и подавайте.',
    ],
  },
  {
    id: 'pasta-turkey', title: 'Паста с индейкой в сливочном соусе', emoji: '🍝', slot: 'lunch',
    time: 30, kcal100: 165, p100: 10, f100: 6, c100: 18, baseGrams: 1100,
    tags: ['детское'],
    ingredients: [
      { productId: 'pasta', grams: 250 }, { productId: 'turkey', grams: 350 },
      { productId: 'cream', grams: 150 }, { productId: 'onion', grams: 60 },
      { productId: 'cheese', grams: 50 }, { productId: 'oil', grams: 10 },
    ],
    steps: [
      'Пасту отварите в подсоленной воде до аль денте, сохраните стакан воды от варки.',
      'Индейку нарежьте полосками, обжарьте на сильном огне 5–6 минут.',
      'Добавьте мелко нарезанный лук, жарьте 3 минуты.',
      'Влейте сливки, томите на слабом огне 4 минуты, посолите.',
      'Соедините с пастой, при необходимости добавьте немного воды от варки. Посыпьте сыром.',
    ],
  },
  {
    id: 'cod-potato', title: 'Треска с картофелем по-деревенски', emoji: '🐟', slot: 'lunch',
    time: 40, kcal100: 110, p100: 8, f100: 3, c100: 13, baseGrams: 1000,
    tags: ['фитнес'],
    ingredients: [
      { productId: 'cod', grams: 400 }, { productId: 'potato', grams: 500 },
      { productId: 'oil', grams: 25 },
    ],
    steps: [
      'Картофель нарежьте дольками, смешайте с половиной масла и солью.',
      'Запекайте при 200 °C 25 минут до золотистой корочки.',
      'Треску посолите, сбрызните оставшимся маслом.',
      'Выложите рыбу к картофелю и запекайте ещё 12–15 минут.',
      'Подавайте с долькой лимона и зеленью.',
    ],
  },
  {
    id: 'salmon-broccoli', title: 'Лосось на пару с брокколи', emoji: '🐟', slot: 'dinner',
    time: 25, kcal100: 145, p100: 12, f100: 8, c100: 7, baseGrams: 900,
    tags: ['фитнес'],
    ingredients: [
      { productId: 'salmon', grams: 400 }, { productId: 'broccoli', grams: 300 },
      { productId: 'rice', grams: 150 }, { productId: 'oil', grams: 10 },
    ],
    steps: [
      'Рис отварите до готовности, 12–15 минут.',
      'Лосось посолите и готовьте на пару 10–12 минут.',
      'Брокколи разберите на соцветия, готовьте на пару 5–6 минут — она должна остаться хрустящей.',
      'Овощи сбрызните маслом, рыбу подавайте на подушке из риса.',
    ],
  },
  {
    id: 'turkey-zucchini', title: 'Индейка, тушённая с кабачком', emoji: '🍗', slot: 'dinner',
    time: 35, kcal100: 95, p100: 10, f100: 3.5, c100: 5, baseGrams: 1000,
    tags: ['фитнес'],
    ingredients: [
      { productId: 'turkey', grams: 400 }, { productId: 'zucchini', grams: 300 },
      { productId: 'tomato', grams: 150 }, { productId: 'onion', grams: 60 },
      { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Индейку нарежьте кубиком, обжарьте на масле 5 минут до лёгкой корочки.',
      'Добавьте лук, жарьте 3 минуты.',
      'Введите кабачок кубиком и помидоры, посолите.',
      'Тушите под крышкой на слабом огне 20 минут, помешивая.',
      'В конце добавьте чеснок и зелень по желанию.',
    ],
  },
  {
    id: 'beef-stew', title: 'Говядина, томлённая с овощами', emoji: '🥩', slot: 'dinner',
    time: 90, kcal100: 120, p100: 9, f100: 5, c100: 9, baseGrams: 1100,
    tags: [],
    ingredients: [
      { productId: 'beef', grams: 400 }, { productId: 'potato', grams: 300 },
      { productId: 'carrot', grams: 120 }, { productId: 'onion', grams: 80 },
      { productId: 'tomato', grams: 150 }, { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Говядину нарежьте кубиком 3 см, обжарьте порциями на сильном огне до корочки.',
      'Добавьте лук и морковь, жарьте 5 минут.',
      'Введите помидоры и 300 мл горячей воды, тушите под крышкой 50 минут.',
      'Добавьте картофель, готовьте ещё 20 минут до мягкости.',
      'Посолите, поперчите и дайте блюду отдохнуть 10 минут.',
    ],
  },
  {
    id: 'mush-buck', title: 'Гречка с грибами в сливках', emoji: '🥘', slot: 'dinner',
    time: 35, kcal100: 125, p100: 5, f100: 5, c100: 15, baseGrams: 900,
    tags: ['вегетарианское'],
    ingredients: [
      { productId: 'buckwheat', grams: 200 }, { productId: 'mushrooms', grams: 350 },
      { productId: 'onion', grams: 80 }, { productId: 'cream', grams: 100 },
      { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Гречку отварите 15 минут в подсоленной воде.',
      'Грибы нарежьте пластинами, обжарьте на сильном огне до румяности, 7 минут.',
      'Добавьте лук, жарьте ещё 3 минуты.',
      'Влейте сливки, томите 4 минуты на слабом огне.',
      'Соедините с гречкой и прогрейте вместе 2 минуты.',
    ],
  },
  {
    id: 'fit-bowl', title: 'Фитнес-боул с курицей', emoji: '🥗', slot: 'dinner',
    time: 25, kcal100: 125, p100: 11, f100: 4, c100: 12, baseGrams: 1000,
    tags: ['фитнес', 'быстро'],
    ingredients: [
      { productId: 'chicken', grams: 350 }, { productId: 'rice', grams: 150 },
      { productId: 'cucumber', grams: 150 }, { productId: 'tomato', grams: 150 },
      { productId: 'pepper', grams: 100 }, { productId: 'spinach', grams: 40 },
      { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Рис отварите и остудите до тёплого.',
      'Курицу нарежьте полосками, обжарьте на масле 6–7 минут, посолите.',
      'Овощи нарежьте кубиком, шпинат промойте.',
      'Соберите боул: рис, курица, овощи секторами.',
      'Заправьте маслом и лимонным соком.',
    ],
  },
  {
    id: 'curry-chickpea', title: 'Курица карри с нутом', emoji: '🌶️', slot: 'dinner',
    time: 40, kcal100: 140, p100: 10, f100: 5, c100: 13, baseGrams: 1000,
    tags: [],
    ingredients: [
      { productId: 'chicken', grams: 300 }, { productId: 'chickpea', grams: 250 },
      { productId: 'chili', grams: 15 }, { productId: 'onion', grams: 80 },
      { productId: 'tomato', grams: 200 }, { productId: 'cream', grams: 100 },
    ],
    steps: [
      'Нут заранее отварите до мягкости (или возьмите готовый).',
      'Курицу обжарьте кубиком 5 минут, добавьте лук и измельчённый чили.',
      'Введите помидоры, тушите 10 минут.',
      'Добавьте нут и сливки, томите под крышкой 12 минут.',
      'Подавайте с рисом или лепёшкой.',
    ],
  },
  {
    id: 'yogurt-berries', title: 'Йогурт с ягодами и орехами', emoji: '🫐', slot: 'snack',
    time: 5, kcal100: 110, p100: 6, f100: 4.5, c100: 11, baseGrams: 500,
    tags: ['быстро', 'детское', 'вегетарианское'],
    ingredients: [
      { productId: 'yogurt', grams: 300 }, { productId: 'berries', grams: 150 },
      { productId: 'walnut', grams: 30 }, { productId: 'honey', grams: 20 },
    ],
    steps: [
      'Ягоды разморозьте или возьмите свежие.',
      'Орехи порубите ножом.',
      'Выложите йогурт, сверху ягоды и орехи.',
      'Полейте мёдом.',
    ],
  },
  {
    id: 'baked-apple', title: 'Яблоко, запечённое с творогом', emoji: '🍎', slot: 'snack',
    time: 25, kcal100: 105, p100: 6, f100: 2.5, c100: 14, baseGrams: 650,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'apple', grams: 400 }, { productId: 'cottage', grams: 200 },
      { productId: 'honey', grams: 30 }, { productId: 'walnut', grams: 20 },
    ],
    steps: [
      'У яблок срежьте крышечку и удалите сердцевину ложкой.',
      'Творог смешайте с мёдом и рублеными орехами.',
      'Наполните яблоки начинкой.',
      'Запекайте при 180 °C 15–18 минут до мягкости.',
    ],
  },
  {
    id: 'banana-smoothie', title: 'Банановый смузи', emoji: '🍌', slot: 'snack',
    time: 5, kcal100: 90, p100: 3, f100: 2, c100: 15, baseGrams: 600,
    tags: ['быстро', 'детское', 'вегетарианское'],
    ingredients: [
      { productId: 'banana', grams: 250 }, { productId: 'milk', grams: 300 },
      { productId: 'oats', grams: 40 }, { productId: 'honey', grams: 15 },
    ],
    steps: [
      'Банан очистите и поломайте на кусочки.',
      'Сложите все ингредиенты в блендер.',
      'Взбейте 40–60 секунд до однородности.',
      'Разлейте по стаканам и подавайте сразу.',
    ],
  },
  {
    id: 'cheese-cucumber', title: 'Тост с сыром и огурцом', emoji: '🥒', slot: 'snack',
    time: 5, kcal100: 190, p100: 9, f100: 9, c100: 18, baseGrams: 330,
    tags: ['быстро', 'вегетарианское'],
    ingredients: [
      { productId: 'bread', grams: 100 }, { productId: 'cheese', grams: 80 },
      { productId: 'cucumber', grams: 150 },
    ],
    steps: [
      'Хлеб подсушите в тостере.',
      'Сыр нарежьте ломтиками, огурец — кружочками.',
      'Выложите сыр и огурец на хлеб, поперчите.',
    ],
  },
  {
    id: 'cottage-zapekanka', title: 'Творожная запеканка как в детском саду', emoji: '🍮', slot: 'breakfast',
    time: 50, kcal100: 165, p100: 12, f100: 6, c100: 15, baseGrams: 800,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'cottage', grams: 500 }, { productId: 'eggs', grams: 110 },
      { productId: 'semolina', grams: 60 }, { productId: 'sugar', grams: 30 },
      { productId: 'butter', grams: 20 }, { productId: 'sourcream', grams: 80 },
    ],
    steps: [
      'Творог протрите через сито или пробейте блендером — это даёт нежную однородную текстуру.',
      'Вмешайте яйца, сахар и манку, оставьте на 15 минут, чтобы манка набухла.',
      'Форму смажьте маслом, выложите массу и разровняйте, смажьте верх сметаной.',
      'Выпекайте при 180 °C 35–40 минут до золотистой корочки.',
      'Остудите в форме 15 минут — так запеканка не осядет и будет держать форму.',
    ],
  },
  {
    id: 'rice-milk', title: 'Рисовая каша на молоке', emoji: '🍚', slot: 'breakfast',
    time: 30, kcal100: 105, p100: 3, f100: 2.5, c100: 18, baseGrams: 750,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'rice', grams: 150 }, { productId: 'milk', grams: 500 },
      { productId: 'butter', grams: 20 }, { productId: 'sugar', grams: 15 },
    ],
    steps: [
      'Рис промойте, залейте 250 мл воды и варите 10 минут до впитывания.',
      'Влейте горячее молоко, добавьте сахар и соль.',
      'Варите на слабом огне 15 минут, помешивая, до кремовой текстуры.',
      'Снимите с огня, добавьте масло и дайте настояться под крышкой 5 минут.',
    ],
  },
  {
    id: 'semolina', title: 'Манная каша с ягодами', emoji: '🥣', slot: 'breakfast',
    time: 15, kcal100: 95, p100: 3, f100: 2, c100: 16, baseGrams: 750,
    tags: ['детское', 'быстро', 'вегетарианское'],
    ingredients: [
      { productId: 'semolina', grams: 100 }, { productId: 'milk', grams: 500 },
      { productId: 'butter', grams: 15 }, { productId: 'sugar', grams: 15 },
      { productId: 'berries', grams: 100 },
    ],
    steps: [
      'Молоко доведите до кипения в сотейнике.',
      'Всыпьте манку тонкой струйкой, непрерывно помешивая венчиком, чтобы не было комков.',
      'Варите 3–4 минуты на слабом огне до загустения.',
      'Добавьте сахар и масло, подавайте с ягодами.',
    ],
  },
  {
    id: 'oven-omelet', title: 'Омлет в духовке с овощами', emoji: '🍳', slot: 'breakfast',
    time: 30, kcal100: 110, p100: 8, f100: 7, c100: 4, baseGrams: 750,
    tags: ['фитнес', 'вегетарианское'],
    ingredients: [
      { productId: 'eggs', grams: 330 }, { productId: 'milk', grams: 150 },
      { productId: 'tomato', grams: 150 }, { productId: 'pepper', grams: 100 },
      { productId: 'cheese', grams: 50 },
    ],
    steps: [
      'Овощи нарежьте кубиком и выложите в смазанную форму.',
      'Яйца взбейте с молоком и солью, залейте овощи.',
      'Выпекайте при 180 °C 20 минут до устойчивого центра.',
      'Посыпьте сыром и верните в духовку на 3 минуты.',
    ],
  },
  {
    id: 'bliny', title: 'Блины тонкие на молоке', emoji: '🥞', slot: 'breakfast',
    time: 40, kcal100: 190, p100: 6, f100: 7, c100: 26, baseGrams: 900,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'flour', grams: 250 }, { productId: 'milk', grams: 500 },
      { productId: 'eggs', grams: 110 }, { productId: 'sugar', grams: 25 },
      { productId: 'oil', grams: 30 }, { productId: 'butter', grams: 20 },
    ],
    steps: [
      'Яйца взбейте с сахаром и солью, влейте половину молока.',
      'Всыпьте просеянную муку, размешайте до однородности, влейте остальное молоко и масло.',
      'Дайте тесту постоять 15 минут — блины будут эластичнее.',
      'Жарьте на хорошо разогретой сковороде по 40–60 секунд с каждой стороны.',
      'Готовые блины складывайте стопкой, смазывая маслом.',
    ],
  },
  {
    id: 'kefir-oladyi', title: 'Оладьи на кефире', emoji: '🥞', slot: 'breakfast',
    time: 25, kcal100: 210, p100: 6, f100: 8, c100: 29, baseGrams: 900,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'kefir', grams: 500 }, { productId: 'flour', grams: 300 },
      { productId: 'eggs', grams: 55 }, { productId: 'sugar', grams: 25 },
      { productId: 'oil', grams: 40 },
    ],
    steps: [
      'Кефир комнатной температуры смешайте с яйцом, сахаром и солью.',
      'Всыпьте муку с содой (½ ч. л.), замесите густое тесто и оставьте на 10 минут.',
      'Не перемешивайте тесто после расстойки — черпайте ложкой с края.',
      'Жарьте на среднем огне в масле по 2–3 минуты с каждой стороны под крышкой.',
    ],
  },
  {
    id: 'lazy-vareniki', title: 'Ленивые вареники', emoji: '🥟', slot: 'breakfast',
    time: 25, kcal100: 190, p100: 12, f100: 7, c100: 20, baseGrams: 800,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'cottage', grams: 500 }, { productId: 'eggs', grams: 55 },
      { productId: 'flour', grams: 90 }, { productId: 'sugar', grams: 25 },
      { productId: 'butter', grams: 30 }, { productId: 'sourcream', grams: 100 },
    ],
    steps: [
      'Творог разомните с яйцом, сахаром и солью.',
      'Вмешайте муку, замесите мягкое тесто.',
      'Скатайте колбаски толщиной 2 см, нарежьте кусочками 2 см.',
      'Отварите в кипящей подсоленной воде 2–3 минуты после всплытия.',
      'Подавайте с маслом и сметаной.',
    ],
  },
  {
    id: 'grenki', title: 'Гренки с яйцом и молоком', emoji: '🍞', slot: 'breakfast',
    time: 10, kcal100: 200, p100: 8, f100: 9, c100: 22, baseGrams: 550,
    tags: ['быстро', 'детское'],
    ingredients: [
      { productId: 'bread', grams: 300 }, { productId: 'eggs', grams: 110 },
      { productId: 'milk', grams: 150 }, { productId: 'oil', grams: 20 },
    ],
    steps: [
      'Яйца взбейте с молоком и щепоткой соли.',
      'Обмакните ломтики хлеба в смесь с двух сторон.',
      'Жарьте на разогретом масле по 2 минуты с каждой стороны до румяности.',
      'Подавайте со сметаной, ягодами или сыром.',
    ],
  },
  {
    id: 'oat-pancake', title: 'Овсяноблин с сыром и томатом', emoji: '🫓', slot: 'breakfast',
    time: 12, kcal100: 160, p100: 10, f100: 9, c100: 10, baseGrams: 450,
    tags: ['фитнес', 'быстро'],
    ingredients: [
      { productId: 'oats', grams: 80 }, { productId: 'eggs', grams: 110 },
      { productId: 'milk', grams: 100 }, { productId: 'cheese', grams: 60 },
      { productId: 'tomato', grams: 100 },
    ],
    steps: [
      'Хлопья измельчите в блендере, смешайте с яйцом и молоком, дайте постоять 5 минут.',
      'Вылейте на разогретую антипригарную сковороду, жарьте под крышкой 3 минуты.',
      'Переверните, выложите на половину сыр и томат, сложите пополам.',
      'Прогрейте ещё 2 минуты, чтобы сыр расплавился.',
    ],
  },
  {
    id: 'corn-pumpkin', title: 'Кукурузная каша с тыквой', emoji: '🌽', slot: 'breakfast',
    time: 35, kcal100: 95, p100: 2.5, f100: 2.5, c100: 16, baseGrams: 850,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'corngrits', grams: 120 }, { productId: 'pumpkin', grams: 250 },
      { productId: 'milk', grams: 400 }, { productId: 'butter', grams: 20 },
      { productId: 'sugar', grams: 15 },
    ],
    steps: [
      'Тыкву нарежьте кубиком, залейте 200 мл воды и варите 10 минут до мягкости.',
      'Всыпьте кукурузную крупу, варите 15 минут на слабом огне, помешивая.',
      'Влейте горячее молоко, добавьте сахар и соль, томите ещё 8 минут.',
      'Разомните тыкву ложкой, добавьте масло и дайте настояться 5 минут.',
    ],
  },
  {
    id: 'borscht', title: 'Борщ с говядиной', emoji: '🍲', slot: 'lunch',
    time: 100, kcal100: 45, p100: 3, f100: 1.5, c100: 5, baseGrams: 3000,
    tags: [],
    ingredients: [
      { productId: 'beef', grams: 400 }, { productId: 'beet', grams: 250 },
      { productId: 'cabbage', grams: 250 }, { productId: 'potato', grams: 250 },
      { productId: 'carrot', grams: 100 }, { productId: 'onion', grams: 80 },
      { productId: 'tpaste', grams: 40 }, { productId: 'oil', grams: 20 },
      { productId: 'garlic', grams: 10 },
    ],
    steps: [
      'Говядину залейте 2,2 л холодной воды, доведите до кипения, снимите пену и варите 1–1,5 часа.',
      'Свёклу натрите, тушите с маслом, томатной пастой и 100 мл бульона 15 минут — так сохранится цвет.',
      'Лук и морковь пассеруйте 5 минут.',
      'В бульон добавьте картофель кубиком, через 10 минут — капусту.',
      'Введите свекольную заправку и зажарку, варите 7 минут, посолите.',
      'Выключите, добавьте чеснок и зелень, дайте настояться 20 минут. Подавайте со сметаной.',
    ],
  },
  {
    id: 'shchi', title: 'Щи из свежей капусты', emoji: '🥬', slot: 'lunch',
    time: 60, kcal100: 40, p100: 2.5, f100: 1.2, c100: 4.5, baseGrams: 2500,
    tags: [],
    ingredients: [
      { productId: 'chicken', grams: 300 }, { productId: 'cabbage', grams: 300 },
      { productId: 'potato', grams: 200 }, { productId: 'carrot', grams: 100 },
      { productId: 'onion', grams: 80 }, { productId: 'tomato', grams: 100 },
      { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Курицу залейте 2 л воды, варите 25 минут после закипания, снимая пену.',
      'Добавьте картофель кубиком, варите 10 минут.',
      'Лук и морковь пассеруйте, добавьте помидоры и прогрейте 3 минуты.',
      'Введите капусту и зажарку, варите 10 минут до мягкости капусты.',
      'Посолите, добавьте лавровый лист и дайте настояться 15 минут.',
    ],
  },
  {
    id: 'rassolnik', title: 'Рассольник с перловкой', emoji: '🥒', slot: 'lunch',
    time: 90, kcal100: 45, p100: 2.5, f100: 1.5, c100: 5, baseGrams: 2600,
    tags: [],
    ingredients: [
      { productId: 'beef', grams: 350 }, { productId: 'barley', grams: 100 },
      { productId: 'pickles', grams: 200 }, { productId: 'potato', grams: 250 },
      { productId: 'carrot', grams: 100 }, { productId: 'onion', grams: 80 },
      { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Перловку промойте и замочите на 30 минут, отварите отдельно до полуготовности.',
      'Говядину залейте 2 л воды и варите 1 час.',
      'Огурцы нарежьте соломкой и припустите в 100 мл бульона 10 минут.',
      'В бульон добавьте картофель и перловку, варите 12 минут.',
      'Введите пассерованные лук с морковью и огурцы, варите 5 минут, посолите.',
      'Дайте настояться 15 минут. Подавайте со сметаной.',
    ],
  },
  {
    id: 'pea-soup', title: 'Гороховый суп с курицей', emoji: '🫘', slot: 'lunch',
    time: 70, kcal100: 60, p100: 4, f100: 1.5, c100: 7, baseGrams: 2400,
    tags: [],
    ingredients: [
      { productId: 'peas', grams: 250 }, { productId: 'chicken', grams: 300 },
      { productId: 'potato', grams: 200 }, { productId: 'carrot', grams: 100 },
      { productId: 'onion', grams: 80 }, { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Горох промойте и замочите на 1 час — так он быстрее разварится.',
      'Курицу залейте 2 л воды, варите 20 минут, добавьте горох и варите 30 минут.',
      'Добавьте картофель кубиком, варите 10 минут.',
      'Введите пассерованные лук и морковь, варите 5 минут.',
      'Посолите, разомните часть гороха ложкой для густоты, дайте настояться.',
    ],
  },
  {
    id: 'mushroom-barley-soup', title: 'Грибной суп с перловкой', emoji: '🍲', slot: 'lunch',
    time: 60, kcal100: 40, p100: 1.5, f100: 1.2, c100: 6, baseGrams: 2200,
    tags: ['вегетарианское'],
    ingredients: [
      { productId: 'mushrooms', grams: 300 }, { productId: 'barley', grams: 80 },
      { productId: 'potato', grams: 250 }, { productId: 'carrot', grams: 100 },
      { productId: 'onion', grams: 80 }, { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Перловку отварите до полуготовности, 25 минут.',
      'Грибы нарежьте и обжарьте с луком и морковью 8 минут.',
      'В 1,8 л кипящей воды добавьте картофель и перловку, варите 12 минут.',
      'Введите грибную зажарку, варите 5 минут, посолите.',
      'Дайте настояться 10 минут, подавайте с зеленью.',
    ],
  },
  {
    id: 'pumpkin-cream', title: 'Тыквенный крем-суп', emoji: '🍲', slot: 'lunch',
    time: 35, kcal100: 65, p100: 1.5, f100: 3, c100: 8, baseGrams: 1300,
    tags: ['вегетарианское', 'детское'],
    ingredients: [
      { productId: 'pumpkin', grams: 600 }, { productId: 'potato', grams: 200 },
      { productId: 'carrot', grams: 100 }, { productId: 'onion', grams: 80 },
      { productId: 'cream', grams: 150 }, { productId: 'oil', grams: 15 },
      { productId: 'garlic', grams: 10 },
    ],
    steps: [
      'Овощи нарежьте кубиком, залейте водой вровень и варите 20 минут до мягкости.',
      'Пробейте блендером до однородного крема.',
      'Влейте сливки, добавьте чеснок, прогрейте 2 минуты, не кипятите.',
      'Посолите, подавайте с тыквенными семечками и сухариками.',
    ],
  },
  {
    id: 'ukha', title: 'Уха из лосося', emoji: '🐟', slot: 'lunch',
    time: 40, kcal100: 50, p100: 4, f100: 2, c100: 4, baseGrams: 2000,
    tags: [],
    ingredients: [
      { productId: 'salmon', grams: 400 }, { productId: 'potato', grams: 250 },
      { productId: 'carrot', grams: 100 }, { productId: 'onion', grams: 80 },
      { productId: 'rice', grams: 40 }, { productId: 'herbs', grams: 15 },
    ],
    steps: [
      'В 1,7 л воды добавьте луковицу целиком и морковь кружочками, варите 10 минут.',
      'Добавьте картофель и рис, варите 12 минут.',
      'Лосось нарежьте крупными кусками, добавьте в уху и варите 8 минут на слабом огне.',
      'Посолите, добавьте лавровый лист и зелень, выключите и дайте настояться 10 минут.',
    ],
  },
  {
    id: 'plov-chicken', title: 'Плов с курицей', emoji: '🍛', slot: 'lunch',
    time: 60, kcal100: 150, p100: 7, f100: 5, c100: 19, baseGrams: 1300,
    tags: [],
    ingredients: [
      { productId: 'chicken', grams: 400 }, { productId: 'rice', grams: 300 },
      { productId: 'carrot', grams: 250 }, { productId: 'onion', grams: 100 },
      { productId: 'oil', grams: 40 }, { productId: 'garlic', grams: 20 },
    ],
    steps: [
      'В казане разогрейте масло, обжарьте лук до золотистости.',
      'Добавьте курицу кубиком, жарьте 7 минут, затем морковь соломкой — ещё 7 минут.',
      'Влейте 400 мл горячей воды, посолите, добавьте зиру и головку чеснока — это зирвак, томите 15 минут.',
      'Всыпьте промытый рис ровным слоем, долейте воду на 1 см выше риса.',
      'Выпарьте воду на сильном огне, затем томите под крышкой на минимальном огне 20 минут.',
      'Выключите и дайте плову отдохнуть 15 минут, перемешайте перед подачей.',
    ],
  },
  {
    id: 'lazy-golubtsy', title: 'Ленивые голубцы', emoji: '🥬', slot: 'lunch',
    time: 60, kcal100: 110, p100: 7, f100: 4, c100: 11, baseGrams: 1300,
    tags: [],
    ingredients: [
      { productId: 'beef', grams: 400 }, { productId: 'cabbage', grams: 300 },
      { productId: 'rice', grams: 150 }, { productId: 'onion', grams: 80 },
      { productId: 'carrot', grams: 100 }, { productId: 'tpaste', grams: 30 },
      { productId: 'sourcream', grams: 100 }, { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Рис отварите до полуготовности, капусту нашинкуйте и залейте кипятком на 5 минут.',
      'Смешайте фарш, рис, капусту, лук и соль.',
      'Сформируйте котлетки, обжарьте по 2 минуты с каждой стороны.',
      'Сложите в форму, залейте соусом из сметаны, томатной пасты и 200 мл воды.',
      'Тушите под крышкой при 180 °C 35 минут.',
    ],
  },
  {
    id: 'grechka-kupecheski', title: 'Гречка по-купечески', emoji: '🥘', slot: 'lunch',
    time: 45, kcal100: 140, p100: 8, f100: 5, c100: 16, baseGrams: 1100,
    tags: [],
    ingredients: [
      { productId: 'buckwheat', grams: 250 }, { productId: 'beef', grams: 350 },
      { productId: 'onion', grams: 80 }, { productId: 'carrot', grams: 100 },
      { productId: 'tpaste', grams: 30 }, { productId: 'oil', grams: 20 },
    ],
    steps: [
      'Говядину нарежьте кубиком, обжарьте на сильном огне до корочки.',
      'Добавьте лук и морковь, жарьте 5 минут, введите томатную пасту.',
      'Всыпьте промытую гречку, залейте 500 мл горячей воды, посолите.',
      'Томите под крышкой на слабом огне 20 минут до впитывания воды.',
      'Дайте настояться 10 минут, перемешайте.',
    ],
  },
  {
    id: 'azu', title: 'Азу из индейки', emoji: '🍗', slot: 'lunch',
    time: 50, kcal100: 105, p100: 8, f100: 4, c100: 9, baseGrams: 1300,
    tags: [],
    ingredients: [
      { productId: 'turkey', grams: 400 }, { productId: 'potato', grams: 400 },
      { productId: 'pickles', grams: 150 }, { productId: 'onion', grams: 80 },
      { productId: 'tpaste', grams: 30 }, { productId: 'oil', grams: 20 },
      { productId: 'garlic', grams: 10 },
    ],
    steps: [
      'Индейку нарежьте брусочками, обжарьте 6 минут.',
      'Картофель нарежьте брусочками и обжарьте отдельно до полуготовности.',
      'Лук пассеруйте с томатной пастой 3 минуты.',
      'Соедините всё, добавьте огурцы соломкой и 150 мл воды.',
      'Тушите под крышкой 15 минут, в конце добавьте чеснок и посолите.',
    ],
  },
  {
    id: 'befstroganov', title: 'Бефстроганов с пюре', emoji: '🥩', slot: 'lunch',
    time: 70, kcal100: 120, p100: 8, f100: 6, c100: 8, baseGrams: 1300,
    tags: [],
    ingredients: [
      { productId: 'beef', grams: 450 }, { productId: 'onion', grams: 100 },
      { productId: 'sourcream', grams: 200 }, { productId: 'flour', grams: 20 },
      { productId: 'oil', grams: 20 }, { productId: 'tpaste', grams: 20 },
      { productId: 'potato', grams: 400 }, { productId: 'butter', grams: 30 },
      { productId: 'milk', grams: 100 },
    ],
    steps: [
      'Говядину нарежьте тонкими полосками поперёк волокон, обжарьте порциями на сильном огне 3 минуты.',
      'Лук пассеруйте, добавьте муку и томатную пасту, прогрейте 1 минуту.',
      'Влейте сметану и 150 мл воды, верните мясо и томите 25 минут на слабом огне.',
      'Картофель отварите, разомните с горячим молоком и маслом в пюре.',
      'Подавайте бефстроганов на пюре, посыпав зеленью.',
    ],
  },
  {
    id: 'fish-cakes', title: 'Рыбные котлеты с пюре', emoji: '🐟', slot: 'lunch',
    time: 50, kcal100: 110, p100: 8, f100: 4, c100: 10, baseGrams: 1500,
    tags: ['детское'],
    ingredients: [
      { productId: 'pollock', grams: 500 }, { productId: 'bread', grams: 100 },
      { productId: 'milk', grams: 200 }, { productId: 'onion', grams: 60 },
      { productId: 'eggs', grams: 55 }, { productId: 'oil', grams: 30 },
      { productId: 'potato', grams: 500 }, { productId: 'butter', grams: 30 },
    ],
    steps: [
      'Хлеб замочите в 100 мл молока.',
      'Рыбу и лук пропустите через мясорубку, добавьте хлеб, яйцо и соль.',
      'Сформируйте котлеты, обжарьте по 3 минуты, затем доведите под крышкой 7 минут.',
      'Картофель отварите и разомните с маслом и оставшимся горячим молоком.',
      'Подавайте котлеты с пюре и зеленью.',
    ],
  },
  {
    id: 'meatball-soup', title: 'Суп с фрикадельками', emoji: '🍡', slot: 'lunch',
    time: 40, kcal100: 45, p100: 3, f100: 1.5, c100: 5, baseGrams: 2300,
    tags: ['детское'],
    ingredients: [
      { productId: 'beef', grams: 300 }, { productId: 'potato', grams: 250 },
      { productId: 'carrot', grams: 100 }, { productId: 'onion', grams: 80 },
      { productId: 'rice', grams: 50 }, { productId: 'herbs', grams: 10 },
    ],
    steps: [
      'Фарш посолите, поперчите и скатайте маленькие фрикадельки.',
      'В 2 л кипящей воды добавьте картофель и рис, варите 10 минут.',
      'Опустите фрикадельки, варите 10 минут, снимая пену.',
      'Добавьте пассерованные лук и морковь, варите 5 минут.',
      'Посолите, добавьте зелень и дайте настояться 10 минут.',
    ],
  },
  {
    id: 'chicken-cutlets', title: 'Котлеты куриные домашние', emoji: '🍗', slot: 'dinner',
    time: 40, kcal100: 170, p100: 14, f100: 8, c100: 9, baseGrams: 850,
    tags: ['детское'],
    ingredients: [
      { productId: 'chicken', grams: 500 }, { productId: 'bread', grams: 100 },
      { productId: 'milk', grams: 100 }, { productId: 'onion', grams: 80 },
      { productId: 'eggs', grams: 55 }, { productId: 'oil', grams: 30 },
    ],
    steps: [
      'Хлеб замочите в молоке на 5 минут.',
      'Курицу, лук и хлеб пропустите через мясорубку, добавьте яйцо и соль.',
      'Отбейте фарш о миску 10 раз — котлеты будут сочнее и упруже.',
      'Сформируйте котлеты мокрыми руками, обжарьте по 3 минуты с каждой стороны.',
      'Доведите до готовности под крышкой с 2 ст. л. воды 7 минут.',
    ],
  },
  {
    id: 'tefteli', title: 'Тефтели в томатно-сметанном соусе', emoji: '🍡', slot: 'dinner',
    time: 50, kcal100: 130, p100: 9, f100: 6, c100: 9, baseGrams: 1100,
    tags: ['детское'],
    ingredients: [
      { productId: 'beef', grams: 450 }, { productId: 'rice', grams: 100 },
      { productId: 'onion', grams: 80 }, { productId: 'tpaste', grams: 40 },
      { productId: 'sourcream', grams: 150 }, { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Рис отварите до полуготовности и остудите.',
      'Смешайте фарш, рис, лук и соль, скатайте тефтели.',
      'Обжарьте тефтели 3 минуты и сложите в глубокую форму.',
      'Смешайте сметану, томатную пасту и 250 мл воды, залейте тефтели.',
      'Тушите под крышкой при 180 °C 30 минут.',
    ],
  },
  {
    id: 'golubtsy', title: 'Голубцы классические', emoji: '🥬', slot: 'dinner',
    time: 90, kcal100: 95, p100: 6, f100: 3.5, c100: 10, baseGrams: 1400,
    tags: [],
    ingredients: [
      { productId: 'beef', grams: 400 }, { productId: 'cabbage', grams: 400 },
      { productId: 'rice', grams: 150 }, { productId: 'onion', grams: 80 },
      { productId: 'carrot', grams: 100 }, { productId: 'tpaste', grams: 30 },
      { productId: 'sourcream', grams: 100 },
    ],
    steps: [
      'Кочан капусты отварите 5 минут, разберите на листья.',
      'Рис отварите до полуготовности, смешайте с фаршем и луком.',
      'Заверните начинку в листья конвертиками.',
      'Сложите голубцы в кастрюлю, залейте соусом из сметаны, пасты и 300 мл воды.',
      'Томите на слабом огне под крышкой 45 минут.',
    ],
  },
  {
    id: 'stuffed-peppers', title: 'Фаршированные перцы', emoji: '🫑', slot: 'dinner',
    time: 70, kcal100: 100, p100: 6, f100: 4, c100: 10, baseGrams: 1400,
    tags: [],
    ingredients: [
      { productId: 'pepper', grams: 500 }, { productId: 'beef', grams: 350 },
      { productId: 'rice', grams: 150 }, { productId: 'onion', grams: 80 },
      { productId: 'carrot', grams: 100 }, { productId: 'tpaste', grams: 30 },
      { productId: 'sourcream', grams: 100 },
    ],
    steps: [
      'У перцев срежьте крышечки и удалите семена.',
      'Рис отварите до полуготовности, смешайте с фаршем и луком.',
      'Наполните перцы начинкой и поставьте вертикально в кастрюлю.',
      'Залейте соусом из сметаны, пасты, моркови и 300 мл воды.',
      'Тушите под крышкой 40 минут на слабом огне.',
    ],
  },
  {
    id: 'potato-casserole', title: 'Картофельная запеканка с фаршем', emoji: '🥔', slot: 'dinner',
    time: 60, kcal100: 120, p100: 7, f100: 6, c100: 9, baseGrams: 1400,
    tags: ['детское'],
    ingredients: [
      { productId: 'potato', grams: 700 }, { productId: 'beef', grams: 400 },
      { productId: 'onion', grams: 80 }, { productId: 'eggs', grams: 55 },
      { productId: 'milk', grams: 100 }, { productId: 'cheese', grams: 80 },
      { productId: 'butter', grams: 20 },
    ],
    steps: [
      'Картофель отварите и разомните с молоком, маслом и яйцом.',
      'Фарш обжарьте с луком 8 минут, посолите.',
      'В форму выложите половину пюре, фарш, затем остальное пюре.',
      'Посыпьте сыром и выпекайте при 190 °C 25 минут до корочки.',
      'Дайте постоять 10 минут перед нарезкой.',
    ],
  },
  {
    id: 'braised-cabbage', title: 'Тушёная капуста с индейкой', emoji: '🥬', slot: 'dinner',
    time: 45, kcal100: 80, p100: 7, f100: 3, c100: 6, baseGrams: 1200,
    tags: ['фитнес'],
    ingredients: [
      { productId: 'cabbage', grams: 600 }, { productId: 'turkey', grams: 350 },
      { productId: 'onion', grams: 80 }, { productId: 'carrot', grams: 100 },
      { productId: 'tpaste', grams: 30 }, { productId: 'oil', grams: 20 },
    ],
    steps: [
      'Индейку нарежьте кубиком и обжарьте 5 минут.',
      'Добавьте лук и морковь, жарьте 4 минуты.',
      'Введите капусту и томатную пасту, влейте 100 мл воды.',
      'Тушите под крышкой 25 минут, помешивая, посолите в конце.',
    ],
  },
  {
    id: 'veg-ragu', title: 'Овощное рагу', emoji: '🥘', slot: 'dinner',
    time: 40, kcal100: 60, p100: 1.5, f100: 2.5, c100: 8, baseGrams: 1200,
    tags: ['вегетарианское', 'фитнес'],
    ingredients: [
      { productId: 'zucchini', grams: 300 }, { productId: 'potato', grams: 300 },
      { productId: 'cabbage', grams: 200 }, { productId: 'carrot', grams: 100 },
      { productId: 'onion', grams: 80 }, { productId: 'tomato', grams: 150 },
      { productId: 'pepper', grams: 100 }, { productId: 'oil', grams: 25 },
    ],
    steps: [
      'Картофель и морковь нарежьте кубиком, обжарьте 5 минут.',
      'Добавьте лук, перец и капусту, жарьте 5 минут.',
      'Введите кабачок и помидоры, посолите.',
      'Тушите под крышкой 20 минут на слабом огне.',
      'В конце добавьте чеснок и зелень.',
    ],
  },
  {
    id: 'baked-mackerel', title: 'Скумбрия, запечённая с лимоном', emoji: '🐟', slot: 'dinner',
    time: 40, kcal100: 190, p100: 16, f100: 14, c100: 1, baseGrams: 700,
    tags: ['фитнес'],
    ingredients: [
      { productId: 'mackerel', grams: 600 }, { productId: 'lemon', grams: 80 },
      { productId: 'onion', grams: 100 }, { productId: 'oil', grams: 10 },
    ],
    steps: [
      'Скумбрию выпотрошите, промойте и обсушите.',
      'Сделайте надрезы поперёк, вставьте дольки лимона и кольца лука.',
      'Посолите, поперчите, сбрызните маслом.',
      'Запекайте при 190 °C 25–30 минут до румяной корочки.',
    ],
  },
  {
    id: 'pollock-marinade', title: 'Минтай под овощным маринадом', emoji: '🐟', slot: 'dinner',
    time: 45, kcal100: 95, p100: 10, f100: 3.5, c100: 6, baseGrams: 950,
    tags: [],
    ingredients: [
      { productId: 'pollock', grams: 500 }, { productId: 'carrot', grams: 200 },
      { productId: 'onion', grams: 100 }, { productId: 'tpaste', grams: 40 },
      { productId: 'oil', grams: 25 }, { productId: 'flour', grams: 20 },
    ],
    steps: [
      'Рыбу нарежьте порционно, посолите, обваляйте в муке и обжарьте по 2 минуты.',
      'Лук и морковь пассеруйте 6 минут, добавьте пасту и 150 мл воды.',
      'Выложите рыбу в форму, залейте маринадом.',
      'Томите при 180 °C 15 минут. Вкуснее на следующий день.',
    ],
  },
  {
    id: 'pasta-bolognese', title: 'Паста болоньезе', emoji: '🍝', slot: 'dinner',
    time: 60, kcal100: 150, p100: 9, f100: 5, c100: 17, baseGrams: 1200,
    tags: ['детское'],
    ingredients: [
      { productId: 'pasta', grams: 250 }, { productId: 'beef', grams: 400 },
      { productId: 'tomato', grams: 300 }, { productId: 'onion', grams: 80 },
      { productId: 'carrot', grams: 80 }, { productId: 'oil', grams: 15 },
      { productId: 'cheese', grams: 40 },
    ],
    steps: [
      'Лук и морковь мелко нарежьте и пассеруйте 6 минут.',
      'Добавьте фарш, жарьте 8 минут, разбивая комочки.',
      'Введите натёртые помидоры, посолите и томите соус 30 минут на слабом огне.',
      'Пасту отварите до аль денте, соедините с соусом.',
      'Подавайте с тёртым сыром.',
    ],
  },
  {
    id: 'baked-chicken-veg', title: 'Курица, запечённая с овощами', emoji: '🍗', slot: 'dinner',
    time: 45, kcal100: 95, p100: 10, f100: 4, c100: 4, baseGrams: 1200,
    tags: ['фитнес'],
    ingredients: [
      { productId: 'chicken', grams: 500 }, { productId: 'zucchini', grams: 250 },
      { productId: 'pepper', grams: 150 }, { productId: 'tomato', grams: 200 },
      { productId: 'onion', grams: 80 }, { productId: 'oil', grams: 20 },
      { productId: 'garlic', grams: 10 },
    ],
    steps: [
      'Курицу нарежьте крупно, замаринуйте с маслом, чесноком и солью на 15 минут.',
      'Овощи нарежьте кубиком и выложите в форму.',
      'Сверху распределите курицу.',
      'Запекайте при 190 °C 30–35 минут до румяности.',
    ],
  },
  {
    id: 'turkey-bulgur', title: 'Индейка с булгуром', emoji: '🍗', slot: 'dinner',
    time: 35, kcal100: 130, p100: 10, f100: 4, c100: 14, baseGrams: 1000,
    tags: ['фитнес'],
    ingredients: [
      { productId: 'turkey', grams: 400 }, { productId: 'bulgur', grams: 200 },
      { productId: 'onion', grams: 80 }, { productId: 'carrot', grams: 100 },
      { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Индейку нарежьте кубиком, обжарьте 6 минут.',
      'Добавьте лук и морковь, жарьте 4 минуты.',
      'Всыпьте булгур, залейте 400 мл горячей воды, посолите.',
      'Томите под крышкой 15 минут до впитывания воды, дайте постоять 5 минут.',
    ],
  },
  {
    id: 'barley-mushrooms', title: 'Перловка с грибами и овощами', emoji: '🥘', slot: 'dinner',
    time: 60, kcal100: 110, p100: 3.5, f100: 3.5, c100: 17, baseGrams: 950,
    tags: ['вегетарианское'],
    ingredients: [
      { productId: 'barley', grams: 200 }, { productId: 'mushrooms', grams: 250 },
      { productId: 'onion', grams: 80 }, { productId: 'carrot', grams: 100 },
      { productId: 'oil', grams: 15 },
    ],
    steps: [
      'Перловку замочите на 30 минут и отварите 35 минут до мягкости.',
      'Грибы обжарьте на сильном огне 7 минут до румяности.',
      'Добавьте лук и морковь, жарьте 5 минут.',
      'Соедините с перловкой, посолите и прогрейте вместе 3 минуты.',
    ],
  },
  {
    id: 'couscous-chickpea', title: 'Кускус с нутом и овощами', emoji: '🧆', slot: 'dinner',
    time: 25, kcal100: 120, p100: 4.5, f100: 3.5, c100: 18, baseGrams: 1000,
    tags: ['вегетарианское', 'быстро'],
    ingredients: [
      { productId: 'couscous', grams: 200 }, { productId: 'chickpea', grams: 200 },
      { productId: 'zucchini', grams: 150 }, { productId: 'pepper', grams: 100 },
      { productId: 'tomato', grams: 150 }, { productId: 'oil', grams: 15 },
      { productId: 'lemon', grams: 40 },
    ],
    steps: [
      'Кускус залейте 250 мл кипятка, накройте и оставьте на 7 минут.',
      'Овощи нарежьте кубиком и обжарьте 8 минут.',
      'Добавьте отварной нут, прогрейте 2 минуты.',
      'Соедините с распушённым кускусом, заправьте маслом и лимонным соком.',
    ],
  },
  {
    id: 'homemade-shawarma', title: 'Домашняя шаурма в лаваше', emoji: '🌯', slot: 'dinner',
    time: 30, kcal100: 150, p100: 10, f100: 5, c100: 15, baseGrams: 1000,
    tags: ['быстро', 'детское'],
    ingredients: [
      { productId: 'lavash', grams: 200 }, { productId: 'chicken', grams: 350 },
      { productId: 'cabbage', grams: 150 }, { productId: 'cucumber', grams: 150 },
      { productId: 'tomato', grams: 150 }, { productId: 'sourcream', grams: 100 },
      { productId: 'garlic', grams: 10 }, { productId: 'cheese', grams: 50 },
    ],
    steps: [
      'Курицу нарежьте полосками, обжарьте со специями 7 минут.',
      'Сметану смешайте с чесноком и солью — это соус.',
      'Овощи нашинкуйте, сыр натрите.',
      'Лаваш смажьте соусом, выложите начинку, заверните конвертом.',
      'Обжарьте на сухой сковороде по 2 минуты с каждой стороны до хруста.',
    ],
  },
  {
    id: 'stuffed-zucchini', title: 'Кабачки, запечённые с фаршем', emoji: '🥬', slot: 'dinner',
    time: 45, kcal100: 105, p100: 7, f100: 6, c100: 5, baseGrams: 1000,
    tags: [],
    ingredients: [
      { productId: 'zucchini', grams: 500 }, { productId: 'beef', grams: 300 },
      { productId: 'cheese', grams: 80 }, { productId: 'sourcream', grams: 100 },
      { productId: 'onion', grams: 60 }, { productId: 'oil', grams: 10 },
    ],
    steps: [
      'Кабачки разрежьте пополам вдоль, выньте ложкой середину.',
      'Мякоть смешайте с фаршем, луком и сметаной, посолите.',
      'Наполните лодочки начинкой.',
      'Запекайте при 190 °C 25 минут, посыпьте сыром и ещё 5 минут.',
    ],
  },
  {
    id: 'cottage-berries', title: 'Творог со сметаной и ягодами', emoji: '🥣', slot: 'snack',
    time: 5, kcal100: 130, p100: 11, f100: 5, c100: 10, baseGrams: 550,
    tags: ['быстро', 'детское', 'вегетарианское'],
    ingredients: [
      { productId: 'cottage', grams: 300 }, { productId: 'sourcream', grams: 80 },
      { productId: 'berries', grams: 150 }, { productId: 'honey', grams: 20 },
    ],
    steps: [
      'Творог разомните со сметаной до кремовой текстуры.',
      'Добавьте ягоды и мёд.',
      'Перемешайте и подавайте сразу.',
    ],
  },
  {
    id: 'kefir-smoothie', title: 'Кефирный смузи с бананом', emoji: '🥤', slot: 'snack',
    time: 5, kcal100: 75, p100: 2.5, f100: 1.5, c100: 13, baseGrams: 630,
    tags: ['быстро', 'детское', 'вегетарианское'],
    ingredients: [
      { productId: 'kefir', grams: 400 }, { productId: 'banana', grams: 200 },
      { productId: 'oats', grams: 30 },
    ],
    steps: [
      'Банан очистите и поломайте на кусочки.',
      'Сложите все ингредиенты в блендер.',
      'Взбейте 40 секунд до однородности и подавайте сразу.',
    ],
  },
  {
    id: 'carrot-hummus', title: 'Морковные палочки с хумусом', emoji: '🥕', slot: 'snack',
    time: 15, kcal100: 120, p100: 4, f100: 6, c100: 13, baseGrams: 600,
    tags: ['вегетарианское', 'фитнес'],
    ingredients: [
      { productId: 'carrot', grams: 300 }, { productId: 'chickpea', grams: 200 },
      { productId: 'lemon', grams: 40 }, { productId: 'oil', grams: 30 },
      { productId: 'garlic', grams: 5 },
    ],
    steps: [
      'Нут отварите до мягкости (или возьмите готовый).',
      'Пробейте нут с маслом, лимонным соком, чесноком и солью в крем.',
      'Морковь нарежьте палочками.',
      'Подавайте хумус с морковными палочками.',
    ],
  },
  {
    id: 'apple-chips', title: 'Яблочные чипсы', emoji: '🍎', slot: 'snack',
    time: 120, kcal100: 250, p100: 1, f100: 0, c100: 60, baseGrams: 200,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'apple', grams: 400 },
    ],
    steps: [
      'Яблоки нарежьте тонкими слайсами 2–3 мм, удалите сердцевину.',
      'Выложите в один слой на пергамент.',
      'Сушите при 90–100 °C 1,5–2 часа с приоткрытой дверцей.',
      'Остудите — чипсы станут хрустящими.',
    ],
  },
  {
    id: 'banana-icecream', title: 'Банановое мороженое', emoji: '🍦', slot: 'snack',
    time: 10, kcal100: 85, p100: 1.5, f100: 0.5, c100: 19, baseGrams: 600,
    tags: ['детское', 'быстро', 'вегетарианское'],
    ingredients: [
      { productId: 'banana', grams: 400 }, { productId: 'berries', grams: 100 },
      { productId: 'yogurt', grams: 100 },
    ],
    steps: [
      'Бананы заранее заморозьте кусочками (4 часа).',
      'Пробейте замороженные бананы с йогуртом в блендере до кремовой текстуры.',
      'Вмешайте ягоды.',
      'Подавайте сразу как мягкое мороженое или подморозьте 30 минут.',
    ],
  },
  {
    id: 'veg-sticks', title: 'Овощные палочки с йогуртовым соусом', emoji: '🥒', slot: 'snack',
    time: 10, kcal100: 55, p100: 2.5, f100: 1.5, c100: 8, baseGrams: 750,
    tags: ['фитнес', 'быстро', 'вегетарианское'],
    ingredients: [
      { productId: 'cucumber', grams: 200 }, { productId: 'carrot', grams: 200 },
      { productId: 'pepper', grams: 150 }, { productId: 'yogurt', grams: 200 },
      { productId: 'herbs', grams: 10 }, { productId: 'garlic', grams: 5 },
    ],
    steps: [
      'Овощи нарежьте длинными палочками.',
      'Йогурт смешайте с измельчённой зеленью, чесноком и солью.',
      'Подавайте палочки с соусом.',
    ],
  },
  {
    id: 'baked-pumpkin', title: 'Запечённая тыква с мёдом и орехами', emoji: '🍯', slot: 'snack',
    time: 30, kcal100: 85, p100: 1, f100: 2.5, c100: 15, baseGrams: 550,
    tags: ['детское', 'вегетарианское'],
    ingredients: [
      { productId: 'pumpkin', grams: 500 }, { productId: 'honey', grams: 30 },
      { productId: 'walnut', grams: 20 }, { productId: 'butter', grams: 10 },
    ],
    steps: [
      'Тыкву нарежьте кубиком и выложите в форму.',
      'Сбрызните растопленным маслом.',
      'Запекайте при 180 °C 20 минут до мягкости.',
      'Полейте мёдом и посыпьте орехами.',
    ],
  },
  {
    id: 'fruit-salad', title: 'Фруктовый салат с йогуртом', emoji: '🍓', slot: 'snack',
    time: 10, kcal100: 75, p100: 1.5, f100: 0.5, c100: 16, baseGrams: 600,
    tags: ['детское', 'быстро', 'вегетарианское'],
    ingredients: [
      { productId: 'apple', grams: 200 }, { productId: 'banana', grams: 150 },
      { productId: 'berries', grams: 100 }, { productId: 'yogurt', grams: 150 },
      { productId: 'honey', grams: 15 },
    ],
    steps: [
      'Яблоко нарежьте кубиком, банан — кружочками.',
      'Смешайте с ягодами.',
      'Заправьте йогуртом и мёдом, перемешайте аккуратно.',
    ],
  },
];

/*
 * ЕДИНАЯ КАЛОРИЙНОСТЬ. Ручные значения kcal100/БЖУ в карточках выше — только
 * первоначальные наброски; здесь они пересчитываются из ингредиентов по
 * справочнику БЖУ продуктов (4·Б + 9·Ж + 4·У). Так цифры на карточке, в шите
 * блюда, в порциях и в корзине всегда совпадают между собой.
 * Выход блюда (baseGrams) не может быть меньше суммы сырых ингредиентов —
 * для супов сохраняем заявленный (больший) выход с учётом воды.
 */
const SOUP_RE = /суп|щи|борщ|уха|рассольник|солянка|окрошка|свекольник/i;
const SALAD_RE = /салат|винегрет/i;
for (const r of RECIPES) {
  const raw = r.ingredients.reduce((a, i) => a + i.grams, 0);
  const n = nutritionFromIngredients(r.ingredients, Math.max(r.baseGrams, raw));
  r.kcal100 = n.kcal100; r.p100 = n.p100; r.f100 = n.f100; r.c100 = n.c100; r.baseGrams = n.totalGrams;
  if (SOUP_RE.test(r.title)) r.tags.push('суп');
  else if (SALAD_RE.test(r.title)) r.tags.push('салат');
  else if (r.slot === 'lunch' || r.slot === 'dinner') r.tags.push('горячее');
}

/** Авторские рецепты (68) + сгенерированный каталог (1820, все составные комбинации — P0.1) = полный каталог блюд. */
export const ALL_RECIPES: Recipe[] = [...RECIPES, ...CATALOG];
const RECIPE_INDEX = new Map(ALL_RECIPES.map((r) => [r.id, r]));

export const recipeById = (id: string): Recipe | undefined => RECIPE_INDEX.get(id);
export const allRecipeById = (id: string | null | undefined): Recipe | null =>
  id ? RECIPE_INDEX.get(id) ?? null : null;
