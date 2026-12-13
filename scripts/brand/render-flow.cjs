// Renders docs/brand/centimo-user-flow.png from user-flow.html. Run: node scripts/brand/render-flow.cjs
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 2400, height: 1200 } });
  await p.goto('file://' + path.join(__dirname, 'user-flow.html'));
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(__dirname, '../../docs/brand/centimo-user-flow.png'), fullPage: true });
  await b.close();
})();
