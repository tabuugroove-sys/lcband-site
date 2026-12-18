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

// A single clipboard image works even where the OS only keeps one item.
// Render locally on demand, without cropping the costumes or uploading files.
async function costumeClipboardImage(files, titles) {
	const single = files.length === 1;
	const cols = files.length <= 3 ? files.length : Math.ceil(Math.sqrt(files.length));
	const rows = Math.ceil(files.length / cols);
	const cell = Math.min(920, Math.floor(2400 / Math.max(cols, rows)));
	const gap = 16;
	const caption = Math.round(cell * .1);
	const canvas = document.createElement('canvas');
	canvas.width = cell * cols;
	canvas.height = cell * rows;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('No canvas');
	ctx.fillStyle = '#faf9f6';
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	for (const [i, file] of files.entries()) {
		const url = URL.createObjectURL(file);
		try {
			const img = new Image();
			img.src = url;
			await img.decode();
			if (single) {
				const scale = Math.min(1, 3072 / Math.max(img.naturalWidth, img.naturalHeight));
				canvas.width = Math.round(img.naturalWidth * scale);
				canvas.height = Math.round(img.naturalHeight * scale);
				ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
				break;
			}
			const row = Math.floor(i / cols);
			const inRow = Math.min(cols, files.length - row * cols);
			const x = (i % cols + (cols - inRow) / 2) * cell;
			const y = row * cell;
			const height = cell - gap - caption;
			const scale = Math.min((cell - gap * 2) / img.naturalWidth, height / img.naturalHeight);
			const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
			ctx.drawImage(img, x + (cell - w) / 2, y + gap + (height - h) / 2, w, h);
			ctx.fillStyle = '#201e1a';
			ctx.font = '600 ' + Math.round(cell * .039) + 'px -apple-system, sans-serif';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText(titles[i], x + cell / 2, y + cell - caption / 2, cell - gap * 2);
		} finally {
			URL.revokeObjectURL(url);
		}
	}
	return new Promise((resolve, reject) => {
		canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No image')), 'image/png');
	});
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
	const menu = get('[data-send-menu]');
	const copyPhoto = get('[data-copy-photo]');
	const copyLink = get('[data-look-copy]');
	const save = get('[data-look-save]');
	const feedback = get('[data-copy-feedback]');
	const copyText = get('[data-copy-text]');
	const downloads = new Map();
	let selection = [];
	let message = '';
	let feedbackTimer;
	const viewer = get('[data-costume-viewer]');
	const large = get('[data-costume-large]');
	const title = get('[data-costume-title]');
	const position = get('[data-costume-position]');
	const viewerCheck = get('[data-costume-viewer-check]');
	const params = new URLSearchParams(location.hash.slice(1));
	const sharedLooks = new Set((params.get('looks') || '').split(','));
	const telegram = get('[data-destination="telegram"]');
	const telegramLabel = telegram.textContent.trim();
	const hint = get('#costume-telegram-hint');
	const phone = get('[data-share-phone]');
	const phonePanel = get('#costume-phone');
	const phoneHint = phonePanel.querySelector('p');
	const scanHint = phoneHint.textContent;
	const canvas = phonePanel.querySelector('canvas');
	let shareFiles = [];
	let phoneOnly = false;
	const instruction = status.textContent.trim();
	let index = 0;
	let opener;

	// Copy, download and file sharing reuse the same selected originals.
	function photoFile(look) {
		if (downloads.has(look)) return downloads.get(look).file;
		const controller = new AbortController();
		const file = fetch(look.photo.href, { signal: controller.signal })
			.then(async response => {
				if (!response.ok) throw new Error('Photo unavailable');
				const blob = await response.blob();
				if (!blob.size || !blob.type.startsWith('image/')) throw new Error('Invalid photo');
				return new File([blob], look.id + '.jpg', { type: 'image/jpeg' });
			})
			.catch(error => {
				if (downloads.get(look)?.controller === controller) downloads.delete(look);
				throw error;
			});
		downloads.set(look, { controller, file });
		return file;
	}

	function notify(text, temporary = false) {
		clearTimeout(feedbackTimer);
		copyText.hidden = true;
		feedback.textContent = text;
		if (temporary) feedbackTimer = setTimeout(() => { feedback.textContent = ''; }, 4000);
	}

	function selectionURL() {
		const url = new URL(location.pathname, gallery.dataset.siteUrl || location.origin);
		url.hash = 'looks=' + selection.map(look => look.id).join(',');
		return url;
	}

	function setDestinations() {
		const url = selectionURL();
		const names = selection.map(look => look.photo.dataset.title).join('\n');
		message = names + '\n' + url.href;
		const subject = encodeURIComponent(en ? 'Luxury Cover Band: costumes' : 'Luxury Cover Band: костюмы');
		const body = encodeURIComponent(message);
		get('[data-destination="whatsapp"]').href = 'https://wa.me/?text=' + body;
		get('[data-destination="gmail"]').href = 'https://mail.google.com/mail/?view=cm&fs=1&su=' + subject + '&body=' + body;
		get('[data-destination="mail"]').href = 'mailto:?subject=' + subject +
			'&body=' + encodeURIComponent(message.replaceAll('\n', '\r\n'));
	}

	function closeMenu() {
		menu.open = false;
		menu.querySelector('summary').focus({ preventScroll: true });
	}

	menu.querySelectorAll('a[data-destination]').forEach(link => {
		link.addEventListener('click', closeMenu);
	});
	document.addEventListener('click', event => {
		if (menu.open && !menu.contains(event.target)) menu.open = false;
	});
	menu.addEventListener('keydown', event => {
		if (menu.open && event.key === 'Escape') {
			event.preventDefault();
			menu.open = false;
			menu.querySelector('summary').focus();
		}
	});

	// Only the OS can present Telegram as a file target. Never substitute a text share.
	function offerPhone() {
		phoneOnly = true;
		telegram.disabled = false;
		telegram.textContent = en ? 'Photos to Telegram via phone' : 'Фото в Telegram с телефона';
		hint.textContent = en
			? 'This browser cannot share files. Open your selection on a phone or use Copy photos and paste in Telegram.'
			: 'Браузер не передаёт файлы. Откройте подборку на телефоне или нажмите «Копировать фото» и вставьте в чат.';
	}

	async function preparePhotos() {
		const current = selection;
		shareFiles = [];
		phoneOnly = false;
		phone.hidden = true;
		phonePanel.hidden = true;
		phone.setAttribute('aria-expanded', 'false');
		telegram.removeAttribute('aria-expanded');
		if (!current.length) return;
		if (!navigator.share || !navigator.canShare) return offerPhone();

		telegram.disabled = true;
		telegram.textContent = telegramLabel;
		hint.textContent = en ? 'Preparing photos…' : 'Готовим фото…';
		let files;
		try {
			files = await Promise.all(current.map(photoFile));
		} catch {
			if (current !== selection) return;
			telegram.disabled = false;
			telegram.textContent = en ? 'Retry loading photos for Telegram' : 'Загрузить фото для Telegram ещё раз';
			hint.textContent = en ? 'Some photos could not be loaded.' : 'Не все фотографии загрузились.';
			return;
		}
		if (current !== selection) return;
		telegram.disabled = false;
		try {
			if (!navigator.canShare({ files })) {
				if (files.length > 1 && navigator.canShare({ files: [files[0]] })) {
					telegram.disabled = true;
					hint.textContent = en ? 'Too many photos. Select fewer at a time.' : 'Для отправки выберите меньше фото за раз.';
					phone.hidden = false;
					return;
				}
				return offerPhone();
			}
		} catch {
			return offerPhone();
		}
		shareFiles = files;
		phone.hidden = false;
		hint.textContent = en
			? 'Select Telegram in the share menu, then choose a chat.'
			: 'В меню устройства выберите Telegram, затем нужный чат.';
	}

	// Generate the handoff locally, only when requested. No photo URLs go to a QR service.
	async function togglePhone() {
		const current = selection;
		phonePanel.hidden = !phonePanel.hidden;
		const trigger = phoneOnly ? telegram : phone;
		trigger.setAttribute('aria-expanded', String(!phonePanel.hidden));
		if (phonePanel.hidden) return;
		canvas.hidden = true;
		phoneHint.textContent = en ? 'Preparing QR code…' : 'Готовим QR-код…';
		try {
			const { encode } = await import('./uqr-0.1.2.js');
			if (current !== selection || phonePanel.hidden) return;
			const url = selectionURL();
			url.hash += '&share=photos';
			const { data } = encode(url.href, { border: 4 });
			const step = Math.max(3, Math.floor(220 / data.length));
			canvas.width = canvas.height = data.length * step;
			const ctx = canvas.getContext('2d');
			ctx.fillStyle = '#fff';
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			ctx.fillStyle = '#000';
			data.forEach((row, y) => row.forEach((dark, x) => {
				if (dark) ctx.fillRect(x * step, y * step, step, step);
			}));
			canvas.hidden = false;
			phoneHint.textContent = scanHint;
		} catch {
			if (current === selection) phoneHint.textContent = en
				? 'Could not create the QR code. Close and reopen to retry.'
				: 'QR-код не загрузился. Закройте и откройте его ещё раз.';
		}
	}

	phone.addEventListener('click', togglePhone);
	telegram.addEventListener('click', async () => {
		const current = selection;
		if (telegram.disabled || !current.length) return;
		if (phoneOnly) return togglePhone();
		if (!shareFiles.length) return preparePhotos();
		telegram.disabled = true;
		try {
			// Call synchronously in the trusted click, before transient activation expires.
			await navigator.share({ files: shareFiles });
			if (current === selection) closeMenu();
		} catch (error) {
			if (current !== selection) return;
			hint.textContent = error.name === 'AbortError'
				? (en ? 'Selection kept. Choose Telegram to try again.' : 'Выбор сохранён. Можно снова выбрать Telegram.')
				: (en ? 'Could not share files. Try again or use a phone.' : 'Не удалось передать фото. Попробуйте ещё раз или откройте на телефоне.');
		} finally {
			if (current === selection) telegram.disabled = false;
		}
	});

	function updateSelection() {
		selection = looks.filter(look => look.check.checked);
		for (const [look, entry] of downloads) {
			if (!look.check.checked) {
				entry.controller.abort();
				downloads.delete(look);
			}
		}
		notify('');
		copyText.value = '';
		const count = selection.length;
		actions.hidden = !count;
		status.textContent = count ? (en ? 'Selected: ' : 'Выбрано: ') + count : instruction;
		viewerCheck.checked = looks[index]?.check.checked ?? false;
		copyPhoto.disabled = save.disabled = false;
		save.dataset.format = count === 1 ? 'JPG' : 'ZIP';
		menu.open = false;
		if (count) setDestinations();
		preparePhotos();
	}

	copyPhoto.addEventListener('click', async () => {
		const current = selection;
		if (!current.length || copyPhoto.disabled) return;
		if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined' ||
			(ClipboardItem.supports && !ClipboardItem.supports('image/png'))) {
			notify(en ? 'This browser cannot copy photos. Choose Send > Download photos.'
				: 'Браузер не поддерживает копирование фото. Выберите «Отправить» → «Скачать фото».');
			return;
		}
		copyPhoto.disabled = true;
		notify(en ? 'Preparing photos…' : 'Готовим фото…');
		try {
			// Safari needs write() inside the gesture, before any fetch/decode awaits.
			const png = Promise.all(current.map(photoFile)).then(async files => {
				const image = await costumeClipboardImage(files, current.map(look => look.photo.dataset.title));
				if (current !== selection) throw new Error('Selection changed');
				return image;
			});
			// A browser can deny clipboard access before consuming the image promise.
			png.catch(() => {});
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
			if (selection !== current) return;
			if (current.length === 1) {
				notify(en ? 'Photo copied. Paste it into a chat or email.' : 'Фото скопировано. Вставьте его в чат или письмо.', true);
			} else {
				notify(en ? 'Photos copied as one image. Paste it into a chat or email.' : 'Фото скопированы одной картинкой. Вставьте её в чат или письмо.', true);
			}
		} catch {
			if (current === selection) notify(en ? 'Could not copy photos. Try again or choose Send > Download photos.'
				: 'Не удалось скопировать фото. Повторите или выберите «Отправить» → «Скачать фото».');
		} finally {
			if (current === selection) copyPhoto.disabled = false;
		}
	});

	copyLink.addEventListener('click', async () => {
		const current = selection;
		if (!current.length) return;
		closeMenu();
		notify('');
		try {
			await navigator.clipboard.writeText(message);
			if (current === selection) notify(en ? 'Names and link copied' : 'Названия и ссылка скопированы', true);
		} catch {
			if (selection !== current) return;
			notify(en ? 'Copy the selected text' : 'Скопируйте выделенный текст');
			copyText.value = message;
			copyText.hidden = false;
			copyText.focus({ preventScroll: true });
			copyText.select();
		}
	});

	save.addEventListener('click', async () => {
		const current = selection;
		if (!current.length || save.disabled) return;
		closeMenu();
		save.disabled = true;
		notify(en ? 'Preparing download…' : 'Готовим файл…');
		try {
			const files = await Promise.all(current.map(photoFile));
			const download = files.length === 1 ? files[0] : await costumeArchive(files);
			if (current !== selection) return;
			const link = document.createElement('a');
			link.href = URL.createObjectURL(download);
			link.download = files.length === 1 ? files[0].name : 'Luxury-Cover-Band-costumes.zip';
			actions.append(link);
			link.click();
			link.remove();
			setTimeout(() => URL.revokeObjectURL(link.href), 60000);
			notify('');
		} catch {
			if (current === selection) notify(en ? 'Could not download photos. Please try again.' : 'Не удалось скачать фото. Попробуйте ещё раз.');
		} finally {
			if (current === selection) save.disabled = false;
		}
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
	toolbar.hidden = false;
	updateSelection();
	if (selection.length && params.get('share') === 'photos') {
		menu.open = true;
		toolbar.scrollIntoView({ block: 'start' });
	}
});
