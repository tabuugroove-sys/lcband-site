// Canonical player for all site video galleries. Direct-file cards use an actual MP4 href.
(() => {
	'use strict';
	const copy = window.LCBLocale.copy;
	// ---------- Toast ----------
	let toastEl = null;
	let toastTimer = null;
	function showToast(msg) {
		if (!toastEl) {
			toastEl = document.createElement('div');
			toastEl.className = 'lcb-player-toast';
			document.body.appendChild(toastEl);
		}
		toastEl.textContent = msg;
		toastEl.classList.add('is-visible');
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3000);
	}

	// ---------- Lightbox (image + video) ----------
	const videoLinks = '.vtile__link[data-video], .video-card[data-video], [data-video].page-hero__play, #examples .format__link[data-video], a[data-player-src]';
	let opener = null;
	let originalOverflow = '';
	const isDirect = key => /^https?:\/\//.test(key);
	const lightbox = document.getElementById('lightbox');
	const lightboxImg = lightbox?.querySelector('.lightbox__img');
	const lightboxClose = lightbox?.querySelector('.lightbox__close');
	let lightboxVideoEl = null;
	let lightboxPicker = null;
	let lightboxPrev = null;
	let lightboxNext = null;
	let lightboxEnd = null;
	let lightboxEndGrid = null;
	let lightboxEndAgain = null;
	let endItems = [];
	let playlistItems = null;
	let playlistLoading = null;
	let currentVideoKey = null;
	let currentVideoTitle = '';
	let currentVideoPoster = '';
	let currentPhotos = [];
	let photoIndex = 0;
	let currentVideoRail = null; // carousel the open video belongs to — arrows stay within it
	let currentQuality = '1080';
	let stallCount = 0;
	let stallTimer = null;
	let playAttemptId = 0;

	function networkSuggestsLow() {
		const c = navigator.connection;
		if (!c) return false;
		if (c.saveData) return true;
		if (c.effectiveType && /2g|3g/.test(c.effectiveType)) return true;
		if (typeof c.downlink === 'number' && c.downlink < 2) return true;
		return false;
	}

	function buildVideoUI() {
		if (lightboxVideoEl) return;

		lightboxVideoEl = document.createElement('video');
		lightboxVideoEl.className = 'lightbox__video';
		lightboxVideoEl.setAttribute('playsinline', '');
		lightboxVideoEl.setAttribute('controls', '');
		lightboxVideoEl.setAttribute('preload', 'metadata');
		lightbox.appendChild(lightboxVideoEl);

		lightboxPicker = document.createElement('div');
		lightboxPicker.className = 'lightbox__picker';
		lightboxPicker.innerHTML = `
			<button data-q="auto" class="is-active">${copy.auto}</button>
			<button data-q="720">720p</button>
			<button data-q="1080" class="hd">1080p</button>
			<button data-q="2160" class="hd" hidden>4K</button>
		`;
		lightbox.appendChild(lightboxPicker);

		lightboxPrev = document.createElement('button');
		lightboxPrev.className = 'lightbox__nav lightbox__nav--prev';
		lightboxPrev.type = 'button';
		lightboxPrev.setAttribute('aria-label', copy.previousVideo);
		lightboxPrev.innerHTML = '<span aria-hidden="true">‹</span>';
		lightbox.appendChild(lightboxPrev);

		lightboxNext = document.createElement('button');
		lightboxNext.className = 'lightbox__nav lightbox__nav--next';
		lightboxNext.type = 'button';
		lightboxNext.setAttribute('aria-label', copy.nextVideo);
		lightboxNext.innerHTML = '<span aria-hidden="true">›</span>';
		lightbox.appendChild(lightboxNext);

		// «Watch next» end screen: offered when a clip finishes, over the same list the arrows use.
		lightboxEnd = document.createElement('div');
		lightboxEnd.className = 'lightbox__end';
		lightboxEnd.hidden = true;
		lightboxEnd.setAttribute('role', 'region');
		lightboxEnd.setAttribute('aria-label', copy.watchNext);
		lightboxEnd.innerHTML = '<div class="lightbox__end-box"><h2 class="lightbox__end-title"></h2><ul class="lightbox__end-grid"></ul><button type="button" class="lightbox__end-again"></button></div>';
		lightboxEnd.querySelector('.lightbox__end-title').textContent = copy.watchNext;
		lightboxEndGrid = lightboxEnd.querySelector('.lightbox__end-grid');
		lightboxEndAgain = lightboxEnd.querySelector('.lightbox__end-again');
		lightboxEndAgain.textContent = copy.watchAgain;
		lightbox.appendChild(lightboxEnd);
		lightboxEndAgain.addEventListener('click', () => {
			hideEnd();
			lightboxVideoEl.currentTime = 0;
			lightboxVideoEl.play().catch(() => {});
		});
		lightboxEndGrid.addEventListener('click', (e) => {
			const tile = e.target.closest('button[data-end-index]');
			const item = tile && endItems[Number(tile.dataset.endIndex)];
			if (item) openVideo(item.key, item.title, item.poster);
		});

		lightboxPrev.addEventListener('click', (e) => {
			e.stopPropagation();
			openAdjacentMedia(-1);
		});

		lightboxNext.addEventListener('click', (e) => {
			e.stopPropagation();
			openAdjacentMedia(1);
		});

		lightboxVideoEl.addEventListener('ended', () => {
			if (!currentVideoKey || !lightbox.classList.contains('is-open')) return;
			playlistReady().then(() => { if (lightboxVideoEl.ended && currentVideoKey) showEnd(); });
		});
		lightboxVideoEl.addEventListener('playing', hideEnd);

		lightboxPicker.addEventListener('click', (e) => {
			const btn = e.target.closest('button');
			if (!btn) return;
			const q = btn.dataset.q;
			lightboxPicker.querySelectorAll('button').forEach(b => b.classList.toggle('is-active', b === btn));
			if (q === 'auto') {
				currentQuality = known720OnlyVideoKeys.has(currentVideoKey) || networkSuggestsLow() ? '720' : '1080';
				stallCount = 0;
			} else {
				currentQuality = q;
				stallCount = -999; // lock manual choice, no auto-downgrade
			}
			swapQuality();
		});

		// Stall detection → auto-downgrade
		lightboxVideoEl.addEventListener('waiting', () => {
			lightbox?.classList.add('is-video-loading');
			if (stallCount < 0) return; // manual mode
			stallCount += 1;
			if (stallTimer) clearTimeout(stallTimer);
			stallTimer = setTimeout(() => { stallCount = 0; }, 30000);
			if (stallCount >= 2 && (currentQuality === '1080' || currentQuality === '2160')) {
				currentQuality = '720';
				const btn720 = lightboxPicker.querySelector('[data-q="720"]');
				lightboxPicker.querySelectorAll('button').forEach(b => b.classList.toggle('is-active', b === btn720));
				showToast(copy.slow720);
				swapQuality();
			}
		});

		['canplay', 'playing', 'loadeddata'].forEach(eventName => {
			lightboxVideoEl.addEventListener(eventName, () => {
				lightbox?.classList.remove('is-video-loading');
			});
		});

		lightboxVideoEl.addEventListener('loadstart', () => {
			lightbox?.classList.add('is-video-loading');
		});

		lightboxVideoEl.addEventListener('error', () => {
			if (currentQuality === '2160') {
				currentQuality = '1080';
				showToast(copy.fallback1080);
				swapQuality();
			} else if (currentQuality === '1080') {
				currentQuality = '720';
				showToast(copy.fallback720);
				swapQuality();
			} else {
				lightbox?.classList.remove('is-video-loading');
				showToast(copy.uploading);
			}
		});
	}

	const videoAssetVersions = {
		'live-icon': '20261002cut6',
		'promo-egoistka': '20260826trim3',
		'thematic-retro-heart': '20260826trim2'
	};

	function videoUrl(key, quality) {
		if (isDirect(key)) return key;
		const base = (window.VIDEO_BASE || "https://luxuryband.ru/").replace(/\/?$/, "/");
		const shared = window.LCBPromoVideoSources?.[key];
		if (shared) {
			if (quality === '720' && !shared.has720) quality = '1080';
			return `${base}assets/video/mp4/${shared.family}-${quality}.mp4`;
		}
		const version = videoAssetVersions[key];
		return `${base}assets/video/mp4/${key}-${quality}.mp4${version ? `?v=${version}` : ''}`;
	}

	const known720OnlyVideoKeys = new Set([
		'sax-welcome',
		'irina-jazz-hit-the-road-jack',
		'irina-jazz-the-best',
		'irina-jazz-sunny',
		'irina-jazz-live-session',
		'irina-jazz-taking-a-chance',
		'irina-jazz-coco-live',
		'yuriy-acoustic-vocal',
		'yuriy-live-stage',
		'yuriy-instrumental'
	]);

	function setPickerQuality(quality) {
		if (!lightboxPicker) return;
		if (quality === '720' && window.LCBPromoVideoSources?.[currentVideoKey]?.has720 === false) quality = '1080';
		lightboxPicker.querySelectorAll('button').forEach(b => b.classList.toggle('is-active', b.dataset.q === quality));
	}

	function videoQualityExists(key, quality) {
		if (!window.LCBVideoQuality.supports(videoUrl(key, quality))) return Promise.resolve(false);
		const shared = window.LCBPromoVideoSources?.[key];
		if (shared) return Promise.resolve(quality === '2160' ? shared.quality === 2160 : quality !== '720' || shared.has720);
		return window.LCBVideoQuality.exists(videoUrl(key, quality));
	}

	function updatePickerAvailability(key) {
		const shared = window.LCBPromoVideoSources?.[key];
		const btn720 = lightboxPicker?.querySelector('[data-q="720"]');
		const btn1080 = lightboxPicker?.querySelector('[data-q="1080"]');
		const btn4k = lightboxPicker?.querySelector('[data-q="2160"]');
		if (!btn1080 || !btn4k) return;
		if (btn720) btn720.hidden = shared?.has720 === false;
		btn1080.textContent = '1080p';
		btn1080.hidden = known720OnlyVideoKeys.has(key);
		btn4k.hidden = true;
		if (btn1080.hidden && currentQuality === '1080') {
			currentQuality = '720';
			setPickerQuality(currentQuality);
			swapQuality();
		}
		if (known720OnlyVideoKeys.has(key)) return;
		videoQualityExists(key, '2160').then(exists => {
			if (currentVideoKey !== key) return;
			btn4k.hidden = !exists;
			if (!exists && currentQuality === '2160') {
				currentQuality = '1080';
				setPickerQuality(currentQuality);
				swapQuality();
			}
		});
	}

	function swapQuality() {
		if (!currentVideoKey || !lightboxVideoEl) return;
		const pos = lightboxVideoEl.currentTime || 0;
		const wasPaused = lightboxVideoEl.paused;
		const attempt = ++playAttemptId;
		lightbox?.classList.add('is-video-loading');
		lightboxVideoEl.pause();
		lightboxVideoEl.removeAttribute('src');
		lightboxVideoEl.load();
		lightboxVideoEl.src = videoUrl(currentVideoKey, currentQuality);
		lightboxVideoEl.load();
		lightboxVideoEl.addEventListener('loadedmetadata', () => {
			if (attempt !== playAttemptId || !Number.isFinite(pos) || pos <= 0) return;
			lightboxVideoEl.currentTime = Math.min(pos, Math.max(lightboxVideoEl.duration - 0.2, 0));
		}, { once: true });
		if (!wasPaused) lightboxVideoEl.play().catch(() => {
			lightbox?.classList.remove('is-video-loading');
		});
	}

	function allowedVideoForLocale(key) {
		const media = window.LCBInternationalMedia;
		if (!media) return true;
		return isDirect(key) ? media.directSources.includes(new URL(key).pathname) : media.allowedVideos.includes(key);
	}

	function getVideoItems() {
		const scope = currentVideoRail || document; // keep arrow-nav within the same carousel
		const nodes = [...scope.querySelectorAll(videoLinks)];
		const seen = new Set();
		return nodes.reduce((items, node) => {
			if (node.closest('[hidden], [data-loop-clone]')) return items;
			const key = node.dataset.video || node.href;
			if (!key || seen.has(key) || !allowedVideoForLocale(key)) return items;
			seen.add(key);
			const title = node.querySelector('.vtile__title, .video-card__name, .format__title')?.textContent?.trim() || node.dataset.title || node.getAttribute('aria-label') || copy.video;
			const poster = node.querySelector('img')?.src || '';
			items.push({ key, title, poster });
			return items;
		}, []);
	}

	// The site-wide list (/embed/playlist.json) backs a clip that has no neighbours of its own,
	// e.g. a single «watch» button in a hero, so arrows and the end screen exist for every video.
	function playlistReady() {
		if (!playlistLoading) {
			const lang = document.documentElement.lang.slice(0, 2);
			playlistLoading = fetch('/embed/playlist.json', { cache: 'no-cache' })
				.then(response => response.ok ? response.json() : Promise.reject(new Error('playlist ' + response.status)))
				.then(data => {
					playlistItems = (data.items || [])
						.filter(item => item.slug && item.poster && (lang === 'ru' || item.intl))
						.map(item => ({
							key: item.slug,
							title: (lang !== 'ru' && item.titleEn) || item.title,
							poster: `/assets/video/posters/${(lang !== 'ru' && item.posterIntl) || item.poster}-720.webp`
						}));
					updateVideoNav();
				})
				.catch(() => { playlistItems = []; });
		}
		return playlistLoading;
	}

	function getNavItems() {
		const local = getVideoItems();
		if (local.length > 1 && local.some(item => item.key === currentVideoKey)) return local;
		const shared = (playlistItems || []).filter(item => allowedVideoForLocale(item.key));
		return shared.length ? shared : local;
	}

	function hideEnd() {
		if (!lightboxEnd || lightboxEnd.hidden) return false;
		lightboxEnd.hidden = true;
		lightboxEndGrid.replaceChildren();
		endItems = [];
		return true;
	}

	function showEnd() {
		if (!lightboxEnd) return;
		try {
			if (document.fullscreenElement) document.exitFullscreen();
			else if (lightboxVideoEl.webkitDisplayingFullscreen) lightboxVideoEl.webkitExitFullscreen();
		} catch {}
		const items = getNavItems();
		const index = items.findIndex(item => item.key === currentVideoKey);
		const limit = window.matchMedia('(max-height:430px)').matches ? 4 : 6;
		lightboxEndGrid.replaceChildren();
		endItems = [];
		for (let step = 0, at = index < 0 ? 0 : index + 1; step < items.length && endItems.length < limit; step++, at++) {
			const item = items[at % items.length];
			if (item.key === currentVideoKey) continue;
			const li = document.createElement('li');
			const tile = document.createElement('button');
			tile.type = 'button';
			tile.className = 'lightbox__end-tile';
			tile.dataset.endIndex = String(endItems.length);
			if (item.poster) {
				const img = document.createElement('img');
				img.alt = '';
				img.decoding = 'async';
				img.src = item.poster;
				tile.append(img);
			}
			const play = document.createElement('span');
			play.className = 'lightbox__end-play';
			play.setAttribute('aria-hidden', 'true');
			const caption = document.createElement('span');
			caption.className = 'lightbox__end-caption';
			caption.textContent = item.title;
			tile.append(play, caption);
			li.append(tile);
			lightboxEndGrid.append(li);
			endItems.push(item);
		}
		lightboxEnd.classList.toggle('is-empty', !endItems.length);
		lightboxEnd.hidden = false;
		lightboxEndAgain.focus({ preventScroll: true });
	}

	function updateVideoNav() {
		const items = getNavItems();
		const show = !!currentVideoKey && items.length > 1;
		[lightboxPrev, lightboxNext].forEach(btn => {
			if (!btn) return;
			btn.style.display = show ? 'flex' : 'none';
			btn.setAttribute('aria-label', btn === lightboxPrev ? copy.previousVideo : copy.nextVideo);
		});
	}

	function openAdjacentVideo(direction) {
		const items = getNavItems();
		if (!currentVideoKey || items.length < 2) return;
		const index = items.findIndex(item => item.key === currentVideoKey);
		const next = index < 0 ? items[direction > 0 ? 0 : items.length - 1] : items[(index + direction + items.length) % items.length];
		openVideo(next.key, next.title, next.poster);
	}

	function openVideo(key, title, poster) {
		if (!lightbox || !allowedVideoForLocale(key)) return;
		currentPhotos = [];
		buildVideoUI();
		hideEnd();
		playlistReady();
		if (!lightbox.classList.contains('is-open')) originalOverflow = document.body.style.overflow;
		currentVideoKey = key;
		currentVideoTitle = title || copy.video;
		currentVideoPoster = poster || '';
		stallCount = 0;
		currentQuality = '720';
		const attempt = ++playAttemptId;

		// Reset picker to Auto
		lightboxPicker.style.display = '';
		setPickerQuality('auto');
		if (isDirect(key)) lightboxPicker.style.display = 'none';
		else updatePickerAvailability(key);

		if (lightboxImg) lightboxImg.style.display = 'none';
		updateVideoNav();
		lightboxVideoEl.style.display = 'block';
		lightboxVideoEl.setAttribute('aria-label', currentVideoTitle);
		lightboxVideoEl.poster = currentVideoPoster;
		lightboxVideoEl.pause();
		lightboxVideoEl.removeAttribute('src');
		lightboxVideoEl.load();
		lightboxVideoEl.src = videoUrl(key, currentQuality);
		lightboxVideoEl.load();
		lightbox.classList.add('is-open');
		if (!lightbox.contains(document.activeElement)) lightboxClose?.focus({preventScroll:true});
		lightbox.classList.add('is-video-loading');
		lightbox.setAttribute('aria-hidden', 'false');
		document.body.style.overflow = 'hidden';
		lightboxVideoEl.play().catch(() => {
			if (attempt === playAttemptId) lightbox.classList.remove('is-video-loading');
		});
	}

	function openImage(src, alt) {
		if (!lightbox || !lightboxImg) return;
		const opening = !lightbox.classList.contains('is-open');
		if (opening) originalOverflow = document.body.style.overflow;
		const showNavigation = currentPhotos.length > 1;
		if (showNavigation) buildVideoUI();
		if (lightboxVideoEl) lightboxVideoEl.style.display = 'none';
		if (lightboxPicker) lightboxPicker.style.display = 'none';
		const lang = document.documentElement.lang.slice(0, 2);
		const photoLabels = lang === 'ru' ? ['Предыдущее фото', 'Следующее фото']
			: lang === 'pt' ? ['Foto anterior', 'Próxima foto'] : ['Previous photo', 'Next photo'];
		[lightboxPrev, lightboxNext].forEach((button, i) => {
			if (!button) return;
			button.style.display = showNavigation ? 'flex' : 'none';
			if (showNavigation) button.setAttribute('aria-label', photoLabels[i]);
		});
		lightboxImg.style.display = '';
		lightboxImg.src = src;
		lightboxImg.alt = alt || '';
		lightbox.classList.add('is-open');
		lightbox.setAttribute('aria-hidden', 'false');
		document.body.style.overflow = 'hidden';
		if (opening) lightboxClose?.focus();
	}

	function openAdjacentMedia(step) {
		if (currentPhotos.length > 1) {
			photoIndex = (photoIndex + step + currentPhotos.length) % currentPhotos.length;
			const target = currentPhotos[photoIndex];
			openImage(target.href, target.querySelector('img')?.alt);
		} else {
			openAdjacentVideo(step);
		}
	}

	function closeLightbox() {
		if (!lightbox?.classList.contains('is-open')) return;
		lightbox.classList.remove('is-open');
		lightbox.setAttribute('aria-hidden', 'true');
		document.body.style.overflow = originalOverflow;
		opener?.focus({preventScroll:true});
		opener = null;
		if (lightboxImg) lightboxImg.src = '';
		if (lightboxVideoEl) {
			lightboxVideoEl.pause();
			lightboxVideoEl.removeAttribute('src');
			lightboxVideoEl.load();
		}
		lightbox.classList.remove('is-video-loading');
		hideEnd();
		if (lightboxPicker) lightboxPicker.style.display = '';
		if (lightboxPrev) lightboxPrev.style.display = 'none';
		if (lightboxNext) lightboxNext.style.display = 'none';
		currentVideoKey = null;
		currentVideoTitle = '';
		currentVideoPoster = '';
		currentVideoRail = null;
		currentPhotos = [];
		stallCount = 0;
	}

	document.addEventListener('click', e => {
		const a = e.target.closest('a[data-lightbox]');
		if (!a || !lightbox || !lightboxImg || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		const gallery = a.closest('[data-photo-loop], .ig-grid, .artist-gallery, ul');
		const seen = new Set();
		currentPhotos = gallery ? [...gallery.querySelectorAll('a[data-lightbox]')].filter(link => {
			if (link.closest('[data-loop-clone], [hidden]') || seen.has(link.href)) return false;
			seen.add(link.href);
			return true;
		}) : [];
		const found = currentPhotos.findIndex(link => link.href === a.href);
		photoIndex = found < 0 ? 0 : found;
		opener = currentPhotos[found] || a;
		currentVideoKey = null;
		openImage(a.href, a.querySelector('img')?.alt);
	});

	document.querySelectorAll('[data-video-carousel]').forEach(track => {
		const section = track.closest('.program-video-carousel') || document;
		const prev = section.querySelector('[data-video-carousel-prev]');
		const next = section.querySelector('[data-video-carousel-next]');
		const scrollByCard = (dir) => {
			const card = track.querySelector('.vtile, .video-card');
			const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap || '0') || 0;
			const amount = card ? card.getBoundingClientRect().width + gap : track.clientWidth * 0.82;
			track.scrollBy({ left: amount * dir, behavior: 'smooth' });
		};
		prev?.addEventListener('click', () => scrollByCard(-1));
		next?.addEventListener('click', () => scrollByCard(1));
	});

	document.addEventListener('click', (e) => {
		const a = e.target.closest(videoLinks + ", .about-hero [data-video]");
			if (!a || !lightbox || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
			e.preventDefault();
			e.stopPropagation();
			opener = a;
			const title = a.querySelector('.vtile__title, .video-card__name, .format__title')?.textContent?.trim() || a.dataset.title || a.getAttribute('aria-label') || copy.video;
			const poster = a.querySelector('img')?.src || a.closest('.page-hero')?.querySelector('.page-hero__media img')?.src || '';
			currentVideoRail = a.closest('[data-player-list], .video-rail, [data-video-carousel], .program-video-carousel, .formats--examples') || null;
			openVideo(a.dataset.video || a.href, title, poster);
		});

	lightboxClose?.addEventListener('click', closeLightbox);
	lightbox?.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
	document.addEventListener('keydown', (e) => {
		if (document.querySelector('.video-share-dialog[open]')) return;
		if (e.key === 'Escape') closeLightbox();
		if (!lightbox?.classList.contains('is-open') || (!currentVideoKey && currentPhotos.length < 2)) return;
		if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
		e.preventDefault();
		openAdjacentMedia(e.key === 'ArrowLeft' ? -1 : 1);
	});

	window.LCBPlayer = { showToast, videoUrl, videoQualityExists, allowedVideoForLocale };
})();
