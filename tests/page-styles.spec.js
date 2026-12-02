// @ts-check
// 02.12.2026: /vocalists/ shipped unstyled on phones (its section stylesheet replaced /styles.css).
// Every base-layout page must load /styles.css and actually render styled at phone width.
import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

function basePages(dir = '_site', out = []) {
	for (const name of readdirSync(dir)) {
		const p = join(dir, name);
		if (statSync(p).isDirectory()) basePages(p, out);
		else if (name === 'index.html' && /<meta[^>]+name=["']lcb-layout["'][^>]+content=["']base["']/i.test(readFileSync(p, 'utf8'))) {
			out.push('/' + relative('_site', p).replace(/index\.html$/, ''));
		}
	}
	return out;
}

const pages = basePages();

test('base-layout pages were found', () => {
	expect(pages.length).toBeGreaterThan(20);
});

for (const path of pages) {
	test(`styled at phone width: ${path}`, async ({ page }, info) => {
		test.skip(info.project.name !== 'Mobile Chrome', 'phone width is where the owner saw it');
		await page.route(/\.(mp4|webm|mov)(\?|$)/, (route) => route.abort());
		await page.goto(path, { waitUntil: 'domcontentloaded' });
		const state = await page.evaluate(async () => {
			const link = /** @type {HTMLLinkElement|null} */ (document.querySelector('link[rel="stylesheet"][href^="/styles.css"]'));
			if (link && !link.sheet) await new Promise((r) => { link.addEventListener('load', r, { once: true }); setTimeout(r, 5000); });
			const body = getComputedStyle(document.body);
			return { linked: !!link, loaded: !!(link && link.sheet), margin: body.margin, font: body.fontFamily };
		});
		expect(state.linked, 'links /styles.css').toBe(true);
		expect(state.loaded, '/styles.css loaded').toBe(true);
		// The browser default is an 8px body margin and a serif font: a styled page has neither.
		expect(state.margin).not.toBe('8px');
		expect(state.font.toLowerCase()).not.toMatch(/^"?times/);
	});
}
