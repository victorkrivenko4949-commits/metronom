const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chromium' });
  const page = await (await browser.newContext({ viewport: { width: 375, height: 800 } })).newPage();
  await page.goto('http://localhost:3000');
  await page.click('#tabTraining');
  await page.click('#trCardList .card >> nth=0');
  await page.locator('.tr-levels .primary >> nth=0').click();
  await page.waitForTimeout(300);
  // Ответ — midi ноты со стана (две октавы: C3..B4)
  const midiNow = () => page.$eval('[data-role="core"] svg.tr-staff', el => Number(el.dataset.midi));
  const coreLbl = async () => page.$eval('[data-role=core]', el => el.getAttribute('aria-label')).catch(() => null);
  const accTxt = () => page.textContent('[data-role=acc]').catch(() => null);
  const playRound = async () => {
    let iter = 0;
    let acc = null;
    while (true) {
      iter++;
      if (iter > 40) throw new Error('round did not finish');
      const lbl = await coreLbl();
      if (!lbl || !/Нота /.test(lbl)) return acc;
      const midi = await midiNow();
      await page.locator(`.piano .pkey[data-midi="${midi}"]`).click();
      await page.waitForTimeout(60);
      acc = await accTxt() || acc;
    }
  };
  // Round 1: all correct
  const acc1 = await playRound();
  // Round 2 (Ещё раз): answer correct, then replay the same answered prompt via back-arrow + re-answer, then finish
  await page.click('[data-role=again]');
  await page.waitForSelector('[data-role="core"] svg.tr-staff', { timeout: 5000 });
  // first prompt
  const midi1 = await midiNow();
  await page.locator(`.piano .pkey[data-midi="${midi1}"]`).click();
  await page.waitForTimeout(100);
  const accMid = await page.textContent('[data-role=acc]');
  const progMid = await page.textContent('[data-role=progress]');
  // replay prompt 1: go back then forward, then answer again
  await page.click('[data-role=prev]'); await page.waitForTimeout(80);
  await page.click('[data-role=next]'); await page.waitForTimeout(80);
  const midi2 = await midiNow();
  const fbBefore = await page.textContent('[data-role=feedback]');
  await page.locator(`.piano .pkey[data-midi="${midi2}"]`).click();
  await page.waitForTimeout(100);
  const fbAfter = await page.textContent('[data-role=feedback]');
  const accReplay = await page.textContent('[data-role=acc]');
  const streak = await page.textContent('[data-role=streak]');
  console.log('ACC ROUND 1', acc1);
  console.log(JSON.stringify({ accMid, progMid, fbBefore, fbAfter, accReplay, streak }, null, 1));
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
