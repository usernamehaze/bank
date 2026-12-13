const { chromium } = require('playwright');
const fs = require('fs');
// Records docs/brand/centimo-reel.mp4 from the real app.
// Usage: npm run build && npx vite preview --port 4173 &  then  node scripts/reel/record.cjs
const path = require('path');
const { execFileSync } = require('child_process');
const S = __dirname;
const OUT = path.join(S, 'frames');
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1, hasTouch: false });
  const p = await ctx.newPage();
  await p.goto('file://' + S + '/stage.html');
  const app = () => p.frame({ url: /localhost:4173/ });
  await p.waitForTimeout(1500);
  await app().evaluate(() => { localStorage.clear(); localStorage.setItem('centimo.theme', 'dark'); });
  await app().evaluate(() => location.reload());
  await p.waitForTimeout(2500);
  const nav = async (hash) => { await app().evaluate((h) => { location.hash = h; }, hash); };
  const wait = (ms) => p.waitForTimeout(ms);
  const clearToasts = () => app().evaluate(() => document.querySelectorAll('.toast button[aria-label="Dismiss"]').forEach((b) => b.click()));

  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', async (f) => {
    const i = frames.length;
    fs.writeFileSync(`${OUT}/f${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64'));
    frames.push(f.metadata.timestamp);
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
  const t0 = Date.now();
  const at = async (ms) => { const d = ms - (Date.now() - t0); if (d > 0) await wait(d); };

  // 0) Logo intro
  await p.evaluate(() => showLogo(true));
  await at(1700);
  await p.evaluate(() => showLogo(false));
  // 1) Home
  await nav('#/bills'); await wait(30); await nav('#/dashboard');
  await p.evaluate(() => { cap('Know every <span>centimo.</span>'); phoneIn(); });
  await at(2800);
  await app().evaluate(() => window.scrollTo({ top: 640, behavior: 'smooth' }));
  // 2) + New
  await at(3700);
  await p.evaluate(() => cap('Record anything in <span>one tap.</span>'));
  await app().evaluate(() => document.querySelector('.tab-new').click());
  // 3) Pay a bill with a swipe
  await at(4800);
  await app().evaluate(() => document.querySelector('.mobile-sheet')?.click());
  await nav('#/bills'); await p.evaluate(() => { bump(); cap('Pay bills with a <span>swipe.</span>'); });
  await wait(350);
  await app().evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Pay').click());
  await wait(650);
  await app().evaluate(async () => {
    const knob = document.querySelector('.slide-knob'); const tr = document.querySelector('.slide').getBoundingClientRect();
    const k = knob.getBoundingClientRect(); const y = k.top + k.height / 2; let x = k.left + k.width / 2; const end = tr.right - 24;
    const ev = (type, cx) => knob.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: cx, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true }));
    ev('pointerdown', x);
    for (let i = 1; i <= 24; i++) { await new Promise((r) => setTimeout(r, 28)); ev('pointermove', x + ((end - x) * (1 - Math.pow(1 - i / 24, 2)))); }
    ev('pointerup', end);
  });
  // 4) Bank feed sorted
  await at(7000);
  await clearToasts(); await nav('#/banking'); await p.evaluate(() => { bump(); cap('Your bank, <span>sorted.</span>'); });
  await wait(700);
  await app().evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Add all')).click());
  // 5) Scam caught
  await at(8300);
  await clearToasts(); await nav('#/security'); await p.evaluate(() => { bump(); cap('Scams <span>stopped cold.</span>'); });
  await wait(500);
  await app().evaluate(() => [...document.querySelectorAll('.chip')].find((b) => b.textContent.includes('E-wallet OTP')).click());
  // 6) End card
  await at(9700);
  await p.evaluate(() => { cap(''); end(); });
  await at(12200);
  await cdp.send('Page.stopScreencast');
  fs.writeFileSync(OUT + '/times.json', JSON.stringify(frames));
  console.log('frames', frames.length, 'seconds', (frames.at(-1) - frames[0]).toFixed(2));
  await b.close();
  const list = frames.map((t, i) => `file 'f${String(i).padStart(5, '0')}.jpg'\nduration ${Math.max(0.001, (frames[i + 1] ?? t + 0.5) - t).toFixed(4)}`);
  list.push(`file 'f${String(frames.length - 1).padStart(5, '0')}.jpg'`);
  fs.writeFileSync(path.join(OUT, 'list.txt'), list.join('\n') + '\n');
  const mp4 = path.join(S, '../../docs/brand/centimo-reel.mp4');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'list.txt'), '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-movflags', '+faststart', mp4]);
  console.log('wrote', mp4);
})();
