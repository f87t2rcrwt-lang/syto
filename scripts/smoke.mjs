import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const DIR = new URL('../.qwen/tmp/shots/', import.meta.url).pathname;
mkdirSync(DIR, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--no-sandbox'],
});
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

const shot = (name) => page.screenshot({ path: DIR + name + '.png' });
const tab = (label) => page.locator('.tabbar .tab', { hasText: label }).click();

// 0. Онбординг (чистое хранилище)
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await shot('00-welcome');
await page.getByRole('button', { name: 'Пропустить' }).click();
await page.waitForTimeout(600);

// 1. Сегодня
await shot('01-today');

// 2. Семья
await page.locator('.hero-family').click();
await page.waitForTimeout(500);
await shot('02-family');
await page.locator('.family-card').first().click();
await page.waitForTimeout(400);
await shot('03-member-edit');
await page.locator('.sheet-head .icon-btn').click();
await page.waitForTimeout(300);
await page.locator('.sheet-head .icon-btn').click();
await page.waitForTimeout(300);

// 3. Неделя
await tab('Неделя');
await page.waitForTimeout(500);
await shot('04-week');
await page.locator('.swap-btn').first().click();
await page.waitForTimeout(400);
await shot('05-swap');
await page.locator('.sheet-head .icon-btn').click();
await page.waitForTimeout(300);

// 4. Рецепты
await tab('Рецепты');
await page.waitForTimeout(400);
await shot('06-recipes');
await page.getByRole('button', { name: 'Обеды', exact: true }).click();
await page.waitForTimeout(400);
await shot('06b-lunch');
await page.locator('.recipe-card').first().click();
await page.waitForTimeout(400);
await shot('07-recipe-detail');
if (await page.getByRole('button', { name: /Перемешать/ }).count()) errors.push('кнопка Перемешать всё ещё есть');
await page.locator('.sheet .dv-chip').first().click();
await page.waitForTimeout(200);
const cap = await page.locator('.dishvisual-caption').textContent();
if (!/ккал/.test(cap) || !/г/.test(cap)) errors.push('в подсказке нет веса/калорий: ' + cap);
await shot('07b-dishvisual');
// сцены и таймеры под каждым шагом
const scenes = await page.locator('.stepscene').count();
const timers = await page.locator('.steptimer').count();
if (scenes < 3 || timers < 3) errors.push(`мало сцен/таймеров: ${scenes}/${timers}`);
const t0 = await page.locator('.st-time').first().textContent();
await page.locator('.st-play').first().click();
await page.waitForTimeout(1600);
const t1 = await page.locator('.st-time').first().textContent();
if (t0 === t1) errors.push(`таймер не идёт: ${t0} -> ${t1}`);
await shot('07c-steps');
await page.locator('.step-num').first().click();
await page.waitForTimeout(200);
await page.locator('.sheet-head .icon-btn').click();
await page.waitForTimeout(300);

// 5. Корзина из меню → маркет
await tab('Сегодня');
await page.waitForTimeout(300);
await page.locator('.hero-cta').click();
await page.waitForTimeout(600);
await shot('08-market');

// 6. Оформление и оплата
await page.locator('.checkout-bar .btn').click();
await page.waitForTimeout(400);
await shot('09-checkout');
await page.getByRole('button', { name: /Оплатить через СБП/ }).click();
await page.waitForTimeout(600);
await shot('10-success');
await page.getByRole('button', { name: 'К заказам' }).click();
await page.waitForTimeout(500);
await shot('11-cabinet');

// 7. Клиентский кабинет: без бизнес-инфы, вход для партнёров внизу
await shot('11b-client-cabinet');
await page.locator('.entry-card').click();
await page.waitForTimeout(400);

// 8. Заявка ИП → кабинет магазина
const inputs = page.locator('.partner-form input');
await inputs.nth(0).fill('Ферма у дома');
await inputs.nth(1).fill('123456789012');
await inputs.nth(2).fill('123456789012345');
await inputs.nth(3).fill('+79001234567');
await page.getByRole('button', { name: /Отправить заявку/ }).click();
await page.waitForTimeout(400);
await shot('12-partner-review');
await page.getByRole('button', { name: 'Проверить статус' }).click();
await page.waitForTimeout(600);
await shot('13-store-cabinet');
await page.getByRole('button', { name: 'Режим клиента' }).click();
await page.waitForTimeout(400);

// 9. Заявка блогера → кабинет блогера
await page.locator('.entry-card').click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'Я блогер' }).click();
await page.waitForTimeout(300);
await page.locator('.partner-form').getByRole('button', { name: 'ООО', exact: true }).click();
await page.waitForTimeout(300);
const bInputs = page.locator('.partner-form input');
await bInputs.nth(0).fill('Фуд Медиа Групп');
await bInputs.nth(1).fill('1234567890');
await bInputs.nth(2).fill('1234567890123');
await bInputs.nth(3).fill('25000');
await bInputs.nth(4).fill('+79007654321');
await page.getByRole('button', { name: /Отправить заявку/ }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'Проверить статус' }).click();
await page.waitForTimeout(600);
await shot('14-blogger-cabinet');
await page.getByRole('button', { name: 'Режим клиента' }).click();
await page.waitForTimeout(400);

// 10. Кошелёк: пополнение
await page.getByRole('button', { name: 'Пополнить', exact: true }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /Пополнить через СБП/ }).click();
await page.waitForTimeout(400);
await shot('15-wallet');

// 11. Приглашение: баллы только за присоединение, не за отправку
const pts = async () => parseInt((await page.locator('.wallet-value').nth(1).textContent()).replace(/\D/g, ''), 10);
const before = await pts();
await page.getByRole('button', { name: /Пригласить/ }).click();
await page.waitForTimeout(500);
const afterShare = await pts();
await page.getByRole('button', { name: /Друг присоединился/ }).click();
await page.waitForTimeout(500);
const afterJoin = await pts();
if (afterShare !== before) errors.push(`баллы начислились за отправку: ${before} -> ${afterShare}`);
if (afterJoin !== before + 300) errors.push(`ожидалось +300 за присоединение: ${before} -> ${afterJoin}`);
console.log('POINTS:', { before, afterShare, afterJoin });
await shot('16-invites');

console.log('CONSOLE ERRORS:', errors.length ? errors : 'none');
await browser.close();
