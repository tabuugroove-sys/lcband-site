import watchVideos from './watchVideos.js';

// Provide real link targets without changing the data-video lightbox.
const links = {ru: {}, en: {}};
for (const {lang, mediaSlug, url} of watchVideos) links[lang][mediaSlug] = url;
export default links;
