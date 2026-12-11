import { test, expect } from '@playwright/test';

const hrefs = ['/pavel-kirsuber/', '/piano/karaoke/', '/piano/karaoke-sergey/', '/'];
const names = ['Павел', 'RAIM', 'Сергей', 'Luxury Cover Band'];
const target = process.env.YURIY_TEST_ORIGIN || '';
const sizes = [[320,568,2],[390,844,2],[768,1024,2],[900,900,2],[901,900,4],[1024,768,4],[1440,900,4],[1920,1080,4]];

for (const [width,height,columns] of sizes) {
  test('Yuriy recommendations ' + width + 'x' + height, async ({ page }) => {
    await page.setViewportSize({width,height});
    await page.goto(target + '/residents/yuriy/', {waitUntil:'domcontentloaded'});
    const grid=page.locator('.yuriy-related__grid'), cards=grid.locator('a');
    await grid.scrollIntoViewIfNeeded();
    await expect(cards).toHaveCount(4);
    await expect(cards.locator('h3')).toHaveText(names);
    expect(await cards.evaluateAll(els=>els.map(el=>el.getAttribute('href')))).toEqual(hrefs);
    await page.evaluate(()=>document.fonts.ready);
    const boxes=await cards.evaluateAll(els=>els.map(el=>{
      const r=el.getBoundingClientRect(),img=el.querySelector('img').getBoundingClientRect();
      const title=el.querySelector('h3'),label=el.querySelector('.yuriy-related__label');
      return {x:r.x,y:r.y,w:r.width,h:r.height,iw:img.width,ih:img.height,
        captionsFit:[title,label].every(n=>{const b=n.getBoundingClientRect();return b.top>=r.top && b.bottom<=r.bottom+1 && n.scrollWidth<=n.clientWidth+1;})};
    }));
    expect(new Set(boxes.map(b=>Math.round(b.x))).size).toBe(columns);
    expect(new Set(boxes.map(b=>Math.round(b.y))).size).toBe(4/columns);
    for(const b of boxes){
      expect(b.w).toBeGreaterThan(100);
      expect(Math.abs(b.w-b.h)).toBeLessThan(1);
      expect(Math.abs(b.iw-b.w)+Math.abs(b.ih-b.h)).toBeLessThan(2);
      expect(Math.abs(b.w-boxes[0].w)).toBeLessThan(1);
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x+b.w).toBeLessThanOrEqual(width+1);
      expect(b.captionsFit).toBe(true);
    }
    await expect(page.locator('.hero-actions [download="Yuriy-Promo.zip"]')).toContainText('26,9');
    expect(await page.locator('#video [data-player-src]').evaluateAll(es=>new Set(es.map(e=>e.href)).size)).toBe(6);
    if(target){
      await expect.poll(()=>cards.locator('img').evaluateAll(es=>es.every(e=>e.complete && e.naturalWidth>0))).toBe(true);
    }
  });
}
