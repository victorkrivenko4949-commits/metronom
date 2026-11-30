const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chromium' });
  const context = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const page = await context.newPage();
  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.click('#tabTraining');
  await page.click('#trCardList .card >> nth=0');
  await page.locator('.tr-intro [data-start], .tr-intro button >> nth=0').first().click();
  await page.waitForTimeout(200);
  // Первое задание: midi и ключ со стана, число клавиш пианино (две октавы)
  const ans = await page.evaluate(() => {
    const el = document.querySelector('[data-role="core"] svg.tr-staff');
    return el
      ? { midi: Number(el.dataset.midi), clef: el.dataset.clef, count: document.querySelectorAll('.piano .pkey').length }
      : null;
  });
  console.log('FIRST', JSON.stringify(ans));
  // Жмём верную клавишу несколько раз подряд — прогресс должен дойти до конца
  const midiNow = () => page.$eval('[data-role="core"] svg.tr-staff', el => Number(el.dataset.midi));
  for (let i = 0; i < 14; i++) {
    const midi = await midiNow().catch(() => null);
    if (midi === null) break;
    await page.click(`.piano .pkey[data-midi="${midi}"]`);
    await page.waitForTimeout(100);
    const fb = await page.textContent('[data-role="feedback"]').catch(() => null);
    const prog = await page.textContent('[data-role="progress"]').catch(() => null);
    console.log(midi, '->', prog, '|', fb && fb.slice(0, 30));
    if (await page.locator('.tr-summary').count()) break;
  }
  await context.close(); await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
