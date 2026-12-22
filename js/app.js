import { STEPS, STATES, PAYMENT, stateById } from './states.js';
import { rub, esc, plural } from './format.js';

const root = document.getElementById('app');
const DEFAULT_STATE = 'partial'; // состояние из учебной заявки: 9 из 10

async function loadJson(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

/** Строит позиции для выбранного демо-состояния. */
function buildItems(order, demoItem10, state) {
  return order.items.map((it, i) => {
    if (i >= state.matchedCount) {
      return { id: it.id, clientName: it.clientName, quantity: it.quantity, unit: it.unit, status: 'pending' };
    }
    return it.status === 'matched' ? it : { ...it, ...demoItem10 };
  });
}

function sumKopecks(items) {
  return items.reduce((s, it) => s + (it.status === 'matched' ? it.lineTotalKopecks : 0), 0);
}

/* ---------- блоки ---------- */

function renderHeader(order, state) {
  const pay = PAYMENT[state.payment];
  const p = order.payer;
  return `
  <section class="card hero" aria-labelledby="order-title">
    <div class="hero__top">
      <div>
        <p class="eyebrow">Ваша заявка</p>
        <h1 id="order-title">№ ${esc(order.number)}</h1>
      </div>
      <div class="badges" aria-label="Состояние заявки">
        <span class="badge badge--status" data-step="${state.step}"><span class="badge__k">Обработка</span>${esc(state.title)}</span>
        <span class="badge badge--${pay.tone}"><span class="badge__k">Оплата</span>${pay.label}</span>
      </div>
    </div>
    <dl class="payer">
      <div><dt>Плательщик</dt><dd>${esc(p.name)}</dd></div>
      <div><dt>ИНН / КПП</dt><dd>${esc(p.inn)} / ${esc(p.kpp)}</dd></div>
      <div><dt>Адрес</dt><dd>${esc(p.address)}</dd></div>
      <div><dt>Email</dt><dd>${esc(p.email)}</dd></div>
    </dl>
    <p class="fictional">${esc(p.note)}</p>
  </section>`;
}

function renderStepper(state) {
  const items = STEPS.map((s, i) => {
    const cls = i < state.step ? 'done' : i === state.step ? 'current' : 'todo';
    const label = cls === 'done' ? 'пройден' : cls === 'current' ? 'текущий этап' : 'впереди';
    return `
    <li class="step step--${cls}" ${cls === 'current' ? 'aria-current="step"' : ''}>
      <span class="step__dot" aria-hidden="true">${cls === 'done' ? '✓' : i + 1}</span>
      <span class="step__text"><strong>${esc(s.title)}</strong><small>${esc(s.hint)}</small><span class="sr-only">, ${label}</span></span>
    </li>`;
  }).join('');
  return `<section class="card" aria-label="Этапы обработки заявки"><ol class="stepper">${items}</ol></section>`;
}

function renderStatusPanel(state) {
  const a = state.action;
  const actionTitle = { none: 'Действий не требуется', optional: 'Можно сделать сейчас', required: 'Требуется ваше действие' }[a.level];
  return `
  <section class="card panel" aria-label="Что происходит с заявкой">
    <div class="panel__col">
      <h2>Что сейчас</h2>
      <p>${esc(state.now)}</p>
      ${state.eta ? `<p class="muted">${esc(state.eta)}</p>` : ''}
    </div>
    <div class="panel__col">
      <h2>Что дальше</h2>
      <p>${esc(state.next)}</p>
    </div>
    <div class="panel__col action action--${a.level}">
      <h2>${actionTitle}</h2>
      <p>${esc(a.text)}</p>
    </div>
  </section>`;
}

function renderTotals(order, state, items) {
  const total = sumKopecks(items);
  const matched = items.filter((i) => i.status === 'matched').length;
  const all = items.length;
  const pending = all - matched;
  const complete = pending === 0;

  let label, value, note, cls = '';
  if (matched === 0) {
    label = 'Итого';
    value = '—';
    note = 'Цены появятся после подбора товаров. Сейчас сумма не определена — это не ноль.';
    cls = 'totals--empty';
  } else if (!complete) {
    label = state.invoice ? `Итого по ${matched} из ${all} позиций` : `Предварительно по ${matched} из ${all} позиций`;
    value = rub(total);
    const ids = items.filter((i) => i.status === 'pending').map((i) => i.id).join(', ');
    note = `Без ${pending === 1 ? 'позиции' : 'позиций'} ${ids}: ${pending === 1 ? 'она ожидает' : 'они ожидают'} подбора. Окончательная сумма станет известна после подбора и может измениться.`;
    cls = 'totals--partial';
  } else {
    label = `Итого по всем ${all} позициям`;
    value = rub(total);
    note = 'Все позиции оценены, сумма окончательная.';
    cls = 'totals--final';
  }

  return `
  <aside class="card totals ${cls}" aria-label="Итог">
    <div>
      <p class="totals__label">${label}</p>
      <p class="totals__value">${value}</p>
    </div>
    <p class="totals__note">${esc(note)}</p>
    <div class="progress" role="img" aria-label="Подобрано ${matched} из ${all}">
      <div class="progress__bar"><span style="width:${(matched / all) * 100}%"></span></div>
      <span class="progress__text">Подобрано ${matched} из ${all}</span>
    </div>
    ${renderInvoice(order, state, complete)}
  </aside>`;
}

function renderInvoice(order, state, complete) {
  const inv = order.invoice;
  if (!state.invoice) {
    return `
    <div class="invoice invoice--off">
      <button class="btn" disabled aria-describedby="inv-hint">Скачать счёт (PDF)</button>
      <p id="inv-hint" class="muted">Счёт появится, когда предложение будет сформировано.</p>
    </div>`;
  }
  const scope = complete ? '' : 'Счёт выставлен на подобранные позиции (9 из 10). ';
  return `
  <div class="invoice">
    <a class="btn btn--primary" href="${esc(inv.url)}" download="${esc(inv.filename)}" id="download-invoice">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"/></svg>
      Скачать счёт (PDF)
    </a>
    <p class="muted">${esc(inv.number)} · ${scope}${esc(inv.note)}</p>
  </div>`;
}

function renderRow(it) {
  if (it.status === 'pending') {
    return `
    <tr role="row" class="row row--pending">
      <td role="cell" class="c-n" data-label="№">${it.id}</td>
      <td role="cell" class="c-client" data-label="Вы заказали">${esc(it.clientName)}</td>
      <td role="cell" class="c-supplier" data-label="Предлагаем">
        <span class="chip chip--pending">Ожидает подбора</span>
        <span class="muted">Товар ещё подбирается — цена и срок пока не определены.</span>
      </td>
      <td role="cell" class="c-qty" data-label="Кол-во">${it.quantity}&nbsp;${esc(it.unit)}</td>
      <td role="cell" class="c-price" data-label="Цена"><span class="na">пока нет</span></td>
      <td role="cell" class="c-sum" data-label="Сумма"><span class="na">не рассчитана</span></td>
      <td role="cell" class="c-eta" data-label="Отгрузка"><span class="na">уточняется</span></td>
    </tr>`;
  }
  return `
  <tr role="row" class="row">
    <td role="cell" class="c-n" data-label="№">${it.id}</td>
    <td role="cell" class="c-client" data-label="Вы заказали">${esc(it.clientName)}</td>
    <td role="cell" class="c-supplier" data-label="Предлагаем">
      <span class="arrow" aria-hidden="true">→</span>
      <span class="supplier-name">${esc(it.supplierName)}</span>
      <span class="sku">Артикул ${esc(it.supplierSku)}</span>
    </td>
    <td role="cell" class="c-qty" data-label="Кол-во">${it.quantity}&nbsp;${esc(it.unit)}</td>
    <td role="cell" class="c-price" data-label="Цена за ${esc(it.unit)}">${rub(it.unitPriceKopecks)}</td>
    <td role="cell" class="c-sum" data-label="Сумма"><strong>${rub(it.lineTotalKopecks)}</strong></td>
    <td role="cell" class="c-eta" data-label="Отгрузка">${esc(it.shippingEta ?? 'уточняется')}</td>
  </tr>`;
}

/** [1,2,3,5] -> «1–3, 5» */
function compactIds(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i++) {
    let j = i;
    while (j + 1 < ids.length && ids[j + 1] === ids[j] + 1) j++;
    out.push(j - i >= 2 ? `${ids[i]}–${ids[j]}` : ids.slice(i, j + 1).join(', '));
    i = j;
  }
  return out.join(', ');
}

/** Сводка сроков: «2-3 рабочих дня … — поз. 1–7; … 5-7 … — поз. 8–9; по поз. 10 уточняется». */
function renderShipSummary(items) {
  const groups = new Map();
  for (const it of items) {
    if (it.status === 'matched' && it.shippingEta) groups.set(it.shippingEta, [...(groups.get(it.shippingEta) ?? []), it.id]);
  }
  const pending = items.filter((i) => i.status === 'pending' || !i.shippingEta).map((i) => i.id);
  if (!groups.size) return '';
  const parts = [...groups].map(([eta, ids]) => `<strong>${esc(eta)}</strong> — поз. ${compactIds(ids)}`);
  if (pending.length) parts.push(`по поз. ${compactIds(pending)} срок уточняется`);
  return `<p class="ship">Сроки отгрузки: ${parts.join('; ')}.</p>`;
}

function renderItems(items) {
  const matched = items.filter((i) => i.status === 'matched').length;
  // role-атрибуты сохраняют семантику таблицы, когда на телефоне она перестраивается в карточки (display:block)
  const th = (t) => `<th role="columnheader">${t}</th>`;
  return `
  <section class="card items" aria-labelledby="items-title">
    <div class="items__head">
      <h2 id="items-title">Товарные позиции</h2>
      <p class="muted">${matched} ${plural(matched, 'позиция подобрана', 'позиции подобраны', 'позиций подобрано')} из ${items.length}</p>
    </div>
    ${renderShipSummary(items)}
    <div class="table-wrap">
      <table class="table" role="table" aria-labelledby="items-title">
        <thead role="rowgroup">
          <tr role="row">${['№', 'Вы заказали', 'Предлагаем', 'Кол-во', 'Цена', 'Сумма', 'Отгрузка'].map(th).join('')}</tr>
        </thead>
        <tbody role="rowgroup">${items.map(renderRow).join('')}</tbody>
      </table>
    </div>
  </section>`;
}

function renderDemoBar(current) {
  const opts = STATES.map(
    (s) => `<button type="button" class="seg__btn" data-state="${s.id}" aria-pressed="${s.id === current}">${esc(s.tab)}</button>`
  ).join('');
  return `
  <div class="demobar" role="region" aria-label="Демонстрация состояний">
    <span class="demobar__label">Демо: состояние заявки</span>
    <div class="seg">${opts}</div>
  </div>`;
}

/* ---------- запуск ---------- */

function currentStateId() {
  const q = new URLSearchParams(location.search).get('state');
  return stateById(q ?? DEFAULT_STATE).id;
}

function render(order, demoItem10) {
  const state = stateById(currentStateId());
  const items = buildItems(order, demoItem10, state);

  // Контроль: исходное состояние должно давать итог из задания.
  if (state.id === 'partial' && sumKopecks(items) !== order.totalKopecks) {
    console.warn('Сумма позиций не совпала с order.totalKopecks', sumKopecks(items), order.totalKopecks);
  }

  root.innerHTML = `
    ${renderDemoBar(state.id)}
    <main class="wrap">
      ${renderHeader(order, state)}
      ${renderStepper(state)}
      ${renderStatusPanel(state)}
      <div class="layout">
        ${renderTotals(order, state, items)}
        ${renderItems(items)}
      </div>
      <footer class="foot">Учебный прототип. Все реквизиты и документы вымышленные; счёт не предназначен для оплаты.</footer>
    </main>`;
}

async function init() {
  try {
    const [order, demoItem10] = await Promise.all([loadJson('data/order.json'), loadJson('data/demo-item-10.json')]);
    render(order, demoItem10);

    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-state]');
      if (!btn) return;
      const url = new URL(location.href);
      url.searchParams.set('state', btn.dataset.state);
      history.pushState({}, '', url);
      render(order, demoItem10);
      root.querySelector(`[data-state="${btn.dataset.state}"]`)?.focus();
    });
    addEventListener('popstate', () => render(order, demoItem10));
  } catch (err) {
    root.innerHTML = `<main class="wrap"><div class="card"><h1>Не удалось загрузить заявку</h1><p class="muted">${esc(err.message)}. Откройте сайт через HTTP-сервер (npm start), а не как файл.</p></div></main>`;
  }
}

init();
