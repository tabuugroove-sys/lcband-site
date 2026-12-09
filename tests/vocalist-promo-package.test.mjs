// A vocalist page archive holds exactly the videos and photos shown on that page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from '../tools/lib/vocalist-packages.mjs';

const read = relative => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));
const gallery = read('../src/_data/promoGallery.json').vocalists;
const allowed = new Set(read('../src/_data/internationalMedia.json').allowedVideos);
const master = read('../media/lcband-promo-package.json');
const php = fs.readFileSync(new URL('../src/promo-package.php', import.meta.url), 'utf8');
// The same path whitelist the download script enforces.
const whitelist = new RegExp(php.match(/preg_match\('~(.+?)~', \$entry\['path'\]\)/)[1].replace('\\A', '^').replace('\\z', '$'));
const { bySlug, list } = build();

assert(bySlug.teddy?.ru && bySlug.teddy?.international, 'Teddy has no page archive');
for (const [slug, audiences] of Object.entries(bySlug)) {
	for (const [audience, catalogue] of Object.entries(audiences)) {
		const media = gallery[slug];
		const videos = audience === 'ru' ? (media.videos || []) : (media.enVideos || []).concat(media.videos || []).filter(video => allowed.has(video.slug));
		const photos = (media.photos || []).map(photo => photo.original);
		assert.equal(catalogue.videoCount, videos.length);
		assert.equal(catalogue.photoCount, photos.length);
		for (const [quality, variant] of [['1080', catalogue], ...Object.entries(catalogue.variants)]) {
			const label = `${slug}/${audience}/${quality}`;
			assert.match(variant.archiveName, /^LCBAND-promo-[A-Za-z0-9-]+\.zip$/, label);
			const names = variant.files.map(file => file.name);
			assert.equal(new Set(names).size, names.length, `${label}: duplicate ZIP name`);
			const videoFiles = variant.files.filter(file => file.path.endsWith('.mp4'));
			const photoFiles = variant.files.filter(file => !file.path.endsWith('.mp4'));
			assert.equal(variant.files.length, videos.length + photos.length, `${label}: extra or missing files`);
			// Videos: the page's clips, in page order, never above the requested resolution.
			videoFiles.forEach((file, index) => {
				const family = master.videos[videos[index].slug]?.family || videos[index].slug;
				const match = file.path.match(/^assets\/video\/mp4\/(.+)-(\d+)\.mp4$/);
				assert(match && match[1] === family, `${label}: ${file.path} is not ${videos[index].slug}`);
				assert(Number(match[2]) <= 1080, `${label}: 4K file in a page archive`);
			});
			assert.deepEqual(photoFiles.map(file => file.path), photos, `${label}: photos differ from the page`);
			for (const file of variant.files) {
				assert.match(file.name, /^(Videos|Photos)\/[\x21-\x7e]+$/, `${label}: ${file.name}`);
				assert.match(file.path, whitelist, `${label}: ${file.path} is refused by promo-package.php`);
				assert(Number.isSafeInteger(file.bytes) && file.bytes > 0 && /^[0-9a-f]{8}$/.test(file.crc32) && /^[0-9a-f]{64}$/.test(file.sha256), `${label}: ${file.path} unverified`);
			}
			assert.equal(variant.bytes, 98 + variant.files.reduce((sum, file) => sum + file.bytes + 124 + 2 * Buffer.byteLength(file.name), 0));
		}
	}
}
// International archives never carry a clip that foreign pages do not show.
for (const { file, catalogue } of list.filter(item => item.file.endsWith('-international.json'))) {
	for (const entry of catalogue.files.filter(item => item.path.endsWith('.mp4'))) {
		const key = entry.name.replace(/^Videos\/\d+-/, '').replace(/-\d+p\.mp4$/, '');
		assert(allowed.has(key), `${file}: ${key} is not reviewed for international pages`);
	}
}
console.log(JSON.stringify({ ok: true, archives: list.map(item => item.file) }));
