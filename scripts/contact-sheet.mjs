// Контактный лист всех фото блюд для визуального аудита: .qwen/tmp/shots/contact.png
import { chromium } from 'playwright-core';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const which = process.argv[2] ?? 'contact';
let pageHtml, shot, count;
if (which === 'probe') {
  pageHtml = '/home/la6/Work/MAX/.qwen/tmp/probe.html';
  shot = '/home/la6/Work/MAX/.qwen/tmp/shots/probe.png';
  count = JSON.parse(readFileSync('/home/la6/Work/MAX/.qwen/tmp/probe/index.json', 'utf8')).length;
} else {
  const DIR = '/home/la6/Work/MAX/public/dishes/';
  const ids = readdirSync(DIR).filter((f) => f.endsWith('.jpg')).map((f) => f.replace('.jpg', '')).sort();
  const html = `<body style="margin:0;background:#fff;font:12px sans-serif">
<div style="display:grid;grid-template-columns:repeat(6,170px);gap:6px;padding:6px">
${ids.map((id) => `<div><img src="file://${DIR}${id}.jpg" style="width:170px;height:170px;object-fit:cover;display:block"><div style="padding:2px 0 6px">${id}</div></div>`).join('')}
</div></body>`;
  pageHtml = '/home/la6/Work/MAX/.qwen/tmp/contact.html';
  writeFileSync(pageHtml, html);
  shot = '/home/la6/Work/MAX/.qwen/tmp/shots/contact.png';
  count = ids.length;
}

const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox', '--allow-file-access-from-files'],
});
const page = await browser.newPage({ viewport: { width: 1060, height: 900 } });
await page.goto('file://' + pageHtml);
await page.waitForTimeout(2500);
await page.screenshot({ path: shot, fullPage: true });
await browser.close();
console.log(which.toUpperCase(), count);