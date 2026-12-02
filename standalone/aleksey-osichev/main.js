'use strict';

const header = document.querySelector('.header');
const nav = header.querySelector('nav');
const toggle = header.querySelector('.nav-toggle');
function setMenu(open) {
  nav.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    toggle.focus();
  }
});
matchMedia('(min-width:761px)').addEventListener('change', () => setMenu(false));
function syncHeader() { header.classList.toggle('scrolled', scrollY > 60); }
window.addEventListener('scroll', syncHeader, {passive:true});
syncHeader();

const hero = document.querySelector('.hero');
const film = hero.querySelector('video');
const motionToggle = hero.querySelector('.motion-toggle');
let filmPaused = false;
const motion = matchMedia('(prefers-reduced-motion:no-preference) and (min-width:761px)');
function syncFilm() {
  motionToggle.hidden = !motion.matches || Boolean(navigator.connection?.saveData);
  if (filmPaused || !motion.matches || document.hidden || navigator.connection?.saveData || hero.getBoundingClientRect().bottom < 1) {
    film.pause();
    if (!filmPaused) film.classList.remove('playing');
    return;
  }
  if (!film.hasAttribute('src')) film.src = film.dataset.src;
  film.play().catch(() => {});
}
motionToggle.addEventListener('click', () => {
  filmPaused = !filmPaused;
  motionToggle.setAttribute('aria-label', filmPaused ? 'Включить фоновое видео' : 'Остановить фоновое видео');
  motionToggle.querySelector('span').textContent = filmPaused ? '▶' : 'Ⅱ';
  syncFilm();
});
film.addEventListener('playing', () => film.classList.add('playing'));
film.addEventListener('error', () => film.classList.remove('playing'));
new IntersectionObserver(syncFilm).observe(hero);
motion.addEventListener('change', syncFilm);
document.addEventListener('visibilitychange', syncFilm);
syncFilm();

const concertBox = document.querySelector('#lightbox');
const concertTitle = concertBox.querySelector('#performance-title');
new MutationObserver(() => {
  const title = concertBox.querySelector('video')?.getAttribute('aria-label');
  if (title && concertTitle.textContent !== title) concertTitle.textContent = title;
}).observe(concertBox, {childList:true, subtree:true, attributes:true, attributeFilter:['aria-label']});
concertBox.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const visible = Array.from(concertBox.querySelectorAll('button, a[href], video[controls]')).filter(node => node.getClientRects().length);
  const first = visible[0];
  const last = visible[visible.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first?.focus();
  }
});

const thumbnails = Array.from(document.querySelectorAll('.mosaic a'));
const dialog = document.querySelector('.photo-dialog');
const enlarged = dialog.querySelector('img');
let currentPhoto = 0;
function selectPhoto(index) {
  currentPhoto = (index + thumbnails.length) % thumbnails.length;
  const link = thumbnails[currentPhoto];
  enlarged.src = link.href;
  enlarged.alt = link.querySelector('img').alt;
  dialog.querySelector('figcaption').textContent = (currentPhoto + 1) + ' / ' + thumbnails.length;
}
function openGallery(index) {
  selectPhoto(index);
  if (!dialog.open) dialog.showModal();
}
thumbnails.forEach((link, i) => link.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  openGallery(i);
}));
document.querySelector('.all-photos').addEventListener('click', () => openGallery(0));
dialog.querySelector('.photo-prev').addEventListener('click', () => selectPhoto(currentPhoto - 1));
dialog.querySelector('.photo-next').addEventListener('click', () => selectPhoto(currentPhoto + 1));
dialog.querySelector('.photo-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    selectPhoto(currentPhoto + (event.key === 'ArrowRight' ? 1 : -1));
  }
});

const form = document.querySelector('#brief');
const draft = form.querySelector('.draft');
const text = document.querySelector('#draft-text');
const feedback = form.querySelector('.feedback');
const draftLinks = Array.from(draft.querySelectorAll('[data-draft-link]'));
function updateDraftLinks() {
  for (const link of draftLinks) {
    const url = new URL(link.href);
    url.searchParams.set('text', text.value);
    link.href = url.href;
  }
}
text.addEventListener('input', updateDraftLinks);
form.elements.place.addEventListener('input', () => form.elements.place.setCustomValidity(''));
form.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(form);
  const place = fields.get('place').trim();
  if (!place) {
    form.elements.place.setCustomValidity('Укажите город или площадку.');
    form.elements.place.reportValidity();
    return;
  }
  const date = fields.get('date').split('-').reverse().join('.');
  const lines = ['Запрос на выступление Алексея Осичева', ''];
  if (date) lines.push('Дата: ' + date);
  lines.push('Город или площадка: ' + place);
  if (fields.get('details').trim()) lines.push('О мероприятии: ' + fields.get('details').trim());
  if (fields.get('contact').trim()) lines.push('Обратная связь: ' + fields.get('contact').trim());
  text.value = lines.join('\n');
  updateDraftLinks();
  draft.hidden = false;
  feedback.textContent = '';
  text.focus();
});
form.querySelector('[data-copy]').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(text.value);
    feedback.textContent = 'Текст скопирован.';
  } catch {
    text.focus();
    text.select();
    feedback.textContent = 'Текст выделен. Выберите команду «Копировать».';
  }
});
form.querySelector('[data-download]').addEventListener('click', () => {
  const file = URL.createObjectURL(new Blob(['\uFEFF' + text.value], {type:'text/plain;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = file;
  a.download = 'Алексей Осичев — запрос на выступление.txt';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(file), 30000);
  feedback.textContent = 'Текст подготовлен для скачивания.';
});
