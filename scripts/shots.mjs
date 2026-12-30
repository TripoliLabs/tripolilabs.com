// Pictures of the built site, to check it by eye:
//   node scripts/shots.mjs still   every size, the version without motion, one tall picture each
//   node scripts/shots.mjs moving  the version with motion, stopped at every step and between steps
//   node scripts/shots.mjs read    measures the contrast behind every line of text, all the way down the page
//                                  (CALM=1 for the version without motion)
//   node scripts/shots.mjs rest    no WebGL, no JavaScript, the pointer, and the share image
import { chromium } from 'playwright-core';
import { mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';

const [what = 'still', only = '', url = 'http://localhost:4321/'] = process.argv.slice(2);
const out = 'shots';
mkdirSync(out, { recursive: true });
// CHROME=<path> uses that browser and the computer's graphics card. Without it, Playwright's
// own headless browser draws in software, which is slow.
const own = () => {
  const cache = `${homedir()}/.cache/ms-playwright`;
  const shell = readdirSync(cache).find((d) => d.startsWith('chromium_headless_shell'));
  return `${cache}/${shell}/chrome-headless-shell-linux64/chrome-headless-shell`;
};
const executablePath = process.env.CHROME || own();
const gl = process.env.CHROME ? ['--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const launch = (args = gl) => chromium.launch({ executablePath, args, ...(process.env.CHROME && { ignoreDefaultArgs: ['--enable-unsafe-swiftshader', '--disable-gpu'] }) });

const sizes = {
  'phone-small': [320, 568], phone: [390, 844], 'phone-side': [844, 390], tablet: [820, 1180], 'tablet-side': [1180, 820],
  laptop: [1366, 650], desktop: [1920, 1000], large: [2560, 1300], ultrawide: [3440, 1340],
  'ar-phone': [390, 844], 'ar-laptop': [1440, 760],
};
const chosen = (list) => Object.entries(sizes).filter(([n]) => (only ? only.split(',') : list).includes(n));

async function open(browser, name, [width, height], options = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(process.env.DPR || 1), ...options });
  page.on('console', (m) => m.type() === 'error' && console.log(name, m.text()));
  // software rendering is slow, so only the pictures meant for looking at are drawn at full quality
  if (!process.env.SHARP) await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const answer = await route.fetch();
    return route.fulfill({ response: answer, body: (await answer.text()).replace('data-most="11000000"', 'data-most="1"') });
  });
  page.on('pageerror', (e) => console.log(name, e.message));
  await page.goto(url + (name.startsWith('ar-') ? 'ar/' : ''));
  if (options.javaScriptEnabled !== false) await page.waitForSelector('html:is(.has-city, .no-city)');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth).catch(() => 0);
  if (wide > 0) console.log(name, `scrolls sideways by ${wide}px`);
  return page;
}

/** Waits until the city has stopped and has been drawn at full quality. */
const settle = async (page) => {
  // phones only have finished pictures, and their logo forms by itself
  if (await page.evaluate(() => document.documentElement.classList.contains('flow'))) await page.waitForTimeout(100);
  await page.waitForTimeout(60);
  if (await page.evaluate(() => document.documentElement.classList.contains('still'))) return page.waitForTimeout(150);
  await page.waitForFunction(() => document.querySelector('#city').dataset.state === 'sharp', null, { timeout: 20000 }).catch(() => console.log('never settled'));
};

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
  await Promise.all(chosen(['laptop', 'desktop']).map(async ([name, size]) => {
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
      await settle(page);
      await page.screenshot({ path: `${out}/moving-${name}-${String(i).padStart(2, '0')}.png` });
    }
    await browser.close();
  }));
}

if (what === 'read') {
  const step = Number(process.env.STEP || 0.22); // of a screen
  const queue = chosen(Object.keys(sizes));
  const next = async () => {
    const job = queue.shift();
    if (!job) return;
    const [name, size] = job;
    const browser = await launch();
    const page = await open(browser, name, size, process.env.CALM ? { reducedMotion: 'reduce' } : /phone|tablet/.test(name) ? { isMobile: true, hasTouch: true } : {});
    const lab = await browser.newPage(); // reads the pictures' pixels
    await page.addStyleTag({ content: 'html { scroll-behavior: auto !important } .unseen :is(h1, h2, p, li, dl, .logo, nav > *) { opacity: 0 !important }' });
    await page.waitForTimeout(1600);
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    let checked = 0;
    let worst = [21, ''];
    for (let y = 0; y < end + 1; y = y === end ? end + 1 : Math.min(end, y + size[1] * step)) {
      await page.evaluate((v) => scrollTo(0, v), y);
      await settle(page);
      const words = await page.evaluate(() => {
        const range = document.createRange();
        // on an upright phone the words slip under the picture: there they are gone, not badly readable
        const stage = document.querySelector('.stage');
        const edge = stage.offsetHeight && innerWidth / innerHeight < 0.9 ? stage.getBoundingClientRect().bottom + 56 : -1;
        const under = (el, r) => el.closest('.story .scene:not(.hero)') && r.top < edge;
        return [...document.querySelectorAll('.logo, nav > *, h1, h2, .scene p:not(.actions), .scene li')].flatMap((el) => {
          // words that are fading out are on their way, not there to be read
          if (Number(getComputedStyle(el.closest('.text') ?? el).opacity) < 0.9) return [];
          range.selectNodeContents(el);
          return [...range.getClientRects()].filter((r) => !under(el, r) && r.width > 3 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth)
            .map((r) => ({ text: el.textContent.trim().slice(0, 30), colour: getComputedStyle(el).color, box: [r.x, r.y, r.width, r.height] }));
        });
      });
      await page.evaluate(() => document.body.classList.add('unseen'));
      const shot = (await page.screenshot({ animations: 'allow' })).toString('base64');
      await page.evaluate(() => document.body.classList.remove('unseen'));
      const found = await lab.evaluate(async ({ shot, words, width }) => {
        const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob());
        const c = new OffscreenCanvas(img.width, img.height).getContext('2d');
        c.drawImage(img, 0, 0);
        const k = img.width / width;
        const light = (v) => v.map((n) => (n /= 255) <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4).reduce((s, n, i) => s + n * [0.2126, 0.7152, 0.0722][i], 0);
        return words.map(({ text, colour, box }) => {
          const [x, y, w, h] = box.map((v) => Math.round(v * k));
          const left = Math.max(0, x), top = Math.max(0, y);
          const cw = Math.min(img.width, x + w) - left, ch = Math.min(img.height, y + h) - top;
          if (cw < 1 || ch < 1) return null;
          const d = c.getImageData(left, top, cw, ch).data;
          const ink = light(colour.match(/[\d.]+/g).slice(0, 3).map(Number));
          const all = [];
          for (let i = 0; i < d.length; i += 4) {
            const p = light([d[i], d[i + 1], d[i + 2]]);
            all.push((Math.max(p, ink) + 0.05) / (Math.min(p, ink) + 0.05));
          }
          all.sort((a, b) => a - b);
          return [all[Math.floor(all.length * 0.002)], text];
        }).filter(Boolean);
      }, { shot, words, width: size[0] });
      checked += found.length;
      for (const f of found) {
        if (f[0] < worst[0]) worst = f;
        if (f[0] < 4.5) console.log(`  ${name} at ${Math.round(y)}: "${f[1]}" has a contrast of only ${f[0].toFixed(1)}`);
      }
    }
    console.log(`${name}: ${checked} pieces of text checked, lowest contrast ${worst[0].toFixed(1)} ("${worst[1]}")`);
    await browser.close();
    await next();
  };
  await Promise.all([next(), next(), next()]);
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
      // The picture that goes with a shared link. Chats show it small, and some cut it to
      // a square, so everything that matters is large and in the middle.
      const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
      await page.goto(`${url}404.html`);
      await page.evaluate(async () => {
        // the old city's dot is orange, which only shows on white
        const logo = (await (await fetch('/logo.svg')).text()).replace(/#f08a2c/gi, '#fff');
        document.body.innerHTML = `<canvas width="1200" height="630"></canvas><div class="m">${logo}</div><div class="w">${logo}</div>`;
        document.head.insertAdjacentHTML('beforeend', `<style>
          html, body { background: #f08a2c !important; margin: 0; overflow: hidden }
          canvas, .m, .w { position: absolute; left: 0; top: 0 }
          .m { left: 390px; top: 24px; width: 420px; color: #0c2231; --dot: #fff }
          .w { left: 330px; top: 462px; width: 540px; color: #0c2231 }
          svg { display: block; width: 100% }
        </style>`);
        // the logo in two parts, one above the other: the mark, and the words
        for (const [name, keep] of [['.m', (x) => x < 120], ['.w', (x) => x >= 120]]) {
          const svg = document.querySelector(`${name} svg`);
          [...svg.children].forEach((el) => keep(el.getBBox().x) || el.remove());
          const b = svg.getBBox();
          svg.setAttribute('viewBox', `${b.x - 3} ${b.y - 3} ${b.width + 6} ${b.height + 6}`);
        }
        // the city from above, faint, and out of the way of the mark and the name
        const d = new Int16Array(await (await fetch('/city.bin')).arrayBuffer());
        const n = d[0];
        const c = document.querySelector('canvas').getContext('2d');
        c.fillStyle = '#e07310';
        for (let i = 0; i < n - 4; i++) {
          const x = 600 + (d[2 + i] - 471) * 0.26;
          const y = 300 - (d[2 + n + i] + 240) * 0.26;
          const far = Math.hypot(x - 600, y - 315);
          c.globalAlpha = Math.min(1, Math.max(0, (far - 300) / 130)) * 0.8;
          if (!c.globalAlpha || x < -9 || x > 1209) continue;
          c.beginPath();
          c.arc(x, y, Math.max(1.5, d[2 + 4 * n + i] * 0.034), 0, 7);
          c.fill();
        }
      });
      await page.screenshot({ path: `${out}/share.png` });
      await browser.close();
    })(),
  ]);
}
