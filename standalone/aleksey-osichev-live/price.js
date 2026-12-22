// Стоимость программы: пять точек фейдера. Безнал = сумма / 0,88.
{
  const NON_CASH = 0.88;
  const points = [
    { price: 100000, name: 'Импровизация', text: 'Музыканты знакомятся прямо на сцене и импровизируют. Без репетиций и подготовки.', rehearsals: 'Нет', arrangements: 'Нет, импровизация', lineup: 'Вокал, клавиши, гитара' },
    { price: 150000, name: 'Одна репетиция', text: 'Тот же состав, но программа пройдена вместе до выступления.', rehearsals: '1', arrangements: 'Нет, играем вживую', lineup: 'Вокал, клавиши, гитара' },
    { price: 200000, name: 'Уверенный живой звук', text: 'Две репетиции: вступления, переходы и концовки отработаны. Всё звучит чисто вживую.', rehearsals: '2', arrangements: 'Нет, играем вживую', lineup: 'Вокал, клавиши, гитара' },
    { price: 250000, name: 'Полный звук с плейбеком', text: 'Готовим аранжировки с плейбеком, где добавлены барабаны и бас. Алексей может сам сесть за рояль, тогда третьим берём живого барабанщика.', rehearsals: '2', arrangements: 'С плейбеком: барабаны и бас', lineup: 'Вокал, клавиши, гитара. Или вокал за роялем, гитара, барабаны' },
    { price: 300000, name: 'Своя программа', text: 'Ориентир — LAB Антона Беляева. Сильнейшие музыканты, аранжировщики и работа многих людей над каждой деталью.', rehearsals: '3', arrangements: 'Свои, под эту программу', lineup: 'Трое музыкантов на сцене, аранжировщики за кадром' }
  ];
  const $ = id => document.getElementById(id);
  const fader = $('price-range'), track = fader.parentElement, dots = $('price-points'), bn = $('price-bn');
  const last = points.length - 1;
  const at = i => `calc(22px + (100% - 44px) * ${i / last})`;
  const rub = n => Math.round(n).toLocaleString('ru-RU') + '\u00a0₽';
  let current = 2, nonCash = false;

  points.forEach((point, i) => {
    const tick = document.createElement('i');
    tick.style.left = at(i);
    track.prepend(tick);
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.textContent = i + 1;
    dot.setAttribute('aria-label', point.name);
    dot.addEventListener('click', () => go(i));
    dots.append(dot);
  });

  function render() {
    const point = points[current];
    const sum = rub(nonCash ? point.price / NON_CASH : point.price);
    $('price-sum').textContent = sum;
    $('price-note').textContent = nonCash ? 'за троих музыкантов, по безналу' : 'за троих музыкантов';
    $('price-name').textContent = point.name;
    $('price-text').textContent = point.text;
    $('price-rehearsals').textContent = point.rehearsals;
    $('price-arrangements').textContent = point.arrangements;
    $('price-lineup').textContent = point.lineup;
    fader.setAttribute('aria-valuetext', `${point.name}, ${sum}`);
    bn.setAttribute('aria-pressed', nonCash);
    [...dots.children].forEach((dot, i) => dot.setAttribute('aria-pressed', i === current));
  }
  function move() {
    track.style.setProperty('--p', at(Number(fader.value)));
    current = Math.round(fader.value);
    render();
  }
  function go(i) { fader.value = Math.max(0, Math.min(last, i)); move(); }

  fader.addEventListener('input', move);
  fader.addEventListener('change', () => go(Math.round(fader.value)));
  fader.addEventListener('keydown', event => {
    const step = { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1 }[event.key];
    if (step) { event.preventDefault(); go(current + step); }
  });
  bn.addEventListener('click', () => { nonCash = !nonCash; render(); });
  go(2);
}
