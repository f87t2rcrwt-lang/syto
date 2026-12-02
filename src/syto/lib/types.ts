export type Sex = 'f' | 'm';
export type Goal = 'lose' | 'keep' | 'gain';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

/** Родственная роль в семье — для визуальной ясности профилей */
export type FamilyRole =
  | 'father'
  | 'mother'
  | 'son'
  | 'daughter'
  | 'brother'
  | 'sister'
  | 'grandfather'
  | 'grandmother'
  | 'other';

export interface Member {
  id: string;
  name: string;
  emoji: string; // резервный эмодзи-аватар
  photo?: string; // data URL загруженного фото
  role: FamilyRole; // кем приходится семье
  sex: Sex;
  age: number;
  weight: number; // кг
  height: number; // см
  activity: number; // коэффициент
  goal: Goal; // для детей принудительно 'keep' в логике расчёта
  dislikes: string[]; // теги продуктов
  allergies: string[];
}

export interface Product {
  id: string;
  name: string;
  emoji: string;
  unit: 'г' | 'мл';
  basePrice: number; // ₽ за 1000 г/мл, базовый рынок
  tags: string[];
  fresh?: boolean; // скоропорт — дешевле на рынке
}

/** Регион — определяет доступные магазины и ценообразование */
export interface Region {
  id: string;
  name: string;
  storeIds: string[]; // какие магазины работают в регионе
  priceFactor: number; // региональный множитель цен
}

export interface Store {
  id: string;
  name: string;
  emoji: string;
  kind: 'ООО' | 'ИП' | 'Сеть';
  factor: number; // множитель цены относительно базового рынка
  freshFactor: number;
  delivery: number;
  freeFrom: number;
  cashback: number; // % кэшбэка в баланс (фондируется комиссией магазина)
  commission: number; // % комиссия платформы
  slots: string[];
  eta: string;
  /** Демо-режим: реальные API/остатки не подключены — цены рассчитываются по формуле */
  demo: boolean;
}

export interface RecipeIngredient {
  productId: string;
  grams: number; // на базовую порцию
}

export interface Recipe {
  id: string;
  title: string;
  emoji: string;
  slot: MealSlot;
  time: number; // минут
  kcal100: number;
  p100: number;
  f100: number;
  c100: number;
  baseGrams: number; // вес базовой порции (на 2 взрослых)
  tags: string[]; // фитнес / детское / быстро / вегетарианское
  ingredients: RecipeIngredient[];
  steps: string[];
}

export interface CartItem {
  productId: string;
  grams: number;
}

/** Запланированный приём пищи. recipeId = null — слот не заполнен (нет безопасного рецепта). */
export interface PlannedMeal {
  recipeId: string | null;
  slot: MealSlot;
  gramsByMember: Record<string, number>;
  /** true, если подходящих рецептов не нашлось — показать пользователю, что слот пуст не случайно */
  empty?: boolean;
  /** Причина, по которой слот пуст (для понятной обратной связи) */
  emptyReason?: string;
}

export interface Order {
  id: string;
  date: string;
  storeId: string;
  items: CartItem[];
  itemsTotal: number;
  delivery: number;
  pointsSpent: number;
  paid: number;
  method: 'sbp' | 'card' | 'balance';
  cashback: number;
  pointsEarned: number;
  slot: string;
  status: string;
  /** true — заказ создан в демо-режиме, без реальной оплаты */
  demo: boolean;
}

export interface Tx {
  id: string;
  date: string;
  label: string;
  amount: number; // ₽, + или −
  kind: 'cashback' | 'topup' | 'payment' | 'referral';
  demo?: boolean;
}

export interface PartnerApp {
  id: string;
  role: 'store' | 'blogger';
  form: 'ИП' | 'ООО' | 'Самозанятый';
  name: string;
  inn: string;
  ogrn: string;
  tax: 'УСН' | 'ОСНО';
  nds: 'без НДС' | '10%' | '20%';
  plan: string;
  contact: string;
  status: 'review' | 'approved';
  date: string;
}

export type Role = 'client' | 'blogger' | 'store';

export interface Invite {
  id: string;
  code: string;
  date: string;
  status: 'pending' | 'joined';
}

export interface AppState {
  onboarded: boolean;
  role: Role;
  regionId: string; // выбранный регион пользователя
  invites: Invite[];
  members: Member[];
  weekSeed: number;
  swaps: Record<string, string>; // `${day}:${slot}` -> recipeId
  cart: CartItem[];
  storeId: string;
  balance: number;
  points: number;
  orders: Order[];
  txs: Tx[];
  partners: PartnerApp[];
  invited: number;
  doneSteps: Record<string, number[]>;
}
