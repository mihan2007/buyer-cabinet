// Вшивает готовый HTML страницы (состояние по умолчанию) в index.html между маркерами.
// Зачем: страница читается без JavaScript (поисковики, агенты-проверяющие, медленные устройства),
// а скрипт затем «оживляет» её. `--check` — только проверить, что index.html актуален.
import { readFileSync, writeFileSync } from 'node:fs';
import { renderPage } from '../js/render.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const html = renderPage(read('../data/order.json'), read('../data/demo-item-10.json'));

const file = new URL('../index.html', import.meta.url);
const src = readFileSync(file, 'utf8');
const re = /(<!--prerender:start-->)[\s\S]*?(<!--prerender:end-->)/;
if (!re.test(src)) throw new Error('В index.html нет маркеров prerender');
const out = src.replace(re, `$1${html}\n  $2`);

if (process.argv.includes('--check')) {
  if (out !== src) { console.error('index.html устарел: выполните npm run build'); process.exit(1); }
  console.log('index.html актуален');
} else {
  writeFileSync(file, out);
  console.log('index.html обновлён');
}
