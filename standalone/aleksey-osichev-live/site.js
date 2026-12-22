const menu = document.getElementById('main-menu');
const menuToggle = document.querySelector('.menu-toggle');
const masthead = document.querySelector('.masthead');
const booking = document.getElementById('booking');
const lightbox = document.getElementById('photo-viewer');

function setMenu(open) {
  menu.classList.toggle('open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}

menuToggle.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
menu.addEventListener('click', () => setMenu(false));
document.addEventListener('click', (event) => {
  if (menu.classList.contains('open') && !masthead.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false);
    menuToggle.focus();
  }
});
window.addEventListener('scroll', () => {
  masthead.classList.toggle('scrolled', window.scrollY > 30);
}, { passive: true });

const menuLinks = [...menu.querySelectorAll('a[href^="#"]')];
const sectionObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      for (const link of menuLinks) link.classList.toggle('active', link.hash === '#' + entry.target.id);
    }
  }
}, { rootMargin: '-10% 0px -50% 0px' });
for (const section of document.querySelectorAll('main section[id], footer[id]')) sectionObserver.observe(section);

const teaser = document.getElementById('teaser');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobilePortrait = matchMedia('(max-width: 640px)');
let heroVisible = true;
function syncTeaser() {
  if (reduceMotion.matches || mobilePortrait.matches || document.hidden || !heroVisible) {
    teaser.pause();
    return;
  }
  if (!teaser.hasAttribute('src')) teaser.src = teaser.dataset.src;
  teaser.play().catch(() => {});
}
const teaserObserver = new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  syncTeaser();
});
teaserObserver.observe(teaser);
reduceMotion.addEventListener('change', syncTeaser);
mobilePortrait.addEventListener('change', syncTeaser);
document.addEventListener('visibilitychange', syncTeaser);

// The two links are also the player's playlist. Only the moving edge is
// mirrored, and only for the duration of a transition.
const liveTrack = document.getElementById('live-list');
const liveCuts = Array.from(liveTrack.children);
const liveCounter = document.getElementById('cut-counter');
let moving = false;
function shiftCut(step) {
  if (moving || liveCuts.length < 2) return;
  const first = liveTrack.firstElementChild;
  const last = liveTrack.lastElementChild;
  const stride = first.nextElementSibling.offsetLeft - first.offsetLeft;
  const forward = step > 0;
  const finish = () => {
    if (forward) liveTrack.append(first);
    else liveTrack.prepend(last);
    const format = n => String(n).padStart(2, '0');
    liveCounter.textContent = format(liveCuts.indexOf(liveTrack.firstElementChild) + 1) + ' / ' + format(liveCuts.length);
    moving = false;
  };
  if (reduceMotion.matches || !liveTrack.animate) { finish(); return; }
  moving = true;
  const edge = (forward ? first : last).cloneNode(true);
  edge.removeAttribute('href');
  edge.removeAttribute('data-player-src');
  edge.setAttribute('aria-hidden', 'true');
  edge.inert = true;
  if (forward) liveTrack.append(edge);
  else liveTrack.prepend(edge);
  const offsets = forward ? [0, -stride] : [-stride, 0];
  const slide = liveTrack.animate(offsets.map(x => ({transform:'translateX(' + x + 'px)'})),
    {duration:320, easing:'cubic-bezier(.2,.7,.2,1)'});
  slide.onfinish = slide.oncancel = () => { edge.remove(); finish(); };
}
document.querySelectorAll('.cut-nav [data-step]').forEach(button => {
  button.addEventListener('click', () => shiftCut(Number(button.dataset.step)));
});
let startCut;
liveTrack.addEventListener('touchstart', event => {
  startCut = event.touches.length === 1 ? event.touches[0] : null;
}, {passive:true});
liveTrack.addEventListener('touchend', event => {
  if (!startCut) return;
  const point = event.changedTouches[0];
  const dx = point.clientX - startCut.clientX;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(point.clientY - startCut.clientY)) shiftCut(dx < 0 ? 1 : -1);
  startCut = null;
}, {passive:true});

const photos = [...document.querySelectorAll('[data-photo] img')];
let photoIndex = 0;
function displayPhoto(index) {
  photoIndex = (index + photos.length) % photos.length;
  const original = photos[photoIndex];
  const large = lightbox.querySelector('figure img');
  large.src = original.src;
  large.alt = original.alt;
  lightbox.querySelector('figcaption').textContent = original.alt + ' · ' + (photoIndex + 1) + ' / ' + photos.length;
}
function openPhoto(index) {
  displayPhoto(index);
  lightbox.showModal();
}
photos.forEach((photo, index) => photo.closest('button').addEventListener('click', () => openPhoto(index)));
document.getElementById('open-gallery').addEventListener('click', () => openPhoto(0));
for (const button of lightbox.querySelectorAll('[data-shift]')) {
  button.addEventListener('click', () => displayPhoto(photoIndex + Number(button.dataset.shift)));
}
lightbox.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    displayPhoto(photoIndex + (event.key === 'ArrowRight' ? 1 : -1));
  }
});
let touchStart = null;
lightbox.addEventListener('touchstart', event => { touchStart = event.changedTouches[0].clientX; }, { passive: true });
lightbox.addEventListener('touchend', event => {
  if (touchStart === null) return;
  const travel = event.changedTouches[0].clientX - touchStart;
  if (Math.abs(travel) > 50) displayPhoto(photoIndex + (travel < 0 ? 1 : -1));
  touchStart = null;
}, { passive: true });

const form = document.getElementById('brief-form');
const result = document.getElementById('brief-result');
const draft = document.getElementById('draft-text');
const feedback = document.getElementById('copy-feedback');
const whatsAppDraft = document.getElementById('whatsapp-draft');
const managerUrl = whatsAppDraft.href;
function updateWhatsAppDraft() {
  const url = new URL(managerUrl);
  url.searchParams.set('text', draft.value);
  whatsAppDraft.href = url.href;
}
draft.addEventListener('input', updateWhatsAppDraft);
for (const trigger of document.querySelectorAll('[data-book]')) {
  trigger.addEventListener('click', () => {
    setMenu(false);
    booking.showModal();
    (form.hidden ? draft : form.elements.date).focus({ preventScroll: true });
  });
}
for (const close of document.querySelectorAll('[data-close]')) {
  close.addEventListener('click', () => close.closest('dialog').close());
}
booking.addEventListener('click', event => {
  const rect = booking.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) booking.close();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(form);
  const date = fields.get('date');
  const venue = fields.get('venue').trim();
  const notes = fields.get('notes').trim();
  const parts = ['Здравствуйте! Хочу обсудить выступление Алексея Осичева.'];
  if (date) parts.push('Дата: ' + date.split('-').reverse().join('.'));
  if (venue) parts.push('Место: ' + venue);
  parts.push('Формат: ' + fields.get('format') + '.');
  if (notes) parts.push('Пожелания: ' + notes);
  parts.push('Подскажите, пожалуйста, условия выступления.');
  draft.value = parts.join('\n');
  updateWhatsAppDraft();
  form.hidden = true;
  result.hidden = false;
  feedback.textContent = '';
  draft.focus();
});
document.getElementById('edit-draft').addEventListener('click', () => {
  form.hidden = false;
  result.hidden = true;
  form.elements.date.focus();
});
document.getElementById('copy-draft').addEventListener('click', async () => {
  let copied = false;
  try {
    await navigator.clipboard.writeText(draft.value);
    copied = true;
  } catch {
    draft.focus();
    draft.select();
    try { copied = document.execCommand('copy'); } catch {}
  }
  feedback.textContent = copied ? 'Текст скопирован.' : 'Текст выделен. Нажмите «Копировать» или используйте сочетание клавиш.';
});

/* The moving smoke on the backdrop: nothing is requested until the page has loaded and the first see-through section comes near */
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) {
  const near = new IntersectionObserver(seen => {
    if (!seen.some(e => e.isIntersecting)) return;
    near.disconnect();
    import('/aleksey-osichev-live/smoke.js?v=20261222-2').catch(() => {});
  }, { rootMargin: '40% 0px' });
  const watch = () => (window.requestIdleCallback || setTimeout)(() => near.observe(document.getElementById('video')));
  document.readyState === 'complete' ? watch() : addEventListener('load', watch, { once: true });
}
