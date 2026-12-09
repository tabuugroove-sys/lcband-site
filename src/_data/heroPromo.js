import fs from 'node:fs';

// Sizes for the home-page «Скачать промо» menu come from the same catalogue the
// package download script uses, so the labels cannot drift from the real files.
const catalogue = JSON.parse(fs.readFileSync(new URL('../../media/lcband-promo-package.json', import.meta.url), 'utf8'));
const REEL = 'promo-main-reel-4ef6085a27d4';

function reelBytes(quality) {
	if (quality === 2160) return catalogue.files.find(file => file.path.endsWith(`${REEL}-2160.mp4`))?.bytes;
	return catalogue.variants[String(quality)]?.files.find(file => file.path.endsWith(`${REEL}-${quality}.mp4`))?.bytes;
}

// Decimal units, as in the package buttons elsewhere on the site.
function size(bytes) {
	if (!bytes) throw new Error('heroPromo: size missing in media/lcband-promo-package.json');
	const text = bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2).replace('.', ',')} ГБ` : `${Math.round(bytes / 1e6)} МБ`;
	return text.replace(' ', ' ');
}

export default function () {
	return {
		reelFullHd: { size: size(reelBytes(1080)), href: `/assets/video/mp4/${REEL}-1080.mp4`, file: 'Luxury-Cover-Band-promo-1080p.mp4' },
		reel4k: { size: size(reelBytes(2160)), href: `/assets/video/mp4/${REEL}-2160.mp4`, file: 'Luxury-Cover-Band-promo-4K.mp4' },
		packageFullHd: { size: size(catalogue.variants['1080'].bytes), href: '/promo-package.php?quality=1080' },
		package4k: { size: size(catalogue.bytes), href: '/promo-package.php' },
	};
}
