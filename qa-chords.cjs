const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: 'chromium',
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  const context = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });

  // Вкладка и сетка
  await page.click('#tabChords');
  const info = await page.evaluate(() => ({
    viewHidden: document.getElementById('chordsView').hidden,
    metHidden: document.getElementById('metronomeView').hidden,
    trainHidden: document.getElementById('trainingView').hidden,
    tunerHidden: document.getElementById('tunerView').hidden,
    cards: document.querySelectorAll('.ch-card').length,
    chips: document.querySelectorAll('.ch-chip').length,
  }));
  console.log('TAB', JSON.stringify(info));
  await page.screenshot({ path: '../qa-chords-mobile.png', fullPage: false });

  // Фильтры: порядок чипов: Все, Мажор, Минор, Септаккорды, Сус, Секстаккорды | Все формы, Без барре, С барре
  await page.click('.ch-chip >> nth=2'); // Минор
  const filtered = await page.evaluate(() => ({
    cards: document.querySelectorAll('.ch-card').length,
    first: document.querySelector('.ch-card .ch-sub') ? document.querySelector('.ch-card .ch-sub').textContent : null,
  }));
  console.log('FILTERED min', JSON.stringify(filtered));
  await page.click('.ch-chip >> nth=7'); // Без барре
  const openOnly = await page.evaluate(() => ({
    cards: document.querySelectorAll('.ch-card').length,
    subs: [...document.querySelectorAll('.ch-card .ch-sub')].slice(0, 3).map(e => e.textContent),
  }));
  console.log('FILTERED open', JSON.stringify(openOnly));
  await page.click('.ch-chip >> nth=5'); // Секстаккорды (проверка новых групп)
  const sixCount = await page.evaluate(() => document.querySelectorAll('.ch-card').length);
  console.log('FILTERED six', sixCount);

  // Сброс фильтров, клик по аккорду
  await page.click('.ch-chip >> nth=0');
  await page.click('.ch-chip >> nth=6'); // "Все формы"
  const counts = await page.evaluate(() => document.querySelectorAll('.ch-card').length);
  console.log('CARDS ALL', counts);

  // Поиск по аккордам
  const search = async q => {
    await page.fill('#chSearch', q);
    return page.evaluate(() => ({
      cards: document.querySelectorAll('.ch-card').length,
      names: [...document.querySelectorAll('.ch-card .ch-name')].slice(0, 4).map(e => e.textContent),
      count: document.getElementById('chSearchCount').textContent,
      empty: !!document.querySelector('.ch-empty'),
    }));
  };
  console.log('SEARCH am', JSON.stringify(await search('Am')));
  console.log('SEARCH до минор', JSON.stringify(await search('до минор')));
  console.log('SEARCHsus', JSON.stringify(await search('sus')));
  console.log('SEARCH Фь', JSON.stringify(await search('Фь')));
  console.log('SEARCH zzzz', JSON.stringify(await search('zzzz')));
  console.log('SEARCH empty', JSON.stringify(await search('')));
  await page.click('.ch-card >> nth=0');
  await page.waitForTimeout(400);

  // Распознавание: микрофон (фейковый)
  await page.click('#chDetectBtn');
  await page.waitForTimeout(800);
  const det = await page.evaluate(() => ({
    btn: document.getElementById('chDetectBtn').textContent,
    errHidden: document.getElementById('chDetectError').hidden,
    name: document.getElementById('chDetName').textContent,
    chromaBars: document.querySelectorAll('#chChroma span').length,
  }));
  console.log('DETECT', JSON.stringify(det));
  await page.click('#chDetectBtn'); // выключить
  await page.waitForTimeout(200);
  console.log('DETECT OFF', await page.evaluate(() => document.getElementById('chDetectBtn').textContent));

  // Проверка загрузки сэмпла рояля (нужна сеть)
  const ps = await page.evaluate(() => ({ status: window.PianoSound.status() }));
  console.log('PIANOSOUND', JSON.stringify(ps));

  // Переключение вкладок туда-обратно
  await page.click('#tabTraining');
  const back = await page.evaluate(() => ({
    chordsHidden: document.getElementById('chordsView').hidden,
    trainHidden: document.getElementById('trainingView').hidden,
  }));
  console.log('SWITCH', JSON.stringify(back));

  // Десктопный скриншот аккордов
  const dpage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await dpage.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await dpage.click('#tabChords');
  await dpage.waitForTimeout(300);
  await dpage.screenshot({ path: '../qa-chords-desktop.png', fullPage: false });

  console.log('ERRORS', JSON.stringify(errors));
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
