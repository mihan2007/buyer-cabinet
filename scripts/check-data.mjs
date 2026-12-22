// Проверка данных: суммы позиций и итог из задания (131 786,00 ₽).
import { readFileSync } from 'node:fs';
const o = JSON.parse(readFileSync(new URL('../data/order.json', import.meta.url), 'utf8'));
let sum = 0, bad = 0;
for (const it of o.items) {
  if (it.status !== 'matched') continue;
  if (it.quantity * it.unitPriceKopecks !== it.lineTotalKopecks) { console.error('Ошибка суммы в позиции', it.id); bad++; }
  sum += it.lineTotalKopecks;
}
const matched = o.items.filter((i) => i.status === 'matched').length;
console.log(`Подобрано ${matched}/${o.items.length}, сумма ${sum / 100} ₽`);
if (sum !== o.totalKopecks || matched !== o.processedCount || o.items.length !== o.totalCount) bad++;
process.exit(bad ? 1 : 0);
