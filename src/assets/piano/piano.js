(() => {
  const dialog = document.querySelector('.media-dialog');
  const photo = dialog.querySelector('.dialog-photo');
  const title = dialog.querySelector('#media-title');
  const direct = dialog.querySelector('.media-direct');
  let returnFocus;

  document.querySelectorAll('[data-photo]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || typeof dialog.showModal !== 'function') return;
      event.preventDefault();
      returnFocus = link;
      title.textContent = link.dataset.title;
      direct.href = link.href;
      photo.hidden = false;
      photo.src = link.href;
      photo.alt = link.querySelector('img')?.alt || link.dataset.title;
      dialog.showModal();
      document.body.classList.add('modal-open');
    });
  });
  dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    photo.removeAttribute('src');
    document.body.classList.remove('modal-open');
    returnFocus?.focus({ preventScroll: true });
  });

  const share = document.querySelector('.share');
  const toast = document.querySelector('.toast');
  let toastTimer;
  if (navigator.share || navigator.clipboard) {
    share.hidden = false;
    share.addEventListener('click', async () => {
      try {
        const url = location.href.split('#')[0];
        if (navigator.share) await navigator.share({ title: document.title, url });
        else {
          await navigator.clipboard.writeText(url);
          toast.textContent = 'Ссылка скопирована';
          toast.hidden = false;
          clearTimeout(toastTimer);
          toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        toast.textContent = 'Скопируйте адрес страницы из строки браузера';
        toast.hidden = false;
      }
    });
  }
})();
