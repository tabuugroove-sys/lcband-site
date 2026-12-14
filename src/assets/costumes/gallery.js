// Store the original JPEGs without recompression. The gallery has at most
// a few dozen small files, so classic ZIP headers are sufficient.
async function costumeArchive(files) {
	const parts = [], directory = [];
	let offset = 0, directorySize = 0;
	const now = new Date();
	const table = Uint32Array.from({ length: 256 }, (_, n) => {
		for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
		return n;
	});
	for (const file of files) {
		const name = new TextEncoder().encode(file.name);
		const data = new Uint8Array(await file.arrayBuffer());
		let crc = 0xffffffff;
		for (const byte of data) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8);
		const local = new DataView(new ArrayBuffer(30));
		local.setUint32(0, 0x04034b50, true);
		local.setUint16(4, 20, true);
		local.setUint16(6, 0x800, true);
		local.setUint16(10, (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), true);
		local.setUint16(12, ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), true);
		local.setUint32(14, ~crc, true);
		local.setUint32(18, file.size, true);
		local.setUint32(22, file.size, true);
		local.setUint16(26, name.length, true);
		const entry = new DataView(new ArrayBuffer(46));
		entry.setUint32(0, 0x02014b50, true);
		entry.setUint16(4, 20, true);
		new Uint8Array(entry.buffer, 6, 26).set(new Uint8Array(local.buffer, 4));
		entry.setUint32(42, offset, true);
		parts.push(local, name, file);
		directory.push(entry, name);
		offset += local.byteLength + name.length + file.size;
		directorySize += entry.byteLength + name.length;
	}
	const end = new DataView(new ArrayBuffer(22));
	end.setUint32(0, 0x06054b50, true);
	end.setUint16(8, files.length, true);
	end.setUint16(10, files.length, true);
	end.setUint32(12, directorySize, true);
	end.setUint32(16, offset, true);
	return new Blob([...parts, ...directory, end], { type: 'application/zip' });
}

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
	const share = get('[data-look-share]');
	const copy = get('[data-look-copy]');
	const save = get('[data-look-save]');
	const feedback = get('[data-look-feedback]');
	const urlField = get('[data-look-url]');
	const fileSharing = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
	let selection = [];
	let prepared;
	let pending;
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
		pending?.abort();
		pending = null;
		prepared = null;
		selection = selected;
		urlField.hidden = true;
		urlField.value = '';
		feedback.textContent = '';
		share.hidden = !fileSharing;
		share.disabled = true;
		save.disabled = true;
		save.dataset.format = selected.length > 1 ? 'ZIP' : 'JPG';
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
		urlField.value = selectionUrl.href;
		if (menu.open) preparePhotos();
		const intro = en ? 'Hello! I would like to discuss these stage looks:' : 'Здравствуйте! Хочу обсудить эти сценические образы:';
		const message = [intro, ...selected.map((look, i) => (i + 1) + '. ' + look.photo.dataset.title),
			'', selectionUrl.href].join('\n');
		channels.forEach(({ link, base }) => {
			const target = new URL(base);
			target.searchParams.set('text', message);
			link.href = target.href;
		});
	}

	// Load before the share click: iOS requires the actual share call to
	// happen inside a user gesture, not after network requests.
	async function preparePhotos() {
		if (prepared || pending || !selection.length) return;
		const current = selection;
		const controller = new AbortController();
		pending = controller;
		feedback.textContent = en ? 'Preparing photos…' : 'Готовим фото…';
		try {
			const files = await Promise.all(current.map(async ({ id, photo }) => {
				const response = await fetch(photo.href, { signal: controller.signal });
				if (!response.ok) throw new Error('Photo unavailable');
				const blob = await response.blob();
				if (!blob.size || !blob.type.startsWith('image/')) throw new Error('Invalid photo');
				return new File([blob], id + '.jpg', { type: 'image/jpeg' });
			}));
			if (selection !== current) return;
			const download = files.length === 1 ? files[0] : await costumeArchive(files);
			if (selection !== current) return;
			prepared = { files, download };
			save.disabled = false;
			let supported = false;
			try { supported = fileSharing && navigator.canShare({ files }); } catch {}
			share.hidden = !supported;
			share.disabled = !supported;
			feedback.textContent = supported ? '' : (en ? 'To attach photos, download them first.' : 'Чтобы прикрепить фото к сообщению, сначала скачайте их.');
		} catch {
			if (selection !== current) return;
			controller.abort();
			share.hidden = true;
			save.disabled = false;
			feedback.textContent = en ? 'Could not load photos. Tap Download to retry.' : 'Не удалось загрузить фото. Нажмите «Скачать фото» ещё раз.';
		} finally {
			if (pending === controller) pending = null;
		}
	}

	menu.addEventListener('toggle', () => {
		if (menu.open) preparePhotos();
	});
	share.addEventListener('click', async () => {
		if (!prepared) return;
		const current = selection;
		try {
			await navigator.share({ files: prepared.files });
			if (selection === current) menu.open = false;
		} catch (error) {
			if (selection === current && error.name !== 'AbortError') {
				feedback.textContent = en ? 'Try fewer photos or download them.' : 'Выберите меньше фото или скачайте их.';
			}
		}
	});
	copy.addEventListener('click', async () => {
		const current = selection;
		try {
			await navigator.clipboard.writeText(urlField.value);
			if (current === selection) feedback.textContent = en ? 'Link copied' : 'Ссылка скопирована';
		} catch {
			if (current !== selection) return;
			urlField.hidden = false;
			urlField.focus();
			urlField.select();
			feedback.textContent = en ? 'Copy the selected link' : 'Скопируйте выделенную ссылку';
		}
	});
	save.addEventListener('click', async () => {
		const current = selection;
		if (!prepared) await preparePhotos();
		if (!prepared || current !== selection) return;
		const link = document.createElement('a');
		link.href = URL.createObjectURL(prepared.download);
		link.download = prepared.files.length === 1 ? prepared.files[0].name : 'Luxury-Cover-Band-costumes.zip';
		menu.append(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(link.href), 60000);
	});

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
