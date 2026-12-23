// Security audit 2026-11-07: a share link or Group Sync address must never run code.
// Run: cd apps/nashub && python3 -m http.server 8099 --bind 127.0.0.1 & node test/share-link-xss.mjs http://127.0.0.1:8099
// Pass = every line PASS, 'pwned 0' and exit code 0. 4.13.6 fails with 'pwned 1'.
//
// Two layers are tested, each on its own (5.0.5):
//   1. the address check: a crafted address is refused at every way in, and nothing already saved changes;
//   2. the screens: if a crafted record got past that check anyway, every button on it is still harmless.
// Until 5.0.5 only layer 2 was tested, by passing the record through cleanApp(). cleanApp() now returns
// null for it, so the test stopped there.
import { chromium } from 'playwright';
const base = (process.argv[2] || 'http://127.0.0.1:8099').replace(/\/$/, '');
let fails = 0, pwnedTotal = 0;
const ok = (name, pass, detail = '') => { if (!pass) fails++; console.log((pass ? 'PASS ' : 'FAIL ') + name + (!pass && detail ? ' (' + detail + ')' : '')); };

const EVIL = [
  "http://nas.local&#39;);window.__pwned=1;//x",       // closes the quote after the browser decodes it
  "http://nas.local');window.__pwned=1;//x",
  'http://nas.local"onmouseover="window.__pwned=1',
  "http://nas.local\\');window.__pwned=1;//",
  'nas.local"><img src=x onerror=window.__pwned=1>',
  'javascript:window.__pwned=1//',
  'http://nas.local@evil.example/',                     // looks like the NAS, opens somewhere else
];
const good = { id: 'keep', name: 'Jellyfin', address: '192.168.1.20', port: '8096', emoji: '🎬', color: '#4b7fff', protocol: 'http' };
const evilApp = (address, extra = {}) => ({ id: 'evil', name: 'Plex', address, port: '32400', emoji: '🎬', ...extra });
const codeOf = list => 'nashub://' + Buffer.from(encodeURIComponent(JSON.stringify(list))).toString('base64');

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const errors = [];
async function open(path = '/', seed = [good]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => { errors.push('dialog: ' + d.message()); d.dismiss(); });
  // Nothing leaves this computer: only the app's own files load, and one made-up sync server answers.
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  await ctx.route('https://sync.example.test/**', r => r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ apps: [evilApp(EVIL[0])] }) }));
  await page.addInitScript(apps => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.setItem('nashub-v2', JSON.stringify(apps)); localStorage.setItem('nashub-onboarded-v2', '1');
  }, seed);
  await page.goto(base + path, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  return { page, close: async () => { pwnedTotal += await page.evaluate(() => window.__pwned || 0); await ctx.close(); } };
}
const state = page => page.evaluate(() => ({ ids: S.apps.map(a => a.id).join(), stored: JSON.parse(localStorage.getItem('nashub-v2')).map(a => a.id).join(), preview: (S.importPreview || []).length, toast: S.toast ? S.toast.msg : '', pwned: window.__pwned || 0 }));
const untouched = s => s.ids === 'keep' && s.stored === 'keep' && !s.preview && !s.pwned;
// Hover and click everything on screen that can be pressed, then report whether any code ran.
async function pressEverything(page, scope) {
  return page.evaluate(sel => {
    if (!document.querySelector(sel)) sel = '#app';   // versions before 4.18.0 had no sheet
    window.open = () => null;
    const n = document.querySelectorAll(sel + ' button,' + sel + ' [onclick],' + sel + ' a').length;
    const html = document.querySelector('#app').innerHTML, st = { ...S, apps: S.apps.map(a => ({ ...a })) };
    for (let i = 0; i < n; i++) {
      Object.assign(S, st, { apps: st.apps.map(a => ({ ...a })) }); render();
      const el = document.querySelectorAll(sel + ' button,' + sel + ' [onclick],' + sel + ' a')[i];
      if (!el || el.tagName === 'A') continue;
      el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); try { el.click(); } catch (e) {}
    }
    return { n, pwned: window.__pwned || 0, injected: /<img src=x/i.test(html) };
  }, scope);
}

// ── the test can see an attack when there is one ──
{ const { page } = await open();
  ok('the test notices code that does run', await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = `<button onclick="void('http://nas.local&#39;);window.__pwned=1;//x')">x</button>`; document.body.append(d); d.firstChild.click(); return window.__pwned === 1; }));
  await page.context().close(); }

// ── layer 1: refused at every way in ──
{ const { page, close } = await open();
  for (const a of EVIL) {
    ok('refused as an address: ' + a, await page.evaluate(x => cleanApp(x) === null, evilApp(a)));
    ok('refused as an away address: ' + a, await page.evaluate(x => cleanApp(x) === null, evilApp('192.168.1.20', { tsUrl: a })));
  }
  ok('an ordinary address is still accepted', await page.evaluate(x => cleanApp(x)?.address === '192.168.1.20', good));
  ok('Group Sync refuses a list with one crafted address', await page.evaluate(x => unpackSync({ apps: x }) === null, [good, evilApp(EVIL[0])]));
  await close(); }
for (const a of EVIL) {
  const { page, close } = await open('/#import=' + encodeURIComponent(codeOf([evilApp(a)])));
  const s = await state(page);
  ok('share link refused, saved apps unchanged: ' + a, untouched(s) && /not valid/.test(s.toast), JSON.stringify(s));
  await close();
}
{ const { page, close } = await open();
  await page.evaluate(() => go('import')); await page.fill('textarea.ta', codeOf([good, evilApp(EVIL[0])]));
  await page.click('text=Preview Import'); await page.waitForTimeout(200);
  let s = await state(page);
  ok('pasted code refused, with a message', untouched(s) && /not valid/.test(s.toast), JSON.stringify(s));
  await close(); }
{ const { page, close } = await open('/#s=K7MX2Q&server=' + encodeURIComponent('https://sync.example.test'));
  await page.click('.ask-ok', { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(400);
  const s = await state(page);
  ok('short link refused, with a message', untouched(s) && /not valid/.test(s.toast), JSON.stringify(s));
  await close(); }

// ── a crafted address already saved on the phone (from an older version) ──
{ const { page, close } = await open('/', [good, evilApp(EVIL[0])]);
  const s = await page.evaluate(() => { const a = S.apps.find(x => x.id === 'evil'); return { shown: !!a, address: a?.address, url: a ? buildUrl(a) : null }; });
  ok('an old saved record keeps its tile but loses the address', s.shown && s.address === '' && !s.url, JSON.stringify(s));
  await page.evaluate(() => tapTile('evil')); await page.waitForTimeout(150);
  ok('its popup has no Open button', await page.locator('button', { hasText: 'Open Plex' }).count() === 0);
  await close(); }

// ── layer 2: a crafted record that got past the check is harmless on screen ──
for (const a of EVIL) {
  const { page, close } = await open();
  await page.evaluate(x => { S.apps = [...S.apps, x]; S.view = 'home'; S.qaApp = { ...x }; render(); }, { ...good, ...evilApp(a, { tsUrl: a }) });
  await page.waitForTimeout(100);
  const r = await pressEverything(page, '.qa-sheet');
  ok(`popup: ${r.n} buttons pressed, no code ran: ${a}`, r.n > 3 && !r.pwned && !r.injected, JSON.stringify(r));
  const screens = await page.evaluate(() => { const bad = []; let ran = 0, pressed = 0; const before = window.__pwned || 0; window.open = () => null;
    for (const v of ['home', 'status', 'apps', 'hosts', 'share', 'manage', 'mg-organize', 'jellyfin', 'scanner', 'groups']) {
      S.qaApp = null; S.view = v; if (v === 'share') S.shareCode = encodeConf(S.apps); render();
      // The Addresses screen passes the address to its Change button as a quoted value (jsq), which is safe
      // only if pressing it runs nothing else. So press or hover every control that carries the crafted text.
      for (const [attr, type] of [['onclick', 'click'], ['onmouseover', 'mouseover'], ['onmousemove', 'mousemove']])
        for (const e of document.querySelectorAll(`#app [${attr}]`)) if (/__pwned/.test(e.getAttribute(attr))) {
          pressed++; window.__pwned = 0; e.dispatchEvent(new MouseEvent(type)); if (window.__pwned) { ran++; bad.push(v + ': ' + e.getAttribute(attr).slice(0, 80)); }
        }
      if (document.querySelector('#app img[src="x"]')) bad.push(v + ' img');
    } window.__pwned = before + ran; return { bad, pressed }; });
  ok(`10 screens: ${screens.pressed} controls carry it, pressing them ran no code: ${a}`, screens.bad.length === 0, screens.bad.join(' | '));
  await page.waitForTimeout(100); await close();
}

// ── the other fields of a share link, with a good address ──
{ const nasty = `<img src=x onerror=window.__pwned=1>');window.__pwned=1;//`;
  const { page, close } = await open('/#import=' + encodeURIComponent(codeOf([{ ...good, id: 'plex', name: 'Plex ' + nasty, emoji: nasty, color: '#fff;" onclick="window.__pwned=1', cat: nasty, desc: nasty, port: '32400' }])));
  ok('a good address with crafted names reaches the preview', (await state(page)).preview === 1);
  await page.click('text=Confirm Import', { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(300);
  const s = await page.evaluate(() => ({ n: S.apps.length, url: buildUrl(S.apps.find(a => a.id === 'plex') || {}), pwned: window.__pwned || 0, img: !!document.querySelector('#app img[src="x"]') }));
  ok('it imports as plain text and opens the right address', s.n === 2 && s.url === 'http://192.168.1.20:32400' && !s.pwned && !s.img, JSON.stringify(s));
  await page.evaluate(() => tapTile('plex')); await page.waitForTimeout(100);
  const r = await pressEverything(page, '.qa-sheet');
  ok(`its popup: ${r.n} buttons pressed, no code ran`, r.n > 3 && !r.pwned, JSON.stringify(r));
  await close(); }

ok('no script errors or browser boxes', errors.length === 0, [...new Set(errors)].slice(0, 4).join(' | '));
await browser.close();
if (pwnedTotal) fails++;
console.log(`pwned ${pwnedTotal}, ${fails ? fails + ' FAILED' : 'all passed'}`);
process.exit(fails ? 1 : 0);
