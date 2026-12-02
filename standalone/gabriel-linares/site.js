'use strict';

const masthead = document.querySelector('.masthead');
const menu = document.querySelector('#main-menu');
const toggle = document.querySelector('.menu-toggle');
if (menu && toggle) {
  function setMenu(open) {
    menu.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', () => setMenu(false));
  document.addEventListener('click', event => { if (!masthead.contains(event.target)) setMenu(false); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      toggle.focus();
    }
  });
}
function syncHeader() { masthead.classList.toggle('scrolled', scrollY > 40); }
window.addEventListener('scroll', syncHeader, {passive:true});
syncHeader();

const teaser = document.querySelector('[data-loop]');
if (teaser) {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width:640px), (max-width:900px) and (orientation:portrait)');
  const motion = document.querySelector('.motion');
  let visible = true;
  let pausedByUser = reduceMotion.matches;
  function update() {
    const shouldPlay = visible && !document.hidden && !mobile.matches && !pausedByUser &&
      !document.querySelector('.lightbox.is-open, .photo-viewer[open]');
    if (shouldPlay) {
      if (!teaser.hasAttribute('src')) teaser.src = teaser.dataset.loop;
      teaser.play().catch(() => {});
    } else {
      teaser.pause();
    }
    motion.hidden = mobile.matches;
    motion.textContent = pausedByUser ? 'Включить видео' : 'Пауза';
    motion.setAttribute('aria-label', pausedByUser ? 'Включить фоновое видео' : 'Приостановить фоновое видео');
  }
  teaser.addEventListener('playing', () => teaser.classList.add('playing'));
  teaser.addEventListener('error', () => {
    teaser.classList.remove('playing');
    motion.hidden = true;
  });
  motion.addEventListener('click', () => {pausedByUser = !pausedByUser; update();});
  reduceMotion.addEventListener('change', () => {pausedByUser = reduceMotion.matches; update();});
  mobile.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  const videoBox = document.querySelector('.lightbox');
  if (videoBox) new MutationObserver(update).observe(videoBox, {attributes:true, attributeFilter:['class']});
  document.querySelector('.photo-viewer')?.addEventListener('toggle', update);
  new IntersectionObserver(([entry]) => {visible = entry.isIntersecting; update();}).observe(teaser.closest('.hero'));
}

const viewer = document.querySelector('.photo-viewer');
if (viewer) {
  const photos = [...document.querySelectorAll('[data-photo] img')];
  const large = viewer.querySelector('figure img');
  const caption = viewer.querySelector('figcaption');
  const previous = viewer.querySelector('.prev');
  const next = viewer.querySelector('.next');
  let current = 0;
  function select(index) {
    current = (index + photos.length) % photos.length;
    large.src = photos[current].src;
    large.alt = photos[current].alt;
    caption.textContent = large.alt + ' · ' + (current + 1) + ' / ' + photos.length;
  }
  previous.hidden = next.hidden = photos.length < 2;
  photos.forEach((img, i) => img.closest('button').addEventListener('click', () => {select(i); viewer.showModal();}));
  previous.addEventListener('click', () => select(current - 1));
  next.addEventListener('click', () => select(current + 1));
  viewer.querySelector('.photo-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {if (event.target === viewer) viewer.close();});
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      select(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  let x = null;
  viewer.addEventListener('touchstart', event => {x = event.changedTouches[0].clientX;}, {passive:true});
  viewer.addEventListener('touchend', event => {
    const dx = x === null ? 0 : event.changedTouches[0].clientX - x;
    if (Math.abs(dx) > 48) select(current + (dx < 0 ? 1 : -1));
    x = null;
  }, {passive:true});
}

const booking = document.querySelector('.booking');
if (booking) {
  const form = booking.querySelector('form');
  const result = booking.querySelector('.brief-result');
  const draft = booking.querySelector('.draft');
  const whatsapp = booking.querySelector('.whatsapp');
  const managerUrl = whatsapp.href;
  document.querySelectorAll('[data-book]').forEach(trigger => {
    trigger.addEventListener('click', event => {
      event.preventDefault();
      booking.showModal();
      (form.hidden ? draft : form.elements.date).focus({preventScroll:true});
    });
  });
  function updateLink() {
    const recipient = new URL(managerUrl);
    recipient.searchParams.set('text', draft.value);
    whatsapp.href = recipient.href;
  }
  draft.addEventListener('input', updateLink);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(form);
    const lines = ['Здравствуйте! Хочу пригласить ' + form.dataset.artist + ' на выступление.'];
    if (fields.get('date')) lines.push('Дата: ' + fields.get('date').split('-').reverse().join('.'));
    const venue = fields.get('venue').trim();
    const format = fields.get('format');
    const notes = fields.get('notes').trim();
    if (venue) lines.push('Место: ' + venue);
    if (format) lines.push('Формат: ' + format);
    if (notes) lines.push('Пожелания: ' + notes);
    draft.value = lines.join('\n');
    updateLink();
    form.hidden = true;
    result.hidden = false;
    draft.focus();
  });
  booking.querySelector('.edit').addEventListener('click', () => {
    result.hidden = true;
    form.hidden = false;
    form.elements.date.focus();
  });
  booking.querySelector('.booking-close').addEventListener('click', () => booking.close());
}
