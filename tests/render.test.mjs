// Юнит-тесты рендера и данных. Запуск: npm run test:unit (встроенный node:test, без зависимостей).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderPage, buildItems, sumKopecks } from '../js/render.js';
import { STATES, stateById } from '../js/states.js';
import { rub } from '../js/format.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const order = read('../data/order.json');
const demo10 = read('../data/demo-item-10.json');
const page = (id) => renderPage(order, demo10, id);
const count = (html, re) => (html.match(re) ?? []).length;

test('данные: сумма каждой позиции = цена × количество, итог = 131 786,00 ₽', () => {
  for (const it of order.items.filter((i) => i.status === 'matched')) {
    assert.equal(it.quantity * it.unitPriceKopecks, it.lineTotalKopecks, `позиция ${it.id}`);
  }
  assert.equal(sumKopecks(order.items), order.totalKopecks);
  assert.equal(order.totalKopecks, 13178600);
});

test('деньги: формат с обычными пробелами, чтобы сумму находил поиск', () => {
  assert.match(rub(13178600), /131 786,00 ₽/);
  assert.doesNotMatch(rub(13178600), /[  ]/);
});

test('«частично» (по умолчанию): 9 из 10, итог 131 786,00 ₽, позиция 10 без цены', () => {
  const html = page();
  assert.match(html, /131 786,00 ₽/);
  assert.match(html, /Итого по 9 из 10 позиций/);
  assert.match(html, /может измениться/);
  assert.equal(count(html, /row--pending/g), 1);
  assert.match(html, /Ожидает подбора/);
  assert.match(html, /пока нет/);
  // неподобранная позиция не должна выглядеть бесплатной
  const pending = html.slice(html.indexOf('row--pending'));
  assert.doesNotMatch(pending.slice(0, pending.indexOf('</tr>')), /0,00|NaN|undefined|null/);
});

test('сводка сроков: группы позиций и «уточняется» для неподобранной', () => {
  const html = page('partial');
  assert.match(html, /поз\. 1–7/);
  assert.match(html, /поз\. 8, 9/);
  assert.match(html, /по поз\. 10 срок уточняется/);
});

test('«принята»: суммы нет (прочерк), счёт недоступен, все 10 позиций ожидают', () => {
  const html = page('received');
  assert.match(html, /totals__value">—</);
  assert.match(html, /это не ноль/);
  assert.doesNotMatch(html, /download-invoice/);
  assert.match(html, /<button class="btn" disabled/);
  assert.equal(count(html, /row--pending/g), 10);
});

test('«идёт подбор»: сумма предварительная, счёта ещё нет', () => {
  const html = page('matching');
  assert.match(html, /Предварительно по 5 из 10 позиций/);
  assert.doesNotMatch(html, /download-invoice/);
});

test('«всё подобрано»: итог окончательный 138 346,00 ₽, нужно действие', () => {
  const html = page('ready');
  assert.match(html, /138 346,00 ₽/);
  assert.match(html, /сумма окончательная/);
  assert.equal(count(html, /row--pending/g), 0);
  assert.match(html, /action--required/);
  assert.doesNotMatch(html, /Счёт выставлен на подобранные позиции/);
});

test('счёт — настоящая ссылка на PDF с атрибутом download', () => {
  for (const id of ['partial', 'ready', 'shipping']) {
    assert.match(page(id), /<a class="btn btn--primary" href="assets\/invoice-demo\.pdf" download="invoice-demo\.pdf"/, id);
  }
});

test('обработка и оплата — разные оси: «Оплачен» только в последнем состоянии', () => {
  for (const s of STATES) {
    const paid = /badge--ok"><span class="badge__k">Оплата<\/span>Оплачен/.test(page(s.id));
    assert.equal(paid, s.id === 'shipping', s.id);
  }
});

test('позиции демо-состояний подбираются по порядку, итоги сходятся', () => {
  for (const s of STATES) {
    const items = buildItems(order, demo10, s);
    assert.equal(items.filter((i) => i.status === 'matched').length, s.matchedCount, s.id);
  }
  assert.equal(sumKopecks(buildItems(order, demo10, stateById('partial'))), order.totalKopecks);
  assert.equal(sumKopecks(buildItems(order, demo10, stateById('ready'))), order.totalKopecks + demo10.lineTotalKopecks);
});

test('неизвестное состояние безопасно заменяется состоянием по умолчанию', () => {
  assert.equal(page('нет-такого'), page('partial'));
});

test('экранирование: HTML из данных не попадает в разметку', () => {
  const evil = structuredClone(order);
  evil.items[0].clientName = '<img src=x onerror=alert(1)>';
  evil.payer.name = '"><script>alert(1)</script>';
  const html = renderPage(evil, demo10, 'partial');
  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;img src=x/);
});
