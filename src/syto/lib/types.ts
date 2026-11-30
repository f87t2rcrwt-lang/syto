export type Sex = 'f' | 'm';
export type Goal = 'lose' | 'keep' | 'gain';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface Member {
  id: string;
  name: string;
  emoji: string;
  sex: Sex;
  age: number;
  weight: number; // кг
  height: number; // см
  activity: number; // коэффициент
  goal: Goal;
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

export interface Store {
  id: string;
  name: string;
  emoji: string;
  kind: 'ООО' | 'ИП' | 'Сеть';
  factor: number; // множитель цены
  freshFactor: number;
  delivery: number;
  freeFrom: number;
  cashback: number; // % кэшбэка в баланс (фондируется комиссией магазина)
  commission: number; // % комиссия платформы
  slots: string[];
  eta: string;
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

export interface PlannedMeal {
  recipeId: string;
  slot: MealSlot;
  gramsByMember: Record<string, number>;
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
}

export interface Tx {
  id: string;
  date: string;
  label: string;
  amount: number; // ₽, + или −
  kind: 'cashback' | 'topup' | 'payment' | 'referral';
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
