// Pictures of the built site, to check it by eye:
//   node scripts/shots.mjs still   every size, the version without motion, one tall picture each
//   node scripts/shots.mjs moving  the version with motion, stopped at every step and between steps
//   node scripts/shots.mjs rest    no WebGL, no JavaScript, the pointer, and the share image
import { chromium } from 'playwright-core';
import { mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';

const [what = 'still', only = '', url = 'http://localhost:4321/'] = process.argv.slice(2);
const out = 'shots';
mkdirSync(out, { recursive: true });
const cache = `${homedir()}/.cache/ms-playwright`;
const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
const executablePath = process.env.CHROME || `${cache}/${shell}/chrome-headless-shell-linux64/chrome-headless-shell`;
const gl = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const launch = (args = gl) => chromium.launch({ executablePath, args });

const sizes = {
  'phone-small': [320, 568], phone: [390, 844], 'phone-side': [844, 390], tablet: [820, 1180], 'tablet-side': [1180, 820],
  laptop: [1366, 650], desktop: [1920, 1000], large: [2560, 1300], ultrawide: [3440, 1340],
  'ar-phone': [390, 844], 'ar-laptop': [1440, 760],
};
const chosen = (list) => Object.entries(sizes).filter(([n]) => (only ? only.split(',') : list).includes(n));

async function open(browser, name, [width, height], options = {}) {
  const page = await browser.newPage({ viewport: { width, height }, ...options });
  page.on('console', (m) => m.type() === 'error' && console.log(name, m.text()));
  page.on('pageerror', (e) => console.log(name, e.message));
  await page.goto(url + (name.startsWith('ar-') ? 'ar/' : ''));
  if (options.javaScriptEnabled !== false) await page.waitForSelector('html:is(.has-city, .no-city)');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth).catch(() => 0);
  if (wide > 0) console.log(name, `scrolls sideways by ${wide}px`);
  return page;
}

/** Any words that stand on other words, or leave the screen. */
const clashes = () => {
  const found = [];
  for (const el of document.querySelectorAll('h1, h2, .text p, .text li, nav a, nav button, dd, footer p')) {
    const r = el.getBoundingClientRect();
    if (r.width && (r.left < -1 || r.right > innerWidth + 1)) found.push(`off screen: ${el.textContent.trim().slice(0, 40)}`);
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline' && el.clientWidth) found.push(`too wide: ${el.textContent.trim().slice(0, 40)}`);
  }
  return found;
};

if (what === 'still') {
  const queue = chosen(Object.keys(sizes));
  const next = async () => {
    const job = queue.shift();
    if (!job) return;
    const [name, size] = job;
    const browser = await launch();
    const page = await open(browser, name, size, { reducedMotion: 'reduce' });
    await page.waitForFunction(() => [...document.querySelectorAll('.picture')].at(-1)?.width > 300);
    for (const c of await page.evaluate(clashes)) console.log(name, c);
    await page.screenshot({ path: `${out}/still-${name}.png`, fullPage: true });
    const box = page.locator('.box');
    await box.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('.box img').naturalWidth > 0);
    await box.screenshot({ path: `${out}/box-${name}.png` });
    // very tall pictures repeat their top, a limit of the browser, so the end is taken by itself
    await page.evaluate(() => scrollTo(0, 1e6));
    await page.screenshot({ path: `${out}/end-${name}.png` });
    await browser.close();
    await next();
  };
  await Promise.all([next(), next()]); // software rendering is heavy: two at a time
}

if (what === 'moving') {
  const steps = [['hero', 0], ['hero', 0.5], ['city', 0], ['city', 0.5], ['blind', 0], ['grid', 0], ['sea', 0], ['above', 0], ['above', 0.42], ['above', 0.62], ['mark', 0], ['mark', 0.5], ['join', 0]];
  const [from, to] = (process.env.STEPS || '0-99').split('-').map(Number);
  await Promise.all(chosen(['phone', 'laptop', 'desktop']).map(async ([name, size]) => {
    const browser = await launch();
    const page = await open(browser, name, size);
    await page.addStyleTag({ content: 'html { scroll-behavior: auto !important }' });
    await page.waitForTimeout(3000);
    for (const [i, [id, t]] of steps.entries()) {
      if (i < from || i > to) continue;
      await page.evaluate(([id, t]) => {
        const all = [...document.querySelectorAll('[data-scene]')];
        const at = (el) => {
          const r = el.getBoundingClientRect();
          return Math.max(0, r.top + scrollY + r.height / 2 - innerHeight / 2);
        };
        const k = all.findIndex((el) => el.dataset.scene === id);
        if (id === 'join') scrollTo(0, 1e6);
        else scrollTo(0, at(all[k]) + (all[k + 1] ? (at(all[k + 1]) - at(all[k])) * t : 0));
      }, [id, t]);
      await page.waitForTimeout(1600);
      await page.screenshot({ path: `${out}/moving-${name}-${String(i).padStart(2, '0')}.png` });
    }
    await browser.close();
  }));
}

if (what === 'rest') {
  await Promise.all([
    (async () => {
      const browser = await launch();
      const page = await open(browser, 'pointer', [1200, 675]);
      await page.addStyleTag({ content: 'html { scroll-behavior: auto !important }' });
      await page.locator('[data-scene=city] h2').scrollIntoViewIfNeeded();
      await page.evaluate(() => {
        const r = document.querySelector('[data-scene=city]').getBoundingClientRect();
        scrollTo(0, r.top + scrollY + r.height / 2 - innerHeight / 2);
      });
      await page.waitForTimeout(3000);
      await page.mouse.move(820, 330);
      await page.mouse.move(840, 335);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${out}/rest-pointer.png` });
      const idle = await page.evaluate(() => new Promise((done) => {
        let n = 0;
        const clear = WebGL2RenderingContext.prototype.clear;
        WebGL2RenderingContext.prototype.clear = function (...a) { n++; return clear.apply(this, a); };
        setTimeout(() => done(n), 1000);
      }));
      console.log('frames drawn in one idle second:', idle);
      await page.evaluate(() => scrollTo(0, 0));
      await page.click('#motion');
      await page.waitForSelector('html.still.has-city');
      console.log('the switch turns motion off:', await page.evaluate(() => localStorage.getItem('motion')));
      await browser.close();
    })(),
    (async () => {
      const browser = await launch(['--disable-gpu', '--disable-3d-apis']);
      const page = await open(browser, 'no-webgl', [1200, 675]);
      await page.waitForSelector('html.no-city');
      await page.screenshot({ path: `${out}/rest-no-webgl.png`, fullPage: true });
      const plain = await open(browser, 'no-js', [1200, 675], { javaScriptEnabled: false });
      await plain.screenshot({ path: `${out}/rest-no-js.png`, fullPage: true });
      await browser.close();
    })(),
    (async () => {
      const browser = await launch();
      const page = await open(browser, 'og', [1200, 630], { reducedMotion: 'reduce' });
      await page.addStyleTag({ content: 'nav, .hero .actions { display: none !important }' });
      await page.waitForFunction(() => document.querySelector('.picture')?.width > 300);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${out}/og.png` });
      await browser.close();
    })(),
  ]);
}
