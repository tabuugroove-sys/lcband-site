import fs from 'node:fs';
const roster = JSON.parse(fs.readFileSync(new URL('./residentArtists.json', import.meta.url), 'utf8'));
export default roster.filter(a=>a.id !== 'aleksey' && a.id !== 'anna').flatMap(a=>['ru'].map(lang=>({
  ...a, lang, display:lang==='en'?a.en:a.name, instrument:lang==='en'?a.roleEn:a.role,
  intro:lang==='en'?a.aboutEn:a.about, url:(lang==='en'?'/en':'')+'/residents/'+a.id+'/'
})));
