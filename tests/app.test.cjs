// End-to-end checks of ColonyAI in a headless browser: node --test tests/
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const URL_ = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
let browser, page;

async function open(opts = {}) {
  const p = await browser.newPage({ locale: opts.locale || 'en-US', viewport: { width: 1200, height: 900 } });
  // no network: the AI model, fonts and anything else outside the file stay unloaded
  await p.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await p.addInitScript(() => { window.COLONYAI_NO_SW = true; try { localStorage.clear(); } catch (err) { } });
  await p.goto(URL_);
  await p.waitForFunction(() => window.colonyai && window.colonyai.colPx > 0);
  await p.click('#enter');
  await p.waitForSelector('#splash', { state: 'hidden' });
  return p;
}
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} is not within ${tol} of ${b}`);

before(async () => { browser = await chromium.launch(); page = await open(); });
after(async () => { await browser.close(); });

test('circle fit recovers a known circle', async () => {
  const c = await page.evaluate(() => {
    const pts = [0, 1, 2, 3, 4, 5].map((k) => ({ x: 300 + 120 * Math.cos(k), y: 200 + 120 * Math.sin(k) }));
    return window.colonyaiApi.fitCircle(pts);
  });
  near(c.cx, 300, 1e-6, 'cx'); near(c.cy, 200, 1e-6, 'cy'); near(c.r, 120, 1e-6, 'r');
});

test('ellipse fit recovers a known tilted ellipse', async () => {
  const e = await page.evaluate(() => {
    const th = 0.4, pts = [];
    for (let k = 0; k < 9; k++) {
      const s = k * 0.7, x = 150 * Math.cos(s), y = 100 * Math.sin(s);
      pts.push({ x: 400 + x * Math.cos(th) - y * Math.sin(th), y: 300 + x * Math.sin(th) + y * Math.cos(th) });
    }
    return window.colonyaiApi.fitEllipse(pts);
  });
  near(e.cx, 400, 1e-6, 'cx'); near(e.cy, 300, 1e-6, 'cy');
  near(e.a, 150, 1e-6, 'a'); near(e.b, 100, 1e-6, 'b');
  near(((e.th % Math.PI) + Math.PI) % Math.PI, 0.4, 1e-6, 'angle');
});

test('the sample opens measured, with two perpendicular diameters', async () => {
  const m = await page.evaluate(() => window.colonyaiApi.measure());
  // sample: plate edge radius 420 px = 45 mm; colony about 235–275 px in radius, with its fibrous edge
  assert.ok(m.pct > 25 && m.pct < 45, `percentage ${m.pct}`);
  assert.ok(m.d1 > 50 && m.d1 < 62, `long diameter ${m.d1}`);
  // the fibrous edge makes the calipers a little wider than the equivalent circle
  assert.ok(m.dMean >= m.eqDia && m.dMean < m.eqDia * 1.12, `mean ${m.dMean} vs equivalent ${m.eqDia}`);
  assert.ok(m.d1 >= m.d2);
});

test('a tilted photo with an ellipse gives the same colony as the upright one', async () => {
  const r = await page.evaluate(() => {
    const api = window.colonyaiApi, S = window.colonyai;
    const run = (sy, ellipse) => {
      api.setImage(api.sample(sy), 'tilt');
      S.ellipse = ellipse; S.mode = { 1: 'rim', 2: 'color' };
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; S.rim.push({ x: 450 + 420 * Math.cos(a), y: (450 + 420 * Math.sin(a)) * sy }); }
      api.setStep(2);
      api.addSeed(560, Math.round(380 * sy));
      return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(api.measure()))));
    };
    return (async () => ({ up: await run(1, false), tilt: await run(0.8, true), tiltCircle: await run(0.8, false) }))();
  });
  near(r.tilt.aspect, 0.8, 0.01, 'axes ratio');
  near(r.tilt.colMm2, r.up.colMm2, r.up.colMm2 * 0.03, 'area');
  near(r.tilt.dMean, r.up.dMean, 1, 'mean diameter');
  near(r.tilt.d1, r.up.d1, 1.5, 'long diameter'); near(r.tilt.d2, r.up.d2, 1.5, 'short diameter');
  // a circle on the tilted photo squashes the colony: its two diameters drift apart
  assert.ok(r.tiltCircle.d1 - r.tiltCircle.d2 > r.up.d1 - r.up.d2 + 6);
});

test('growth rate and inhibition', async () => {
  const s = await page.evaluate(() => {
    const row = (isolate, treatment, day, d) => ({ name: 'x', isolate, treatment, day, net_diam_mm: d, colony_mm2: d * d, pct: 1 });
    const rows = [
      row('F1', 'Testemunha', 2, 20), row('F1', 'Testemunha', 4, 40), row('F1', 'Testemunha', 4, 44),
      row('F1', 'Fungicida', 2, 10), row('F1', 'Fungicida', 4, 21),
      row('F2', 'Fungicida', 4, 30)
    ];
    return { auto: window.colonyaiApi.summarize(rows, ''), named: window.colonyaiApi.summarize(rows, 'fungicida'), csv: window.colonyaiApi.summaryCsv(rows, '') };
  });
  const g = (r, iso, trt) => r.byGroup.find((x) => x.isolate === iso && x.treatment === trt);
  const ctl = g(s.auto, 'F1', 'Testemunha'), fung = g(s.auto, 'F1', 'Fungicida');
  assert.equal(ctl.control, true);
  near(ctl.mean, 42, 1e-9, 'control mean on day 4');
  near(ctl.mgr, 21 / 2 * (2 / 2), 1, 'control growth rate');
  near(fung.mgr, 5.5, 1e-9, 'treatment growth rate');
  near(fung.pic, 100 * (42 - 21) / 42, 1e-9, 'PIC');
  assert.equal(g(s.auto, 'F2', 'Fungicida').pic, null, 'no control for F2');
  assert.equal(g(s.named, 'F1', 'Fungicida').control, true);
  assert.match(s.csv.split('\n')[0], /^isolate,treatment,is_control,day,n,mean_diam_mm/);
});

test('trial details are saved and exported as CSV', async () => {
  const p = await open();
  await p.fill('#fIsolate', 'F. oxysporum 12');
  await p.fill('#fTreatment', 'controle');
  await p.fill('#fRep', '3');
  await p.fill('#fDay', '5');
  await p.fill('#fPlug', '5');
  await p.click('#next');
  const csv = await p.evaluate(() => window.colonyaiApi.toCsv(window.colonyaiApi.list()));
  const [head, line] = csv.trim().split('\n');
  assert.match(head, /^sample,isolate,treatment,rep,day,colony,/);
  assert.match(line, /^"sample-plate","F\. oxysporum 12","controle","3",5,1,90,/);
  const cols = head.split(','), vals = line.split(',');
  const v = (k) => +vals[cols.indexOf(k)];
  near(v('net_diam_mm'), v('mean_diam_mm') - 5, 0.011, 'net diameter');
  // downloaded as a file too
  await p.click('summary#savedSum');
  assert.equal(await p.textContent('#savedSum'), 'Saved (1)');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#dlCsv')]);
  assert.match(dl.suggestedFilename(), /^colonyai_\d{4}-\d\d-\d\d\.csv$/);
  await p.close();
});

test('a second colony on the same plate leaves out the first', async () => {
  const p = await open();
  const first = await p.evaluate(() => window.colonyai.colPx);
  await p.click('#another');
  const r = await p.evaluate(() => {
    const S = window.colonyai, api = window.colonyaiApi;
    api.addSeed(560, 380);   // the same spot: it is taken now
    return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() =>
      ok({ colPx: S.colPx, no: S.colonyNo, saved: api.list().length, colony: api.list()[0].colony }))));
  });
  assert.ok(first > 0);
  assert.equal(r.no, 2); assert.equal(r.saved, 1); assert.equal(r.colony, 1);
  assert.ok(r.colPx < first * 0.05, `second selection ${r.colPx} should not include the first colony`);
  assert.equal(await p.textContent('#s2'), '2 Colony 2');
  await p.close();
});

test('Portuguese interface by browser language, and the switch', async () => {
  const p = await open({ locale: 'pt-BR' });
  assert.equal(await p.textContent('#next'), 'Salvar');
  assert.equal(await p.textContent('[data-i18n="fIsolate"]'), 'Isolado');
  assert.match(await p.textContent('#rPct'), /^\d+,\d%$/);
  await p.click('#lang');
  assert.equal(await p.textContent('#next'), 'Save');
  await p.close();
});

test('clearing the list takes two taps', async () => {
  const p = await open();
  await p.click('#next');
  await p.click('summary#savedSum');
  await p.click('#clearList');
  assert.equal(await p.textContent('#savedSum'), 'Saved (1)');
  await p.click('#clearList');
  assert.equal(await p.textContent('#savedSum'), 'Saved (0)');
  await p.close();
});

test('image export has the caption bar', async () => {
  const s = await page.evaluate(() => { const c = window.colonyaiApi.exportImage(); return [c.width, c.height, window.colonyai.W, window.colonyai.H]; });
  assert.equal(s[0], s[2]); assert.ok(s[1] > s[3]);
});
