#!/usr/bin/env node
// Fails the build when a built page would render unstyled or links to something that is not there.
// 02.12.2026: /vocalists/ shipped without /styles.css (a section stylesheet replaced it) and the owner saw a bare page.
//
//   node tools/check-pages.mjs [--site _site]
//
// For every built HTML page under _site (pages = files named index.html or *.html that carry <html>):
//   1. a page built with the base layout (<meta name="lcb-layout" content="base">) links /styles.css (any ?v=);
//      any other page (standalone promo pages with their own CSS) has at least one stylesheet that resolves or an
//      inline <style>;
//   2. every local stylesheet, script, preload and image src/href resolves to a file in _site;
//   3. every local <a href> resolves to a file / directory index in _site (external, mailto:, tel:, #anchors skipped).
// Exit 1 with one line per problem.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';

const args = process.argv.slice(2);
const site = args.includes('--site') ? args[args.indexOf('--site') + 1] : '_site';

function walk(dir, out = []) {
	for (const name of readdirSync(dir)) {
		const p = join(dir, name);
		const st = statSync(p);
		if (st.isDirectory()) walk(p, out);
		else if (name.endsWith('.html')) out.push(p);
	}
	return out;
}

function resolveLocal(url, pageFile) {
	let path = url.split('#')[0].split('?')[0];
	if (!path) return true;
	try { path = decodeURIComponent(path); } catch { /* keep raw */ }
	const base = path.startsWith('/') ? join(site, path) : join(dirname(pageFile), path);
	if (existsSync(base) && statSync(base).isFile()) return true;
	if (existsSync(join(base, 'index.html'))) return true;
	if (!path.endsWith('/') && existsSync(base + '.html')) return true;
	return false;
}

const isLocal = (u) => u && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|data:|\{\{)/i.test(u);
// /s/<key> is an Apache route, not a directory produced by Eleventy.
// Validate its built dependencies; do not exempt the entire /s/ prefix.
let share;
function shareLinkProblem(key, href) {
	if (!share) {
		const read = (p) => existsSync(join(site, p)) ? readFileSync(join(site, p), 'utf8') : '';
		const rules = read('.htaccess').split(/\r?\n/);
		share = {
			routed: rules.some(line => line.trim().startsWith('RewriteRule ^s/([a-z0-9]{1,7})/?$ https://luxuryband.ru/embed/card.php?clip=$1 ')),
			handler: existsSync(join(site, 'embed/card.php')) && existsSync(join(site, 'embed/index.html')),
			cards: JSON.parse(read('embed/cards.json') || '{}'),
			media: new Set(JSON.parse(readFileSync(new URL('../media/manifest.json', import.meta.url), 'utf8')).files.map(f => '/' + f.path))
		};
	}
	if (!share.routed || !share.handler) return 'missing short-link route or player';
	if (!Object.hasOwn(share.cards, key)) return 'unknown video short-link key';
	const card = share.cards[key];
	if (!/^\/assets\/video\/mp4\/[\w.-]+\.mp4$/i.test(card.src) ||
		(!share.media.has(card.src) && !existsSync(join(site, card.src)))) return 'missing short-link video';
	const lang = new URL(href, 'https://luxuryband.ru').searchParams.get('lang') || 'ru';
	const poster = lang === 'ru' ? card.poster : card.posterEn || card.poster;
	if (!poster || !/^\/assets\//.test(poster) || !resolveLocal(poster, join(site, 'index.html'))) return 'missing short-link poster';
	return null;
}
const problems = [];
let pages = 0;

for (const file of walk(site)) {
	const html = readFileSync(file, 'utf8');
	if (!/<html[\s>]/i.test(html)) continue;            // fragments, embeds
	if (/^\/?(?:yandex_|google)[a-z0-9]+\.html$/i.test(relative(site, file))) continue;  // search-console verification files
	if (/<meta[^>]+http-equiv=["']refresh["']/i.test(html)) continue;  // redirect stubs
	pages++;
	const page = '/' + relative(site, file).replace(/index\.html$/, '');
	const sheets = [...html.matchAll(/<link\b[^>]*rel=["']?stylesheet["']?[^>]*>/gi)]
		.map((m) => (m[0].match(/href=["']([^"']+)["']/i) || [])[1]).filter(Boolean);
	const baseLayout = /<meta[^>]+name=["']lcb-layout["'][^>]+content=["']base["']/i.test(html);
	const hasInline = /<style\b[^>]*>[^<]{200,}/i.test(html);
	if (baseLayout && !sheets.some((h) => /^\/styles\.css(?:\?|$)/.test(h))) {
		problems.push(`${page}: no /styles.css stylesheet (would render unstyled); stylesheets: ${sheets.join(', ') || 'none'}`);
	} else if (!baseLayout && !hasInline && !sheets.some((h) => isLocal(h) && resolveLocal(h, file) && !/video-(share|lightbox)/.test(h))) {
		problems.push(`${page}: standalone page without its own stylesheet; stylesheets: ${sheets.join(', ') || 'none'}`);
	}
	const assets = [
		...sheets,
		...[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((m) => m[1]),
		...[...html.matchAll(/<link\b[^>]*rel=["']?(?:preload|icon|apple-touch-icon|manifest)["']?[^>]*>/gi)]
			.map((m) => (m[0].match(/href=["']([^"']+)["']/i) || [])[1]),
		...[...html.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((m) => m[1]),
	].filter(isLocal);
	for (const a of new Set(assets)) if (!resolveLocal(a, file)) problems.push(`${page}: missing asset ${a}`);
	const links = [...html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)].map((m) => m[1]).filter(isLocal);
	// Media files (video, photos, zips, pdf) are uploaded to the host outside git; media:check verifies those.
	for (const l of new Set(links)) {
		const shareMatch = /^\/s\/([a-z0-9]{1,7})\/?(?:[?#].*)?$/.exec(l);
		if (shareMatch) {
			const reason = shareLinkProblem(shareMatch[1], l);
			if (reason) problems.push(`${page}: ${reason}: ${l}`);
			continue;
		}
		if (/\.(mp4|webm|mov|zip|jpe?g|png|webp|avif|pdf)(?:[?#]|$)/i.test(l)) continue;
		if (!resolveLocal(l, file)) problems.push(`${page}: broken link ${l}`);
	}
}

if (!pages) problems.push(`${site}: no pages found — build first (npm run preview)`);
for (const p of problems) console.error('check-pages: ' + p);
console.log(`check-pages: ${pages} pages, ${problems.length} problem(s)`);
process.exit(problems.length ? 1 : 0);
