const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chromium' });
  async function shot(width, height, path, wantClef) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
    await page.click('#tabTraining');
    await page.click('#trCardList .card >> nth=0');
    await page.locator('.tr-intro button >> nth=0').first().click();
    for (let i = 0; i < 25; i++) {
      await page.waitForTimeout(120);
      const clef = await page.evaluate(() => {
        const el = document.querySelector('[data-role="core"] svg.tr-staff');
        return el ? el.dataset.clef : null;
      });
      if (clef === wantClef) break;
      const midi = await page.evaluate(() => Number(document.querySelector('[data-role="core"] svg.tr-staff').dataset.midi));
      await page.click(`.piano .pkey[data-midi="${midi}"]`);
    }
    await page.screenshot({ path });
    await page.close();
  }
  await shot(375, 800, '../qa-tr-bass-mobile.png', 'bass');
  await shot(375, 800, '../qa-tr-treble-mobile.png', 'treble');
  await shot(1280, 900, '../qa-tr-desktop.png', 'bass');
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
