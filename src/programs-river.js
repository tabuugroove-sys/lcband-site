/* Лента «река» на /programs/ (как apple.com/apple-one).
   Ряды плывут сами с разной скоростью; ряд под курсором плавно замедляется до трети, остальные едут дальше.
   Кнопка паузы; вне экрана лента стоит; при «уменьшить движение» лента не едет, её листают вручную. */
(function () {
  var river = document.querySelector('[data-pr-river]');
  if (!river) return;
  var btn = river.querySelector('[data-pr-pause]');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var rows = [].slice.call(river.querySelectorAll('.pr-row')).map(function (el) {
    return { el: el, track: el.querySelector('.pr-track'), clone: el.querySelector('.pr-clone'), speed: +el.dataset.speed || 32, x: 0, k: 1, target: 1 };
  });
  if (reduce) { river.classList.add('pr-river--static'); if (btn) btn.hidden = true; return; }
  rows.forEach(function (r) {
    r.el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') r.target = 0.3; });
    r.el.addEventListener('pointerleave', function () { r.target = 1; });
    r.el.addEventListener('focusin', function () { r.target = 0; });
    r.el.addEventListener('focusout', function () { r.target = 1; });
  });
  var paused = false, onScreen = true, running = false, last = 0;
  var ICON_PAUSE = '<rect x="1.5" y="1" width="3" height="10" rx=".8"/><rect x="7.5" y="1" width="3" height="10" rx=".8"/>';
  var ICON_PLAY = '<path d="M2.5 1.2v9.6L10.5 6z"/>';
  function setBtn() {
    btn.querySelector('svg').innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
    btn.setAttribute('aria-label', paused ? 'Запустить ленту' : 'Остановить ленту');
    btn.setAttribute('aria-pressed', String(paused));
  }
  function start() { if (running || paused || !onScreen) return; running = true; last = performance.now(); requestAnimationFrame(tick); }
  function tick(now) {
    if (paused || !onScreen) { running = false; return; }
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    var slow = window.innerWidth < 734 ? 0.75 : 1, ease = 1 - Math.exp(-dt * 6);
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (r.el.offsetParent === null) continue;
      r.k += (r.target - r.k) * ease;
      var loop = r.clone.offsetLeft;
      r.x -= r.speed * slow * r.k * dt;
      if (loop > 0 && -r.x >= loop) r.x += loop;
      r.track.style.transform = 'translate3d(' + r.x.toFixed(2) + 'px,0,0)';
    }
    requestAnimationFrame(tick);
  }
  if (btn) btn.addEventListener('click', function () { paused = !paused; setBtn(); start(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; start(); }).observe(river);
  }
  start();
})();
