const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);

// ——— 1. Разметка вкладки «Аккорды» ———
test("разметка вкладки «Аккорды»", () => {
  assert.match(html, /id="tabChords"[^>]*aria-controls="chordsView"/);
  assert.match(html, /<main[^>]*id="chordsView"[^>]*role="tabpanel"/);
  assert.match(html, /id="chGrid"/);
  assert.match(html, /id="chDetectBtn"/);
  assert.match(html, /id="chSearch"/, "поле поиска аккордов");
});

// ——— 2. Чистая логика (через window.__CH_TEST__) ———
const chScript = scripts.find(s => s.includes("__CH_TEST__"));
assert.ok(chScript, "не найден скрипт аккордов");
const ch = (() => {
  const win = {};
  const doc = { getElementById: () => null };
  new Function("window", "document", chScript)(win, doc);
  return win.__CH_TEST__;
})();
assert.ok(ch, "window.__CH_TEST__ не создан");

test("позиции барре: ми- и ля-формы", () => {
  assert.equal(ch.eFret(5), 1, "F — барре на 1-м ладу (ми-форма)");
  assert.equal(ch.eFret(7), 3, "G — 3-й лад");
  assert.equal(ch.eFret(0), 8, "C — 8-й лад");
  assert.equal(ch.aFret(11), 2, "B — ля-форма на 2-м ладу");
  assert.equal(ch.aFret(0), 3, "C — ля-форма на 3-м ладу");
  assert.equal(ch.aFret(9), 0 + 12, "A — открытая (ля-форма не используется как барре)");
});

test("buildChords: полный набор, у каждого корня все качества, открытые и барре", () => {
  const all = ch.buildChords();
  assert.ok(all.length >= 230, "должно быть не меньше 230 форм");
  const qualities = Object.keys(ch.QUALITIES);
  for (let root = 0; root < 12; root++) {
    for (const q of qualities) {
      const forms = all.filter(c => c.root === root && c.quality === q);
      assert.ok(forms.length >= 2, `у ${ch.chordName(root, q)} меньше двух форм`);
      assert.ok(forms.some(c => c.kind !== "open"), `нет барре-формы у ${ch.chordName(root, q)}`);
    }
  }
  // открытые формы — только для классических аккордов
  const open = all.filter(c => c.kind === "open");
  assert.ok(open.length >= 38, "мало открытых форм");
  assert.ok(open.some(c => c.name === "C"), "нет открытого C");
  assert.ok(open.some(c => c.name === "Em"), "нет открытого Em");
  assert.ok(open.some(c => c.name === "F"), "нет лёгкого F без барре");
  assert.ok(open.some(c => c.name === "Asus2"), "нет открытого Asus2");
  assert.ok(open.some(c => c.name === "C6"), "нет открытого C6");
  assert.ok(open.some(c => c.name === "Am6"), "нет открытого Am6");
  // без барре не бывает G#m и т.п.
  assert.ok(!open.some(c => c.root === 8 && c.quality === "min"), "G#m не бывает открытым");
});

test("звуковой состав: каждая форма состоит только из нот аккорда", () => {
  const all = ch.buildChords();
  for (const c of all) {
    const pcs = new Set(c.midis.map(m => m % 12));
    const tpl = ch.QUALITIES[c.quality].tpl.map(t => (t + c.root) % 12);
    const fifth = (c.root + 7) % 12;
    // квинту в четырёхзвучных аккордах разрешено опускать (C7 x32310, C6 x32210)
    const canDrop5 = ch.QUALITIES[c.quality].tpl.length >= 4 && pcs.size >= 3;
    const missing = tpl.filter(t => !pcs.has(t) && !(t === fifth && canDrop5));
    assert.deepEqual(missing, [], `${c.name} ${c.kind} [${c.frets}]: не хватает нот ${missing}`);
    for (const p of pcs) assert.ok(tpl.includes(p), `${c.name} ${c.kind}: чужая нота pc${p}`);
    assert.ok(pcs.has(c.root), `${c.name} ${c.kind}: нет основного тона`);
  }
});

test("chordMidis: открытые струны звучат", () => {
  // открытый C (x32010): струна соль открыта — G (55) обязана звучать
  const c = ch.buildChords().find(x => x.name === "C" && x.kind === "open");
  assert.ok(c.midis.includes(55), "открытая струна G не входит в звучание C");
  assert.deepEqual(c.midis, [48, 52, 55, 60, 64]);
});

test("поиск: латиница, флаты, русские названия и раскладка", () => {
  const all = ch.buildChords();
  const find = q => all.filter(c => ch.matchesQuery(c, q.toLowerCase()));
  assert.ok(find("Am").some(c => c.name === "Am"), "Am по «am»");
  assert.ok(find("Am").every(c => c.root === 9), "«am» не находит чужих корней");
  assert.ok(find("Bb").some(c => c.name === "A#"), "A# по «bb»");
  assert.ok(find("до минор").some(c => c.name === "Cm"), "Cm по «до минор»");
  assert.ok(find("ля").some(c => c.name === "Am" || c.name === "A"), "«ля» находит аккорды ля");
  assert.ok(find("септ").some(c => c.name === "G7"), "«септ» находит септаккорды");
  assert.ok(find("sus").some(c => c.name === "Dsus2"), "«sus» находит сус-аккорды");
  assert.ok(find("Фь").some(c => c.name === "Am"), "русская раскладка «Фь» → Am");
  assert.equal(find("zzzz").length, 0, "мусорный запрос ничего не находит");
});

test("аккорды: лады и midi корректны", () => {
  const all = ch.buildChords();
  const f = all.find(c => c.name === "F" && c.kind === "barre-e");
  assert.deepEqual(f.frets, [1, 3, 3, 2, 1, 1], "F-барре: 133211");
  assert.deepEqual(f.barre, { from: 0, to: 5, fret: 1 });
  assert.deepEqual(f.midis, [41, 48, 53, 57, 60, 65], "F: E-A-D-G-B-e струны");
  const bm = all.find(c => c.name === "Bm");
  assert.ok(bm.frets.join(",") === "7,9,9,7,7,7" || bm.frets.join(",") === "-1,2,4,4,3,2", "Bm: барре или открытая ля-форма");
  const c = all.find(x => x.name === "C" && x.kind === "open");
  assert.deepEqual(c.frets, [-1, 3, 2, 0, 1, 0], "открытый C: x32010");
});

test("chordSVG: диаграмма содержит барре и маркеры", () => {
  const all = ch.buildChords();
  const f = all.find(c => c.name === "F" && c.kind === "barre-e");
  const svg = ch.chordSVG(f);
  assert.match(svg, /<rect[^>]*rx="5"/, "полоса барре");
  assert.match(svg, /<circle/, "точки прижатых струн");
  const c = all.find(x => x.name === "C" && x.kind === "open");
  assert.match(ch.chordSVG(c), /<line x1="15" y1="24"[^>]*stroke-width="5"/, "порожек");
});

test("matchChord: хромограммы аккордов", () => {
  function chromaOf(pcs, extra) {
    const arr = new Array(12).fill(0.05);
    for (const pc of pcs) arr[pc] = 1;
    if (extra) for (const [pc, v] of Object.entries(extra)) arr[pc] = v;
    return arr;
  }
  assert.equal(ch.matchChord(chromaOf([0, 4, 7])).name, "C", "C-мажор");
  assert.equal(ch.matchChord(chromaOf([9, 1, 4])).name, "A", "A-мажор");
  assert.equal(ch.matchChord(chromaOf([2, 6, 9])).name, "D", "D-мажор");
  assert.equal(ch.matchChord(chromaOf([4, 7, 11])).name, "Em", "E-минор");
  assert.equal(ch.matchChord(chromaOf([9, 4, 9, 1])).name, "A", "A с дублированными нотами");
  assert.equal(ch.matchChord(chromaOf([5, 8, 0])).name, "Fm", "F-минор");
  assert.equal(ch.matchChord(chromaOf([0, 4, 7, 10])).name, "C7", "C7");
  assert.equal(ch.matchChord(chromaOf([2, 2, 6, 9])).name, "D", "октавное дублирование корня");
  const m = ch.matchChord(chromaOf([0, 4, 7]));
  assert.ok(m.confidence > 0.5, "уверенность чистого трезвучия > 50%");
});

test("chromaFromBins: спектр переводится в классы высот", () => {
  // 3 синусоиды 261.6 (C4), 329.6 (E4), 392 (G4) — должны дать пик C, E, G
  const sr = 44100, fft = 8192;
  const bins = new Float32Array(fft / 2).fill(-100); // тишина по умолчанию (в дБ)
  for (const f of [261.6, 329.6, 392.0]) {
    bins[Math.round(f * fft / sr)] = -20; // "громко"
  }
  const chroma = ch.chromaFromBins(bins, sr, fft);
  assert.ok(chroma[0] > 0, "есть энергия в До");
  assert.ok(chroma[4] > 0, "есть энергия в Ми");
  assert.ok(chroma[7] > 0, "есть энергия в Соль");
  assert.equal(ch.matchChord(chroma).name, "C", "спектр до-мажорного трезвучия");
});
