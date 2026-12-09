import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const htmlEscapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = text => text.replace(/[&<>"]/g, char => htmlEscapes[char]);

export function renderRiderBuilder(lang, site, ridersUrl) {
  const international = lang === 'en';
  const messages = JSON.parse(read(`messages.${lang}.json`));
  const whatsapp = international ? site.whatsapp : site.whatsappRu;
  const phone = new URL(whatsapp).pathname.slice(1);
  const copy = {
    ...messages,
    whatsapp,
    telegram: international ? site.telegramIntl : 'https://t.me/LuxuryBand_ru',
    phone: '+' + phone,
    displayPhone: international ? '+971 50 277 6169' : '+7 916 711-14-44',
  };
  const html = {...copy, lang, ridersUrl, canonical: site.url + (international ? '/en/riders/' : '/riders/')};
  return read('index.html')
    .replace(/{{ rider\.(\w+) }}/g, (_, key) => escapeHtml(html[key]))
    .replace('@@RIDER_MESSAGES@@', () => JSON.stringify(copy).replace(/</g, '\\u003c'));
}
