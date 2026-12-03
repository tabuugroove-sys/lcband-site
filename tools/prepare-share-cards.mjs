// Refresh when adding videos or changing artwork: node tools/prepare-share-cards.mjs
// Only the small JPEG cards are published. No video is downloaded during deployment.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const data = key => read('src/_data/' + key + '.json');
const manifest = read('media/manifest.json');
const media = read('media/lcband-promo-package.json').videos;
const overrides = data('videoPosters');
const international = data('internationalMedia').posterOverrides;
const playlist = new Map(data('embedPlaylist').items.map(v => [v.slug, v]));
const river = new Map(data('programsRiver').rows.flatMap(r => r.tiles).map(v => [v.video, v]));
const idOf = value => path.basename(value || '').replace(/\.mp4$/, '').replace(/-(480|720|1080|2160)$/, '').replace(/-[0-9a-f]{12}$/, '');
const programs = entries => new Map(entries.flatMap(p => p.videos || []).map(v => [v.slug || idOf(v.src), v]));
const ru = programs([...data('programs'), data('gabrielCarnival')]), en = programs(data('enContent').programs);
const erhu = new Map(data('erhuVideos').map(v => [idOf(v.url), v]));
const files = new Map();
for (const {path: file} of manifest.files) {
  if (!/^assets\/video\/mp4\/[\w-]+\.mp4$/.test(file)) continue;
  const slug = idOf(file);
  if (!files.has(slug)) files.set(slug, []);
  files.get(slug).push(file);
}
const base = 'assets/video/posters/', out = base + 'share/';
fs.mkdirSync('src/' + out, {recursive:true});
const picture = (...candidates) => {
  for (let name of candidates.filter(Boolean)) {
    name = name.replace(/^\//, '');
    const variants = name.includes('/') ? [name] : ['.jpg','-1080.webp','-720.webp','.webp'].map(ext => base + name + ext);
    for (const variant of variants) for (const root of ['src/', 'standalone/']) if (fs.existsSync(root + variant)) return root + variant;
  }
};
const catalog = {}, codes = new Set();
for (const [slug, paths] of files) {
  let hash = 2166136261;
  for (const ch of slug) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  const code = (hash >>> 0).toString(36);
  if (codes.has(code)) throw Error('Share key collision: ' + slug);
  codes.add(code);
  const family = media[slug]?.family || slug;
  const src = [720,1080,480,2160].map(q => 'assets/video/mp4/'+family+'-'+q+'.mp4').find(p => paths.includes(p)) || paths[0];
  const a = playlist.get(slug) || {}, r = ru.get(slug) || {}, e = en.get(slug) || {}, riverItem = river.get(slug) || {}, instrument = erhu.get(slug) || {};
  const special = {'raim-piano-karaoke':'assets/piano/karaoke-poster.webp','raim-piano-promo':'assets/piano/raim-promo-poster.webp'};
  const common = picture(overrides.all[slug], slug, special[slug], 'assets/piano/'+slug+'.webp', instrument.poster, riverItem.src);
  const art = picture(overrides.ru[slug], a.poster, r.poster) || common;
  const alt = picture(overrides.en[slug], international[slug], a.posterIntl, e.poster) || art;
  function jpg(suffix, image) {
    const dest = 'src/' + out + slug + suffix + '.jpg';
    if (image) execFileSync('magick',[image+'[0]','-auto-orient','-thumbnail','1000x800>','-background','#121212','-alpha','remove','-colorspace','sRGB','-strip','-quality','82', dest]);
    else if (!fs.existsSync(dest)) {
      const local = 'src/' + src;
      const input = fs.existsSync(local) ? local : manifest.origin + '/' + src;
      const run = at => execFileSync('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-rw_timeout','12000000','-ss',at,'-i',input,'-frames:v','1','-vf',"scale='min(960,iw)':'min(720,ih)':force_original_aspect_ratio=decrease",'-q:v','4','-y',dest],{timeout:50000});
      run('0.5');
      if (!fs.existsSync(dest) || !fs.statSync(dest).size) run('0');
      if (!fs.existsSync(dest) || !fs.statSync(dest).size) throw Error('No video frame for ' + slug);
    }
    const version = overrides.all[slug];
    return '/' + out + slug + suffix + '.jpg' + (version ? '?v=' + encodeURIComponent(version) : '');
  }
  const poster = jpg('',art);
  const readable = slug.replaceAll('-', ' ').replace(/\b\w/g, ch => ch.toUpperCase());
  catalog[code] = {slug, src:'/'+src, title:r.title || a.title || riverItem.title || instrument.title || readable, titleEn:e.title || a.titleEn || readable, poster, ...(alt && alt!==art ? {posterEn:jpg('-en',alt)} : {})};
  if (slug==='teddy-live-lcband') console.log('Teddy: /s/'+code);
}
fs.writeFileSync('src/embed/cards.json',JSON.stringify(catalog)+'\n');
console.log('Prepared '+files.size+' share cards.');
