import { test, expect } from '@playwright/test';

for (const [path, technical, hospitality] of [
  ['/riders/', 'Технический райдер', 'Бытовой райдер'],
  ['/en/riders/', 'Technical rider', 'Hospitality rider'],
]) {
  test(`rider builder opens directly and exports the chosen lineup on ${path}`, async ({ page }) => {
    await page.goto(path);
    const builder = page.frameLocator('iframe[data-rider-builder]');
    await expect(page.locator('main .rider')).toHaveCount(0);
    await expect(builder.locator('#paper h2')).toHaveText(technical);
    await expect(builder.locator('#roles .role')).toHaveCount(12);
    await expect(builder.locator('#roles .role label > svg[aria-hidden="true"]')).toHaveCount(12);
    await expect(builder.locator('#roles img')).toHaveCount(0);
    await builder.locator('[data-preset="duet"]').click();
    for (const role of ['accordion', 'horns']) {
      await builder.locator(`[data-role="${role}"] input`).check();
    }
    for (const role of ['piano', 'upright', 'accordion', 'horns']) {
      const drawing = builder.locator(`.stage-plan [data-stage-art="${role}"] img`);
      await expect.poll(() => drawing.evaluate(image => image.naturalWidth)).toBeGreaterThan(70);
    }
    for (const [tab, title] of [['tech', technical], ['hospitality', hospitality]]) {
      await builder.locator(`#tab-${tab}`).click();
      await expect(builder.locator('#paper h2')).toHaveText(title);
      const result = page.waitForEvent('download');
      await builder.locator('#print').click();
      const file = await result;
      expect(file.suggestedFilename().normalize('NFC')).toContain(title);
      expect(await file.failure()).toBeNull();
    }
  });
}
