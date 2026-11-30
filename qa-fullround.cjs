const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chromium' });
  const context = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.click('#tabTraining');
  await page.click('#trCardList .card >> nth=0');
  await page.locator('.tr-levels .primary >> nth=0').click();
  await page.waitForTimeout(300);
  // Ответ читается прямо со стана: data-midi ноты (две октавы: C3..B4)
  const midiNow = () => page.$eval('[data-role="core"] svg.tr-staff', el => Number(el.dataset.midi));
  let attempts = 0;
  while (attempts < 40) {
    const midi = await midiNow().catch(() => null);
    if (midi === null) { console.log('no staff at attempt', attempts); break; }
    await page.click(`.piano .pkey[data-midi="${midi}"]`);
    await page.waitForTimeout(120);
    attempts++;
    if (await page.locator('.tr-summary').count()) break;
  }
  console.log('ATTEMPTS', attempts);
  console.log('SUMMARY', (await page.locator('.tr-summary').innerText().catch(() => '-')).replace(/\n/g, ' | '));
  await page.screenshot({ path: '../qa-summary.png' });
  await page.click('#trBack');
  console.log('CARDS RECORDS', (await page.locator('#trCardList .card').first().innerText()).replace(/\n/g, ' | '));
  console.log('ERRORS', JSON.stringify(errors));
  await context.close(); await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
