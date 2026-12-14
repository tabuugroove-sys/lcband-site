import { readFileSync } from 'node:fs';

const eventCovers = JSON.parse(readFileSync(new URL('./eventCovers.json', import.meta.url), 'utf8'));
// Leave the home pages on the approved red campaign photo. Language pairs
// share photographs without text, rather than sharing a single site-wide ad.
const images = {
  '/about/': 'hero/hq-20261029-about-1920.webp',
  '/programs/': 'photos/themes.jpg',
  '/vocalists/': 'photos/vocalists.jpg',
  '/artists/': 'photos/author-music-stage.jpg',
  '/formats/': 'photos/concert-event.jpg',
  '/events/': 'photos/birthday-guests-on-stage-live-band.jpg',
  '/repertoire/': 'photos/concert-teddi.jpg',
  '/riders/': 'photos/concert-10k.jpg',
  '/costumes/': 'costumes/gold.jpg',
  '/agencies/': 'photos/clients.jpg',
  '/privacy/': 'photos/hero-studio.jpg',
  '/blog/': 'photos/concert-moscow.jpg',
  '/blog/kaver-gruppa-ili-didzhej/': 'photos/corporate-dancefloor-live-cover-band.jpg',
  '/blog/skolko-stoit-kaver-gruppa/': 'photos/concert-big.jpg',
  '/blog/kaver-gruppa-vzhivuyu-ili-pod-plejbek/': 'photos/sax-band-show-dj-knobs-original-faces.jpg'
};
for (const [slug, cover] of Object.entries(eventCovers)) {
  images['/events/' + slug + '/'] = 'photos/' + cover.image;
}
const previews = {};
for (const [path, image] of Object.entries(images)) {
  previews[path] = previews['/en' + path] = 'assets/' + image;
}
export default {
  ...previews,
  '/en/formats/choir-collab/': 'assets/photos/corporate-employee-interactive-live-band.jpg',
  '/en/formats/home-band/': 'assets/photos/corporate.jpg',
  '/en/formats/karaoke/': 'assets/photos/wedding-family-guest-performance-live-band.jpg',
  '/en/formats/welcome/': 'assets/photos/sax-day.jpg',
  '/en/formats/gitarist-u-kostra/': 'assets/photos/formats/gitarist-u-kostra/yuriy-shurkhovetskiy-gitarist-u-kostra.webp'
};
