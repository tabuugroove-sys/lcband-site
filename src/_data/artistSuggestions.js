import fs from 'node:fs';

const read = file => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const residents = read('./residentArtists.json');
const hidden = new Set(read('./hiddenResidentIds.json'));
const singers = read('./vocalists.json');
const cards = {};
function card(id, href, photo, name, label, nameEn, labelEn, hrefEn) {
  cards[id] = {href, photo, name, label, nameEn, labelEn, hrefEn};
}
const residentLinks = {
  anna: '/promo/erhu/', aleksey: '/aleksey-osichev-live/',
  raim: '/piano/karaoke/', sergey: '/piano/karaoke-sergey/',
};
for (const a of residents) {
  const href = residentLinks[a.id] || '/residents/' + a.id + '/';
  const cover = a.id === 'sergey' ? '/assets/vocalists/residents/covers-20261204/sergey.webp' : a.cardCover || a.cover;
  const en = a.id === 'yuriy' ? '/en/formats/gitarist-u-kostra/' : href.startsWith('/piano/') ? '/en' + href : null;
  card(a.id, href, cover, a.name, a.role, a.en, a.roleEn, en);
}
const voices = {
  irina: ['Лид-вокал','Lead vocals'], stas: ['Вокал и MC','Vocals & MC'],
  teddy: ['Вокал и латина','Latin vocals'], laz: ['Вокал и рэп','Vocals & rap'],
};
for (const v of singers) {
  const href = '/vocalists/' + v.slug + '/';
  const photo = v.slug === 'stas' ? 'stas-2026-10' : v.slug;
  const [ru,en] = voices[v.slug] || [v.role, 'Vocals'];
  card(v.slug, href, '/assets/vocalists/' + photo + '.jpg', v.name, ru, v.nameLatin || v.name, en, '/en' + href);
}
card('pavel','/pavel-kirsuber/','/pavel-kirsuber/media/pavel-acoustic.webp','Павел','Песни под гитару');
card('band','/','/assets/photos/concert-big.jpg','Luxury Cover Band','Кавер-группа','Luxury Cover Band','Live band','/en/');
card('sax','/sax/','/assets/photos/sax.jpg','Саксофон','Welcome и танцпол','Saxophone','Welcome & dance floor','/en/sax/');
card('leo','/sax/leo-sax/','/assets/leo-sax/hero/leo-sax-hero-mobile-640.webp','Leo Sax','Саксофонист','Leo Sax','Saxophonist','/en/sax/leo-sax/');
card('stereo','/sax/stereo-sax/','/assets/stereo-sax/hero/stereo-sax-hero-mobile-640.webp','Stereo Sax','Саксофон и DJ','Stereo Sax','Saxophone & DJ','/en/sax/stereo-sax/');
card('jazz','/programs/jazz/','/assets/jazz-irina/coco-sax-and-drums.webp','Джаз-бенд','Живой джаз','Jazz band','Live jazz','/en/programs/jazz/');
card('irinaJazz','/programs/jazz-irina/','/assets/jazz-irina/irina-jazz-sunny-portrait-v4.webp','Ирина','Джазовый вокал','Irina','Jazz vocals','/en/programs/jazz-irina/');
card('piano','/piano/raim/','/assets/piano/raim-hero-640.webp','RAIM','Сольный рояль');

const pages = {};
function group(path, ids, title, {rail=false, dark=false, english=false}={}) {
  const items = [];
  for (const id of ids) {
    const c = cards[id];
    if (!c || hidden.has(id)) continue;
    const href = english ? c.hrefEn : c.href;
    if (!href || href === path || items.some(i=>i.href===href)) continue;
    items.push({href,photo:c.photo,name:english?c.nameEn:c.name,label:english?c.labelEn:c.label});
    if (!rail && items.length===4) break;
  }
  pages[path] = {items,title,rail,dark,english};
}
const voiceTitle = ['Другие','вокалисты.'];
const jazzTitle = ['Ещё больше','джаза.'];
const formatTitle = ['Ещё для вашего','мероприятия.'];
const pianoTitle = ['Рояль, гитара','и живой вокал.'];
const jazzPicks = ['jack','old-money','irinaJazz','jazz','leo','stereo'];
const byResident = {
  yuriy: ['pavel','raim','sergey','band'],
  raim: ['sergey','aleksey','yuriy','irina'],
  sergey: ['raim','aleksey','pavel','yuriy'],
  alisa: ['irina','karina','stas','aleksey','teddy'],
  karina: ['alisa','irina','aleksey','stas','teddy'],
  gabriel: ['teddy','laz','stas','irina'],
  aleksey: ['stas','irina','jack','alisa','teddy'],
  jack: jazzPicks, 'old-money': jazzPicks,
};
for (const {id} of residents) {
  if (id==='anna') continue;
  const piano = id==='raim' || id==='sergey';
  const title = id==='yuriy' ? formatTitle : piano ? pianoTitle : byResident[id]===jazzPicks ? jazzTitle : voiceTitle;
  const path = id==='aleksey' ? residentLinks.aleksey : '/residents/' + id + '/';
  group(path,byResident[id] || ['irina','stas','teddy','laz'],title,{dark:true});
  if (piano) {
    group(cards[id].href,byResident[id],pianoTitle);
    group(cards[id].hrefEn,['raim','sergey','irina','stas','teddy'],['Piano karaoke','and live vocals.'],{english:true});
  }
}
const otherVoices = {
  irina:['alisa','karina','stas','teddy','laz'], stas:['aleksey','teddy','laz','irina'],
  teddy:['gabriel','laz','stas','irina'], laz:['teddy','gabriel','stas','irina'],
};
for (const {slug} of singers) {
  const picks = otherVoices[slug] || Object.keys(voices);
  group(cards[slug].href,picks,voiceTitle);
  group(cards[slug].hrefEn,picks.concat(Object.keys(voices)),['Other','vocalists.'],{english:true});
}
for (const id of ['jazz','irinaJazz']) {
  group(cards[id].href,jazzPicks,jazzTitle,{dark:id==='irinaJazz'});
  group(cards[id].hrefEn,['irinaJazz','jazz','leo','stereo','sax'],['More','jazz.'],{english:true});
}
for (const id of ['sax','leo','stereo']) {
  const saxes = ['leo','stereo','sax'].filter(key=>key!==id);
  group(cards[id].href,[...saxes,'jazz','old-money','anna','yuriy','raim','band'],['Саксофон','и другие форматы.'],{rail:true});
  group(cards[id].hrefEn,[...saxes,'jazz','irinaJazz','raim','sergey','teddy','band'],['Saxophone','and more.'],{rail:true,english:true});
}
export default pages;
