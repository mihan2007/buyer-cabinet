import { stateById } from './states.js';
import { esc } from './format.js';
import { DEFAULT_STATE, buildItems, sumKopecks, renderPage } from './render.js';

const root = document.getElementById('app');

async function loadJson(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

function currentStateId() {
  const q = new URLSearchParams(location.search).get('state');
  return stateById(q ?? DEFAULT_STATE).id;
}

function render(order, demoItem10) {
  const id = currentStateId();
  // Контроль: исходное состояние должно давать итог из задания.
  if (id === 'partial') {
    const sum = sumKopecks(buildItems(order, demoItem10, stateById(id)));
    if (sum !== order.totalKopecks) console.warn('Сумма позиций не совпала с order.totalKopecks', sum, order.totalKopecks);
  }
  root.innerHTML = renderPage(order, demoItem10, id);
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
    // Предрендеренная страница остаётся на месте; сообщаем об ошибке поверх неё.
    root.insertAdjacentHTML('afterbegin', `<p class="loaderr" role="alert">Интерактивность недоступна: ${esc(err.message)}. Откройте сайт через HTTP-сервер (npm start).</p>`);
  }
}

init();
