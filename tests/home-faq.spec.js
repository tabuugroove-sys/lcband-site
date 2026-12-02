import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Home FAQ: a question opens its answer smoothly and several answers can stay
// open at once (Mikhail, 29.11). Copy lives in src/_data/homeFaq.json.
const copy = JSON.parse(readFileSync(new URL('../src/_data/homeFaq.json', import.meta.url), 'utf8'));
const items = page => page.locator('#faq details.faq__item');
const snapshot = (page, index, click = false) => items(page).nth(index).evaluate((item, press) => {
	if (press) item.querySelector('summary').click();
	const panel = item.querySelector('.faq__a');
	return {
		open: item.open,
		closing: item.classList.contains('is-closing'),
		moving: panel.getAnimations().map(animation => animation.effect.getTiming().duration),
		height: panel.getBoundingClientRect().height,
	};
}, click);

test.beforeEach(async ({ page }) => {
	await page.route('**/*.mp4*', route => route.abort());
});

for (const path of ['/', '/en/']) {
	test(`${path} shows every question from the data file before the booking block and repeats them in FAQPage markup`, async ({ page }) => {
		const expected = copy[path === '/en/' ? 'en' : 'ru'].items.map(item => item.q);
		expect(expected.length).toBe(copy.ru.items.length);
		await page.goto(path);
		await expect(items(page)).toHaveCount(expected.length);
		await expect(page.locator('#faq details[open]')).toHaveCount(0);
		expect(await page.evaluate(() => Boolean(document.querySelector('#faq').compareDocumentPosition(document.querySelector('#book')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);

		const questions = await page.locator('#faq .faq__q-text').allInnerTexts();
		expect(questions).toEqual(expected);
		const schema = await page.locator('script[type="application/ld+json"]').evaluateAll(scripts =>
			scripts.map(script => JSON.parse(script.textContent)).find(entry => entry['@type'] === 'FAQPage'));
		expect(schema.mainEntity.map(entry => entry.name)).toEqual(questions);
		expect(schema.mainEntity.every(entry => entry.acceptedAnswer.text.length > 20)).toBe(true);
		if (path === '/en/') expect(await page.locator('#faq').innerText()).not.toMatch(/[А-Яа-яЁё]/);
	});
}

test('a question opens its answer gradually, keeps the others open and closes again', async ({ page }) => {
	await page.goto('/');
	await page.locator('#faq').scrollIntoViewIfNeeded();

	const opening = await snapshot(page, 0, true);
	expect(opening.open).toBe(true);
	expect(opening.moving).toEqual([400]);
	await expect.poll(async () => (await snapshot(page, 0)).moving.length).toBe(0);
	expect((await snapshot(page, 0)).height).toBeGreaterThan(40);
	await expect(items(page).nth(0).locator('.faq__a')).toContainText('цена складывается из состава');

	await snapshot(page, 3, true);
	await expect.poll(async () => (await snapshot(page, 3)).moving.length).toBe(0);
	await expect(page.locator('#faq details[open]')).toHaveCount(2);

	const closing = await snapshot(page, 0, true);
	expect(closing).toMatchObject({ open: true, closing: true, moving: [400] });
	await expect.poll(async () => (await snapshot(page, 0)).open).toBe(false);
	expect((await snapshot(page, 0)).closing).toBe(false);
	await expect(page.locator('#faq details[open]')).toHaveCount(1);
});

test('answers open at once under reduced motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	await page.locator('#faq').scrollIntoViewIfNeeded();
	const opened = await snapshot(page, 1, true);
	expect(opened.open).toBe(true);
	expect(opened.moving).toEqual([]);
	expect(opened.height).toBeGreaterThan(40);
});
