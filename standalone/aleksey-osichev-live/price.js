// Стоимость программы: четыре точки фейдера, от максимальной подготовки к импровизации. Безнал = сумма / 0,88.
{
  const NON_CASH = 0.88;
  const singer = ['singer', 'Вокал'], guitar = ['guitar', 'Гитара'];
  const trio = [singer, ['keys', 'Клавиши'], guitar];
  const playing = [['singer-keys', 'Вокал и клавиши'], ['drums', 'Барабаны'], guitar];
  const points = [
    { price: 250000, change: 'Вокалист поёт и играет на клавишах, рядом живые барабаны и гитара.', name: 'Полный звук с плейбеком', text: 'Авторские аранжировки. Живой состав дополняют детально проработанные плейбеки, прописанные специально под эту программу. Ориентир — LAB Антона Беляева.', rehearsals: '2', arrangements: 'Авторские, работает аранжировщик', playback: 'Авторский, под эту программу', cast: playing, studio: true },
    { price: 170000, change: 'Тот же состав, но без плейбека и аранжировщика.', name: 'Живой звук без плейбека', text: 'Две репетиции и готовые аранжировки. Алексей поёт и сам играет на клавишах, поэтому в составе появляется живой барабанщик.', rehearsals: '2', arrangements: 'Есть', playback: 'Нет, всё вживую', cast: playing },
    { price: 130000, change: 'Вокалист только поёт, за клавишами отдельный музыкант. Барабанов нет.', name: 'Одна репетиция', text: 'Программа пройдена вместе до выступления. Договорились о вступлениях, концовках и о том, кто где солирует.', rehearsals: '1', arrangements: 'Минимальные', playback: 'Нет', cast: trio },
    { price: 90000, change: 'Тот же состав, но без репетиций и аранжировок.', name: 'Импровизация', text: 'Музыканты знакомятся прямо на сцене и импровизируют. Без репетиций и подготовки.', rehearsals: 'Нет', arrangements: 'Нет, импровизация', playback: 'Нет', cast: trio }
  ];
  const $ = id => document.getElementById(id);
  const fader = $('price-range'), track = fader.parentElement, dots = $('price-points'), bn = $('price-bn'), stage = $('price-stage');
  const last = points.length - 1;
  const at = i => `calc(22px + (100% - 44px) * ${i / last})`;
  const rub = n => Math.round(n).toLocaleString('ru-RU') + '\u00a0₽';
  let current = 0, nonCash = false;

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
    $('price-playback').textContent = point.playback;
    $('price-studio').hidden = !point.studio;
    $('price-change').textContent = point.change;
    // Гитара стоит на месте, перерисовываются только сменившиеся инструменты.
    point.cast.forEach(([id, label], i) => {
      const old = stage.children[i];
      if (old?.dataset.id === id) return;
      const item = document.createElement('li');
      item.dataset.id = id;
      item.innerHTML = `<svg viewBox="0 0 200 240" aria-hidden="true"><use href="#p-${id}"/></svg><span>${label}</span>`;
      if (old) { item.className = 'swap'; old.replaceWith(item); } else stage.append(item);
    });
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
  go(0);
}
