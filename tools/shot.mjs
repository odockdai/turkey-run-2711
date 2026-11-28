// shot.mjs — screenshot via playwright-core + installed chromium.
// usage: node tools/shot.mjs <shotName|demo:N|none> <out.png> [settleMs]
// shotName = staged deterministic frame (?shot=NAME&seed=7); demo:N = ?demo=N run for settleMs.
import { chromium } from '/tmp/opencode/node_modules/playwright-core/index.mjs';

const [what, out, settle = '2500'] = process.argv.slice(2);
const exe = process.env.CHROME_BIN
  ?? `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;

const url = what.startsWith('demo')
  ? `http://127.0.0.1:8932/index.html?${what.replace('demo:', 'demo=')}`
  : `http://127.0.0.1:8932/index.html?shot=${what}&seed=7`;

const browser = await chromium.launch({
  executablePath: exe,
  args: ['--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(Number(settle));
await page.screenshot({ path: out });
await browser.close();
if (errors.length) { console.error('CONSOLE ERRORS:\n' + errors.join('\n')); process.exit(2); }
console.log(`wrote ${out}`);
