document.querySelectorAll('[data-costume-gallery]').forEach(gallery => {
	const get = selector => gallery.querySelector(selector);
	const looks = Array.from(gallery.querySelectorAll('[data-look]'), tile => ({
		id: tile.dataset.look,
		photo: tile.querySelector('[data-costume-photo]'),
		check: tile.querySelector('[data-costume-check]')
	}));
	const en = gallery.dataset.lang === 'en';
	const toolbar = get('[data-costume-toolbar]');
	const actions = get('[data-costume-actions]');
	const status = get('[data-costume-status]');
	const menu = get('[data-costume-menu]');
	const channels = Array.from(gallery.querySelectorAll('[data-costume-channel]'),
		link => ({ link, base: link.href }));
	const viewer = get('[data-costume-viewer]');
	const large = get('[data-costume-large]');
	const title = get('[data-costume-title]');
	const position = get('[data-costume-position]');
	const viewerCheck = get('[data-costume-viewer-check]');
	const sharedLooks = new Set((new URLSearchParams(location.hash.slice(1)).get('looks') || '').split(','));
	const instruction = status.textContent.trim();
	let index = 0;
	let opener;

	function updateSelection() {
		const selected = looks.filter(look => look.check.checked);
		actions.hidden = selected.length === 0;
		status.textContent = selected.length ? (en ? 'Selected: ' : 'Выбрано: ') + selected.length : instruction;
		viewerCheck.checked = looks[index]?.check.checked ?? false;
		if (!selected.length) {
			menu.open = false;
			channels.forEach(({ link, base }) => { link.href = base; });
			return;
		}
		const selectionUrl = new URL(location.pathname, gallery.dataset.siteUrl);
		selectionUrl.hash = 'looks=' + selected.map(look => look.id).join(',');
		const intro = en ? 'Hello! I would like to discuss these stage looks:' : 'Здравствуйте! Хочу обсудить эти сценические образы:';
		const message = [intro, ...selected.map((look, i) => (i + 1) + '. ' + look.photo.dataset.title),
			'', selectionUrl.href].join('\n');
		channels.forEach(({ link, base }) => {
			const target = new URL(base);
			target.searchParams.set('text', message);
			link.href = target.href;
		});
	}

	function showPhoto(i) {
		index = (i + looks.length) % looks.length;
		const { photo, check } = looks[index];
		large.alt = photo.querySelector('img').alt;
		large.src = photo.href;
		title.textContent = photo.dataset.title;
		position.textContent = (index + 1) + ' / ' + looks.length;
		viewerCheck.checked = check.checked;
	}

	looks.forEach(({ id, photo, check }, i) => {
		if (sharedLooks.has(id)) check.checked = true;
		check.closest('label').hidden = false;
		check.addEventListener('change', updateSelection);
		if (typeof viewer.showModal !== 'function') return;
		photo.setAttribute('aria-haspopup', 'dialog');
		photo.addEventListener('click', event => {
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			opener = photo;
			menu.open = false;
			showPhoto(i);
			if (!viewer.open) viewer.showModal();
		});
	});

	get('[data-costume-prev]').addEventListener('click', () => showPhoto(index - 1));
	get('[data-costume-next]').addEventListener('click', () => showPhoto(index + 1));
	get('[data-costume-close]').addEventListener('click', () => viewer.close());
	viewer.addEventListener('keydown', event => {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		showPhoto(index + (event.key === 'ArrowLeft' ? -1 : 1));
	});
	viewer.addEventListener('click', event => {
		if (event.target !== viewer) return;
		const box = viewer.getBoundingClientRect();
		if (event.clientX < box.left || event.clientX > box.right ||
			event.clientY < box.top || event.clientY > box.bottom) viewer.close();
	});
	viewer.addEventListener('close', () => opener?.focus({ preventScroll: true }));
	viewerCheck.addEventListener('change', () => {
		looks[index].check.checked = viewerCheck.checked;
		updateSelection();
	});

	get('[data-costume-clear]').addEventListener('click', () => {
		looks.forEach(({ check }) => { check.checked = false; });
		updateSelection();
		looks[0]?.check.focus({ preventScroll: true });
	});
	document.addEventListener('click', event => {
		if (menu.open && !menu.contains(event.target)) menu.open = false;
	});
	menu.addEventListener('keydown', event => {
		if (menu.open && event.key === 'Escape') {
			menu.open = false;
			menu.querySelector('summary').focus();
		}
	});
	channels.forEach(({ link }) => {
		link.addEventListener('click', () => { menu.open = false; });
	});
	toolbar.hidden = false;
	updateSelection();
});
