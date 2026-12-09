// Per-vocalist download archives: exactly the videos and photos shown on that
// vocalist's page (Russian page and international pages differ), nothing else.
// Used by src/_data/vocalistPromoPackages.js (build) and
// tools/vocalist-package-checksums.mjs (refreshes checksums of files that the
// master promo catalogue does not cover).
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../../', import.meta.url);
const read = relative => JSON.parse(fs.readFileSync(new URL(relative, root), 'utf8'));
export const CHECKSUM_FILE = 'media/vocalist-package-checksums.json';
const QUALITIES = ['1080', '720'];
const ASCII_NAMES = { irina: 'Irina', stas: 'Stas', teddy: 'Teddy', laz: 'Lazzy' };

function crc32(buffer) {
	let crc = 0xffffffff;
	for (const byte of buffer) {
		crc ^= byte;
		for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
	}
	return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

// Same stored ZIP64 length as src/lib/promo-zip.php, including UTF-8 filenames.
function archiveBytes(files) {
	return files.reduce((sum, file) => sum + file.bytes + 124 + 2 * Buffer.byteLength(file.name), 98);
}

function sources() {
	const catalogue = read('media/lcband-promo-package.json');
	const known = new Map();
	const extraFile = new URL(CHECKSUM_FILE, root);
	const extra = fs.existsSync(extraFile) ? JSON.parse(fs.readFileSync(extraFile, 'utf8')).files : [];
	for (const list of [extra, catalogue.variants?.['720']?.files || [], catalogue.variants?.['1080']?.files || [], catalogue.files]) {
		for (const file of list) known.set(file.path, { path: file.path, bytes: file.bytes, sha256: file.sha256, crc32: file.crc32 });
	}
	return {
		catalogue,
		known,
		gallery: read('src/_data/promoGallery.json').vocalists,
		allowed: new Set(read('src/_data/internationalMedia.json').allowedVideos),
		hosted: new Map(read('media/manifest.json').files.map(file => [file.path, file])),
	};
}

// The same lists the page templates render (src/_includes/partials/vocalist-media.njk).
function pageVideos(media, audience, allowed) {
	if (audience === 'ru') return media.videos || [];
	return (media.enVideos || []).concat(media.videos || []).filter(video => allowed.has(video.slug));
}

function videoPath(catalogue, slug, quality) {
	return `assets/video/mp4/${catalogue.videos[slug]?.family || slug}-${quality}.mp4`;
}

// Every file a vocalist archive needs, with the entry when its checksum is known.
export function plan() {
	const { catalogue, known, gallery, allowed, hosted } = sources();
	const packages = [];
	for (const [slug, media] of Object.entries(gallery)) {
		for (const audience of ['ru', 'international']) {
			const videos = pageVideos(media, audience, allowed).map(video => ({
				slug: video.slug,
				files: Object.fromEntries(QUALITIES.map(quality => {
					const path = videoPath(catalogue, video.slug, quality);
					return [quality, { path, entry: known.get(path) || null, hosted: hosted.has(path) }];
				})),
			}));
			const photos = (media.photos || []).map(photo => {
				const local = new URL(`src/${photo.original}`, root);
				let entry = known.get(photo.original) || null;
				if (!entry && fs.existsSync(local)) {
					const buffer = fs.readFileSync(local);
					entry = { path: photo.original, bytes: buffer.length, sha256: createHash('sha256').update(buffer).digest('hex'), crc32: crc32(buffer) };
				}
				return { path: photo.original, entry, hosted: hosted.has(photo.original) };
			});
			packages.push({ slug, audience, videos, photos });
		}
	}
	return { packages, timestamp: catalogue.timestamp, hosted };
}

function valid(entry) {
	return entry && Number.isSafeInteger(entry.bytes) && entry.bytes > 0 && /^[0-9a-f]{64}$/.test(entry.sha256 || '') && /^[0-9a-f]{8}$/.test(entry.crc32 || '');
}

// Catalogues for src/promo-package.php?artist=<slug>. A vocalist whose files lack a
// verified checksum gets no archive (and no button) instead of a wrong one.
export function build() {
	const { packages, timestamp } = plan();
	const bySlug = {};
	const list = [];
	for (const { slug, audience, videos, photos } of packages) {
		if (!videos.length && !photos.length) continue;
		const name = ASCII_NAMES[slug] || slug.replace(/[^a-z0-9]/g, '');
		const select = quality => {
			const files = [];
			for (const [index, video] of videos.entries()) {
				// A clip without this resolution falls back to the one it has.
				const pick = valid(video.files[quality].entry) ? quality : QUALITIES.find(other => valid(video.files[other].entry));
				if (!pick) return null;
				files.push({ ...video.files[pick].entry, name: `Videos/${String(index + 1).padStart(2, '0')}-${video.slug}-${pick}p.mp4` });
			}
			for (const [index, photo] of photos.entries()) {
				if (!valid(photo.entry)) return null;
				const extension = photo.path.split('.').pop().toLowerCase().replace('jpeg', 'jpg');
				files.push({ ...photo.entry, name: `Photos/${String(index + 1).padStart(2, '0')}-${name}.${extension}` });
			}
			return files;
		};
		const full = select('1080');
		const light = videos.length ? select('720') : null;
		if (!full || (videos.length && !light)) {
			console.warn(`Vocalist archive skipped for ${slug} (${audience}): a file has no verified checksum. Run node tools/vocalist-package-checksums.mjs`);
			continue;
		}
		const label = videos.length ? '1080p' : 'photos';
		const catalogue = {
			timestamp,
			archiveName: `LCBAND-promo-${name}-${label}.zip`,
			files: full,
			bytes: archiveBytes(full),
			videoCount: videos.length,
			photoCount: photos.length,
			variants: light ? { '720': { archiveName: `LCBAND-promo-${name}-720p.zip`, files: light, bytes: archiveBytes(light) } } : {},
		};
		catalogue.version = `artist-${createHash('sha256').update(JSON.stringify(catalogue)).digest('hex').slice(0, 16)}`;
		(bySlug[slug] ||= {})[audience] = catalogue;
		list.push({ file: `promo-package-artist-${slug}${audience === 'ru' ? '' : '-international'}.json`, catalogue });
	}
	return { bySlug, list };
}
