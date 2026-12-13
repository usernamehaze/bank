const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.env.OUT_DIR || require("os").tmpdir() + "/centimo-rec/"; require("fs").mkdirSync(OUT, { recursive: true });
const U = 'http://localhost:4173/';
const W = 1440, H = 900;
const CURSOR = `
(() => {
  const add = () => {
    if (document.getElementById('__cur')) return;
    const st = document.createElement('style');
    st.textContent = '#__cur{position:fixed;left:0;top:0;width:22px;height:22px;margin:-3px 0 0 -3px;z-index:2147483647;pointer-events:none;transition:transform .08s}#__cur svg{filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))}#__cur.down{transform:scale(.85)}.__rip{position:fixed;z-index:2147483646;pointer-events:none;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #d4af37;background:rgba(212,175,55,.25);animation:__r .55s ease-out forwards}@keyframes __r{from{transform:scale(.2);opacity:1}to{transform:scale(1.4);opacity:0}}';
    document.head.appendChild(st);
    const c = document.createElement('div'); c.id = '__cur';
    c.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.5 1.4L16 21l-3 1.4-3.6-8L4 19z" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.body.appendChild(c);
    addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', (e) => { c.classList.add('down'); const r = document.createElement('div'); r.className = '__rip'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 600); }, true);
    addEventListener('mouseup', () => c.classList.remove('down'), true);
  };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();`;

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(CURSOR);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const sleep = (ms) => p.waitForTimeout(ms);
  let mx = W / 2, my = H / 2;
  const moveTo = async (x, y, steps = 18) => { await p.mouse.move(x, y, { steps }); mx = x; my = y; };
  const at = async (sel) => { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded({ timeout: 8000 }); const bb = await l.boundingBox(); return { l, x: bb.x + Math.min(bb.width / 2, 60), y: bb.y + bb.height / 2 }; };
  const click = async (sel, after = 700) => { const { x, y } = await at(sel); await moveTo(x, y); await sleep(120); await p.mouse.down(); await sleep(70); await p.mouse.up(); await sleep(after); };
  const type = async (sel, text) => { await click(sel, 150); await p.locator(sel).first().fill(''); await p.locator(sel).first().pressSequentially(text, { delay: 45 }); await sleep(200); };
  const wheel = async (dy, times = 6) => { for (let i = 0; i < times; i++) { await p.mouse.wheel(0, dy / times); await sleep(90); } };

  // --- CDP screencast: keeps every rendered frame with its timestamp ---
  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', async (f) => {
    const n = String(frames.length).padStart(5, '0');
    fs.writeFileSync(OUT + `f${n}.jpg`, Buffer.from(f.data, 'base64'));
    frames.push({ file: `f${n}.jpg`, t: f.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });

  await p.goto(U + '#/'); await sleep(900);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  await moveTo(700, 420, 1); await sleep(1500);

  try {
  // ---------- Website → sign up ----------
  await wheel(700, 8); await sleep(700); await wheel(-700, 6); await sleep(500);
  await click('.site-nav a:has-text("Log in")', 1600);
  await click('.form-box.login .switch-btn', 1600); // curtain sweep to sign-up
  await click('.form-box.register .role-switch button:has-text("Bank")', 700);
  await click('.form-box.register .role-switch button:has-text("Business")', 700);
  await click('.form-box.register .btn-submit', 900); // validation
  await type('#up-name', 'Maria Santos');
  await type('#up-contact', '0917 555 0199');
  await type('#up-pin', '482613');
  await click('.form-box.register .agree input', 400);
  await click('.form-box.register .btn-submit', 1400);

  // ---------- Onboarding ----------
  await type('.onboard-grid input >> nth=0', 'Santos Sari-Sari & Bakery');
  for (let i = 0; i < 4; i++) { const s = p.locator('.onboard-grid select').nth(i); if (await s.count()) { await click(`.onboard-grid select >> nth=${i}`, 200); await s.selectOption({ index: 1 }); await p.keyboard.press('Escape'); await sleep(300); } }
  if (await p.locator('.option-card:has-text("sample data")').count()) await click('.option-card:has-text("sample data")', 700);
  await click('button:has-text("Next")', 1100);
  await click('.onboard-grid select', 200); await p.locator('.onboard-grid select').first().selectOption({ index: 1 }); await p.keyboard.press('Escape'); await sleep(300);
  await type('.onboard-grid input:not([type])', '1234-5678-9012-3456');
  await click('input[type=date]', 250); await p.fill('input[type=date]', '1988-06-14'); await sleep(400);
  await click('button:has-text("Verify")', 2400);
  await click('.onboard-actions button:has-text("Next")', 1100);
  await type('.onboard-grid input >> nth=0', 'My rural bank');
  await type('.onboard-grid input >> nth=1', '4471');
  await click('button:has-text("+ Link")', 700);
  await click('.option-card:has-text("Mobile wallet")', 600);
  await type('.onboard-grid input >> nth=0', 'My e-wallet');
  await type('.onboard-grid input >> nth=1', '0199');
  await click('button:has-text("+ Link")', 900);
  await click('.onboard-actions button:has-text("Next")', 1500); // review
  await click('button:has-text("Finish setup")', 4600);
  await click('a:has-text("Let\'s go")', 2600);

  // ---------- Dashboard ----------
  const chart = p.locator('.cf-col');
  const nc = await chart.count();
  for (let i = 0; i < nc; i += Math.max(1, Math.floor(nc / 5))) { const bb = await chart.nth(i).boundingBox(); if (bb) { await moveTo(bb.x + bb.width / 2, bb.y + bb.height * 0.7, 10); await sleep(450); } }
  const seg = p.locator('.cf-seg button'); if (await seg.count() > 1) { await click('.cf-seg button >> nth=1', 1200); await click('.cf-seg button >> nth=0', 900); }
  await moveTo(900, 600); await wheel(1400, 10); await sleep(900); await wheel(-1400, 8); await sleep(600);

  const nav = (id) => `.sidebar nav a[href="#/${id}"]:not([data-bm])`;
  const visit = async (sel, scroll = true) => {
    await click(sel, 1300);
    if (scroll) { await moveTo(950, 560, 10); await wheel(600, 6); await sleep(500); await wheel(-600, 4); await sleep(300); }
  };
  await visit(nav('reports'));
  const groups = await p.$$eval('.sidebar nav .nav-toggle', (bs) => bs.map((b) => b.textContent.trim()));
  for (const g of groups) {
    if (/Bookmarks/i.test(g)) continue;
    const tog = `.sidebar nav .nav-toggle:has-text("${g.replace(/"/g, '\\"')}")`;
    const open = await p.locator(tog).first().getAttribute('aria-expanded');
    if (open !== 'true') await click(tog, 500);
    const subs = await p.$$eval(`.sidebar nav .nav-toggle:has-text("${g.replace(/"/g, '\\"')}") + .nav-sub a`, (as) => as.map((a) => a.getAttribute('href')));
    for (const h of subs) await visit(`.sidebar nav a[href="${h}"]:not([data-bm])`);
  }
  await visit(nav('security'));
  await visit(nav('profile'));
  await visit(nav('dashboard'), false); await sleep(800);

  // ---------- Topbar ----------
  const tb = async (sel, after = 1100) => { if (await p.locator(sel).count()) { await click(sel, after); await p.keyboard.press('Escape'); await sleep(400); } };
  await tb('.topbar [aria-label="Back"]', 900);
  await tb('.topbar [aria-label="Forward"]', 900);
  await tb('.topbar .bell-wrap button', 1300);
  await tb('.topbar .tasks-btn', 1300);
  await tb('.topbar [aria-label="Settings"]', 1300);
  const theme = '.topbar button[aria-label*="mode" i]';
  if (await p.locator(theme).count()) { await click(theme, 1500); await click(theme, 1200); }
  await tb('.topbar [aria-label="Bookmark this page"]', 900);
  await tb('.topbar .avatar', 1400);
  await click(nav('dashboard'), 2200);
  await moveTo(720, 450); await sleep(1200);

  } catch (e) { await p.screenshot({ path: OUT + 'fail.png' }); console.log('FAIL', e.message.split('\n')[0]); await b.close(); process.exit(1); }
  await cdp.send('Page.stopScreencast');
  await sleep(300);
  // concat list with real frame durations
  let list = '';
  for (let i = 0; i < frames.length; i++) {
    const d = i < frames.length - 1 ? Math.max(0.001, frames[i + 1].t - frames[i].t) : 1.5;
    list += `file '${OUT}${frames[i].file}'\nduration ${d.toFixed(4)}\n`;
  }
  list += `file '${OUT}${frames[frames.length - 1].file}'\n`;
  fs.writeFileSync(OUT + 'list.txt', list);
  console.log('frames', frames.length, 'seconds', (frames[frames.length - 1].t - frames[0].t).toFixed(1), );
  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
