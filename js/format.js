const nf = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Копейки -> «131 786,00 ₽». Вычисления только в целых копейках.
 * Пробелы обычные (не NBSP), чтобы сумму находили поиск и скринридеры/агенты;
 * от переноса строки защищает обёртка .nw (white-space: nowrap).
 */
export function rub(kopecks) {
  const s = nf.format(kopecks / 100).replace(/[  ]/g, ' ');
  return `<span class="nw">${s} ₽</span>`;
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** «9 позиций», «1 позиция» */
export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
