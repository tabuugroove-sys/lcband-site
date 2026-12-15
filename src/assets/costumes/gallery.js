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
	const hint = get('[data-send-hint]');
	const result = get('[data-send-result]');
	const openService = get('[data-send-open]');
	const destinations = Array.from(gallery.querySelectorAll('[data-destination]'));
	const canCopyImage = typeof navigator.clipboard?.write === 'function' &&
		typeof ClipboardItem !== 'undefined' && (!ClipboardItem.supports || ClipboardItem.supports('image/png'));
	const share = get('[data-look-share]');
	const shareLabel = share.querySelector('span');
	const shareText = shareLabel.textContent;
	const copy = get('[data-look-copy]');
	const copyFeedback = get('[data-copy-feedback]');
	const copyText = get('[data-copy-text]');
	let copyTimer;
	const save = get('[data-look-save]');
	const feedback = get('[data-look-feedback]');
	const fileSharing = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
	const downloads = new Map();
	let selection = [];
	let prepared;
	let failed = false;
	const viewer = get('[data-costume-viewer]');
	const large = get('[data-costume-large]');
	const title = get('[data-costume-title]');
	const position = get('[data-costume-position]');
	const viewerCheck = get('[data-costume-viewer-check]');
	const sharedLooks = new Set((new URLSearchParams(location.hash.slice(1)).get('looks') || '').split(','));
	const instruction = status.textContent.trim();
	let index = 0;
	let opener;

	// Start each selected JPEG once. Adding a second look should not restart
	// the first download or consume the user gesture needed by navigator.share.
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

	function enableServices(enabled) {
		for (const button of destinations) button.disabled = !enabled;
	}

	function showService(button) {
		openService.href = button.dataset.destination;
		openService.textContent = (en ? 'Open ' : 'Открыть: ') + button.textContent;
		openService.hidden = false;
	}

	for (const button of destinations) {
		button.addEventListener('click', async () => {
			if (!prepared || button.disabled) return;
			if (!canCopyImage) {
				showService(button);
				openService.click();
				return;
			}
			const current = selection;
			enableServices(false);
			openService.hidden = true;
			result.textContent = en ? 'Copying image…' : 'Копируем изображение…';
			try {
				// Pass a promise so the clipboard write starts inside the click (Safari).
				const image = costumeClipboardImage(prepared, current.map(look => look.photo.dataset.title));
				await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })]);
				if (current !== selection || !menu.open) return;
				result.textContent = en
					? 'Image copied. Paste it in the chat or email. If nothing opened, use the button below.'
					: 'Изображение скопировано. Вставьте его в чат или письмо. Если ничего не открылось, нажмите ниже.';
				showService(button);
				openService.click();
			} catch {
				if (current !== selection) return;
				result.textContent = en
					? 'Image not copied. Download the photos and attach them manually.'
					: 'Изображение не скопировано. Скачайте фото и прикрепите их вручную.';
				showService(button);
			} finally {
				if (current === selection) enableServices(true);
			}
		});
	}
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

	function updateSelection() {
		selection = looks.filter(look => look.check.checked);
		for (const [look, entry] of downloads) {
			if (!look.check.checked) {
				entry.controller.abort();
				downloads.delete(look);
			}
		}
		clearTimeout(copyTimer);
		copyFeedback.textContent = '';
		copyText.hidden = true;
		copyText.value = '';
		const count = selection.length;
		actions.hidden = !count;
		status.textContent = count ? (en ? 'Selected: ' : 'Выбрано: ') + count : instruction;
		viewerCheck.checked = looks[index]?.check.checked ?? false;
		feedback.textContent = '';
		prepared = null;
		failed = false;
		share.disabled = save.disabled = true;
		share.hidden = true;
		save.hidden = false;
		save.dataset.format = count === 1 ? 'JPG' : 'ZIP';
		if (!count) menu.open = false;
		enableServices(false);
		result.textContent = '';
		openService.hidden = true;
		hint.textContent = en ? 'Preparing photos…' : 'Готовим фото…';
		if (count) preparePhotos(selection);
	}

	async function preparePhotos(current) {
		const loading = en ? 'Preparing photos…' : 'Готовим фото…';
		shareLabel.textContent = loading;
		hint.textContent = loading;
		try {
			const files = await Promise.all(current.map(photoFile));
			if (selection !== current) return;
			prepared = files;
			let supported = false;
			try { supported = fileSharing && navigator.canShare({ files }); } catch {}
			share.hidden = !supported;
			shareLabel.textContent = shareText;
			share.disabled = !supported;
			save.disabled = false;
			enableServices(true);
			if (!canCopyImage) {
				hint.textContent = en
					? 'Your browser cannot copy images. Download the photos first, then open a service and attach them.'
					: 'Браузер не копирует изображения. Скачайте фото, затем откройте сервис и прикрепите файлы.';
			} else if (files.length === 1) {
				hint.textContent = en
					? 'Choose a service to copy the photo and open it. Paste in your chat or email (⌘V or Ctrl+V).'
					: 'Выберите сервис. Фото скопируется, а сервис откроется. Вставьте фото в чат или письмо (⌘V или Ctrl+V).';
			} else {
				hint.textContent = en
					? 'Choose a service to copy one image with all selected looks and names. Paste it with ⌘V or Ctrl+V. For separate files, use the options below.'
					: 'При выборе сервиса все фото с названиями скопируются одной картинкой. Вставьте её в чат или письмо (⌘V или Ctrl+V). Отдельные файлы доступны ниже.';
			}
		} catch {
			if (selection !== current) return;
			failed = true;
			share.hidden = false;
			save.hidden = true;
			hint.textContent = en ? 'Could not load all photos.' : 'Не удалось загрузить все фото.';
			shareLabel.textContent = en ? 'Retry' : 'Повторить';
			share.disabled = false;
			feedback.textContent = en ? 'Could not load all photos.' : 'Не удалось загрузить все фото.';
		}
	}

	copy.addEventListener('click', async () => {
		const current = selection;
		if (!current.length) return;
		const url = new URL(location.pathname, gallery.dataset.siteUrl || location.origin);
		url.hash = 'looks=' + current.map(look => look.id).join(',');
		const text = [...current.map(look => look.photo.dataset.title), url.href].join('\n');
		clearTimeout(copyTimer);
		copyText.hidden = true;
		try {
			await navigator.clipboard.writeText(text);
			if (selection !== current) return;
			copyFeedback.textContent = en ? 'Names and link copied' : 'Названия и ссылка скопированы';
			copyTimer = setTimeout(() => { copyFeedback.textContent = ''; }, 2500);
		} catch {
			if (selection !== current) return;
			copyFeedback.textContent = en ? 'Copy the selected text' : 'Скопируйте выделенный текст';
			copyText.value = text;
			copyText.hidden = false;
			copyText.focus({ preventScroll: true });
			copyText.select();
		}
	});

	share.addEventListener('click', async () => {
		if (failed) return updateSelection();
		if (!prepared || share.disabled) return;
		const current = selection;
		share.disabled = true;
		feedback.textContent = '';
		try {
			// Files only: never attach a URL, preset chat or message.
			await navigator.share({ files: prepared });
			if (selection === current) menu.open = false;
		} catch (error) {
			if (selection === current) result.textContent = "";
			if (selection === current && error.name !== 'AbortError') {
				feedback.textContent = en
					? 'Could not open sharing. Try fewer photos or download them.'
					: 'Не удалось открыть меню отправки. Выберите меньше фото или скачайте их.';
			}
		} finally {
			if (selection === current) share.disabled = false;
		}
	});

	save.addEventListener('click', async () => {
		if (!prepared || save.disabled) return;
		const current = selection;
		const files = prepared;
		save.disabled = true;
		try {
			const download = files.length === 1 ? files[0] : await costumeArchive(files);
			if (current !== selection) return;
			const link = document.createElement('a');
			link.href = URL.createObjectURL(download);
			link.download = files.length === 1 ? files[0].name : 'Luxury-Cover-Band-costumes.zip';
			actions.append(link);
			link.click();
			link.remove();
			setTimeout(() => URL.revokeObjectURL(link.href), 60000);
		} catch {
			if (selection === current) feedback.textContent = en ? 'Could not download photos.' : 'Не удалось скачать фото.';
		} finally {
			if (selection === current) save.disabled = false;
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
});
