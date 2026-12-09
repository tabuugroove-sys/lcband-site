const carousel = document.querySelector('.carousel');
const originals = [...carousel.children];
const count = originals.length;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const player = document.querySelector('.player');
const video = player.querySelector('video');
let activeLink;
let settleTimer;

function copyClips() {
  return originals.map((clip) => {
    const copy = clip.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelector('a').tabIndex = -1;
    return copy;
  });
}

carousel.prepend(...copyClips());
carousel.append(...copyClips());
carousel.classList.add('ready');

function centeredPosition(clip) {
  const viewport = carousel.getBoundingClientRect();
  const card = clip.getBoundingClientRect();
  return carousel.scrollLeft + card.left - viewport.left + (card.width - viewport.width) / 2;
}

function visibleIndex() {
  const stride = carousel.children[1].offsetLeft - carousel.children[0].offsetLeft;
  return Math.round((carousel.scrollLeft - centeredPosition(carousel.children[0])) / stride);
}

function moveTo(index, smooth = false) {
  const clip = carousel.children[index];
  if (clip) {
    carousel.scrollTo({
      left: centeredPosition(clip),
      behavior: smooth && !reducedMotion.matches ? 'smooth' : 'instant'
    });
  }
}

function recenter() {
  const index = visibleIndex();
  if (index < count || index >= count * 2) {
    moveTo(((index % count) + count) % count + count);
  }
}

moveTo(count);
carousel.addEventListener('scroll', () => {
  clearTimeout(settleTimer);
  settleTimer = setTimeout(recenter, 140);
}, { passive: true });

function stepBy(step) {
  recenter();
  moveTo(visibleIndex() + step, true);
}

document.querySelectorAll('[data-step]').forEach((button) => {
  button.addEventListener('click', () => stepBy(Number(button.dataset.step)));
});

carousel.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  stepBy(event.key === 'ArrowLeft' ? -1 : 1);
});

carousel.addEventListener('click', (event) => {
  const link = event.target.closest('.clip-link');
  if (!link || !player.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  activeLink = link;
  player.querySelector('h2').textContent = link.dataset.title;
  video.src = link.href;
  player.showModal();
  video.play().catch(() => {});
});

player.addEventListener('click', (event) => {
  if (event.target === player) player.close();
});

player.addEventListener('close', () => {
  video.pause();
  video.removeAttribute('src');
  video.load();
  activeLink?.focus({ preventScroll: true });
});
