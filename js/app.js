/**
 * Точка входа в браузере: «оживляет» предрендеренную страницу.
 *
 * Что делает:
 *  1) загружает data/*.json;
 *  2) выбирает демо-состояние из ?state= (по умолчанию «частично»);
 *  3) перерисовывает страницу и обрабатывает переключатель состояний (с историей браузера: «назад» работает);
 *  4) если данные не загрузились, страница из index.html остаётся на месте — только предупреждение сверху.
 *
 * Вся разметка строится в render.js; здесь нет ни HTML, ни бизнес-логики.
 */
import { stateById } from './states.js';
import { esc } from './format.js';
import { DEFAULT_STATE, buildItems, sumKopecks, renderPage } from './render.js';

const root = document.getElementById('app');

/** Загружает JSON; при HTTP-ошибке бросает понятное исключение с путём к файлу. */
async function loadJson(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

/** id состояния из адресной строки; неизвестное значение безопасно превращается в состояние по умолчанию. */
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

/**
 * Обработчики вешаются СРАЗУ, ещё до загрузки данных: предрендеренные кнопки видны мгновенно,
 * и клик в первые сотни миллисекунд не должен пропадать. Перерисовка дожидается данных.
 */
function init() {
  const data = Promise.all([loadJson('data/order.json'), loadJson('data/demo-item-10.json')]);
  const draw = () => data.then(([order, demoItem10]) => render(order, demoItem10)).catch(() => {}); // ошибку загрузки уже показывает блок ниже

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-state]');
    if (!btn) return;
    const url = new URL(location.href);
    url.searchParams.set('state', btn.dataset.state);
    history.pushState({}, '', url);
    draw().then(() => root.querySelector(`[data-state="${btn.dataset.state}"]`)?.focus());
  });
  addEventListener('popstate', draw);

  data.then(([order, demoItem10]) => render(order, demoItem10)).catch((err) => {
    // Предрендеренная страница остаётся на месте; сообщаем об ошибке поверх неё.
    root.insertAdjacentHTML('afterbegin', `<p class="loaderr" role="alert">Интерактивность недоступна: ${esc(err.message)}. Откройте сайт через HTTP-сервер (npm start).</p>`);
  });
}

init();
