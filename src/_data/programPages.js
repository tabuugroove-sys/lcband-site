import { readFileSync } from 'node:fs';

const load = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const legacy = load('legacyJazz.json');

// Only these pagination lists include the direct-link-only Old Money Band pages.
// The Russian Irina page has its own editorial template.
export default {
  ru: [...load('programs.json').filter(p => p.slug !== 'jazz-irina'), legacy.ru],
  en: [...load('enContent.json').programs, legacy.en],
};
