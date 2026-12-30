import { City } from './city';
import { scenes, type Scene } from './scenes';

const root = document.documentElement;
const canvas = document.querySelector<HTMLCanvasElement>('#city')!;
const marks = [...document.querySelectorAll<HTMLElement>('[data-scene]')];
const covers = [...document.querySelectorAll<HTMLElement>('[data-cover]')];
const names = [...document.querySelectorAll<HTMLElement>('[data-at]')].map((el) => ({
  el,
  at: el.dataset.at!.split(',').map(Number) as [number, number],
  kind: el.dataset.kind as 'names' | 'isles',
  high: Number(el.dataset.high),
}));

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** The moving version, or the still one: the visitor's choice, or else what their device asks for. */
const calm = root.classList.contains('still');
document.querySelector('#motion')?.addEventListener('click', () => {
  try {
    localStorage.setItem('motion', calm ? 'on' : 'off');
  } catch {
    // without storage the choice cannot be kept, so the page follows the device
  }
  location.reload();
});

const rtl = root.dir === 'rtl';
const isTall = () => innerWidth / innerHeight < 0.9;
type Edge = [number, number, number];

/**
 * The scenes for a screen of this size. Upright, the picture gets what the words
 * leave free, so a long text on a short phone never covers the city.
 */
function plan(width: number, height: number, foot: number) {
  const tall = isTall();
  const set = scenes(tall, rtl, width / height);
  const side: Edge = rtl ? [1, 0, 0.04] : [-1, 0, 0.04];
  const stops = marks.map((el) => {
    const scene = set[el.dataset.scene!];
    let clear = side;
    const text = el.querySelector<HTMLElement>('.text');
    if (tall && scene.clear && text) {
      const free = Math.max(0.3, 1 - (text.offsetHeight + foot) / height - 0.04);
      scene.fy = free * 0.54;
      scene.fh = free;
      // the fade starts a little above the words and ends where they begin
      clear = [0, -1, 1 - 2 * free + 0.16];
    }
    if (tall && el.id === 'join' && text) {
      const free = text.offsetTop / height;
      scene.fy = free * 0.54;
      scene.fh = free * 0.8;
    }
    return { el, scene, clear };
  });
  return stops;
}

/** A box around words: where it sits inside its holder, which may stick to the screen or fade. */
interface Words { box: DOMRect; holder: HTMLElement }

/** The boxes around every piece of text that can have the city behind it. */
function boxes(): Words[] {
  const range = document.createRange();
  return [...document.querySelectorAll('header .logo, header nav > *, .scene :is(h1, h2, p, li)')]
    .filter((el) => !el.closest('.names'))
    .map((el) => {
      // the range hugs the letters; a button also has a background
      range.selectNodeContents(el);
      const r = el.matches('.actions, .logo') ? el.firstElementChild!.getBoundingClientRect() : range.getBoundingClientRect();
      const holder = el.closest<HTMLElement>('.text, header, .scene')!;
      const h = holder.getBoundingClientRect();
      return { holder, box: new DOMRect(r.x - h.x, r.y - h.y, r.width, r.height) };
    })
    .filter(({ box }) => box.width > 0);
}

/** The boxes that show on a picture whose top is `top` pixels down the window, as the city wants them. */
function inView(all: Words[], top: number, height: number) {
  const at = new Map<HTMLElement, DOMRect | null>();
  for (const { holder } of all) {
    if (!at.has(holder)) at.set(holder, holder.style.opacity === '0' ? null : holder.getBoundingClientRect());
  }
  return all.flatMap(({ holder, box }) => {
    const h = at.get(holder);
    if (!h) return [];
    const y = h.y - top + box.y;
    if (y + box.height < -40 || y > height + 40) return [];
    return [[h.x + box.x + box.width / 2, y + box.height / 2, box.width / 2, box.height / 2]];
  });
}

/** Puts the place names on the picture that was drawn last. */
function label(city: City, tags: typeof names, s: Scene, clear: Edge, width: number, height: number) {
  for (const { el, at, kind, high } of tags) {
    // the names wait until the orange disc has become the old city's dot
    let show = clamp(s[kind] * 3 - 2) * clamp(1.5 - s.disc * 30);
    if (show) {
      const [x, y] = city.project(at[0], at[1], high);
      // no name may stand among the words
      if (clear[0] * (x * 2 - 1) + clear[1] * (1 - y * 2) + clear[2] > -0.06) show = 0;
      for (const [cx, cy, w, h] of city.words) {
        const far = Math.max(Math.abs(x * width - cx) - w - el.offsetWidth / 2, Math.abs(y * height - 12 - cy) - h - 14);
        show = Math.min(show, clamp((far - 6) / 24));
      }
      el.style.transform = `translate(${x * width}px, ${y * height}px) translate(${kind === 'names' ? '-50%, -100%' : '0, -50%'})`;
    }
    el.style.opacity = String(show);
  }
}

async function load() {
  const file = await fetch(canvas.dataset.src!).then((r) => {
    if (!r.ok) throw new Error(`city.bin: ${r.status}`);
    return r.arrayBuffer();
  });
  return new City(canvas, file, !calm && matchMedia('(pointer: coarse)').matches);
}

/**
 * Drawing pixels per CSS pixel for a picture that stands still: more than the
 * screen has, so that every dot has a clean edge, up to what graphics memory allows.
 */
const sharp = (width: number, height: number) =>
  Math.max(devicePixelRatio, Math.min(Math.max(2, devicePixelRatio * 1.5), 4, Math.sqrt(Number(canvas.dataset.most) / (width * height))));

/** The still version: every scene is drawn once, as a picture in its own section. */
async function still() {
  const city = await load();
  city.opening = 1;
  root.classList.add('has-city');
  const pictures = marks.filter((el) => el.offsetHeight > 0).map((el) => {
    const picture = document.createElement('canvas');
    picture.className = 'picture';
    picture.setAttribute('aria-hidden', 'true');
    const box = document.querySelector('.names')!.cloneNode(true) as HTMLElement;
    el.prepend(picture, box);
    const tags = names.map((n, i) => ({ ...n, el: box.children[i] as HTMLElement }));
    return { el, picture, tags };
  });

  let size = '';
  function draw() {
    // a phone's address bar only changes the height, and only a little
    const now = `${innerWidth} ${Math.round(innerHeight / 160)}`;
    if (now === size) return;
    size = now;
    const all = boxes();
    for (const { el, picture, tags } of pictures) {
      const width = el.clientWidth;
      const height = el.clientHeight;
      const foot = parseFloat(getComputedStyle(el).paddingBottom);
      const stop = plan(width, height, foot).find((s) => s.el === el)!;
      canvas.style.cssText = `width:${width}px;height:${height}px`;
      city.words = inView(all, el.getBoundingClientRect().top, height);
      city.resize(sharp(width, height));
      city.draw(stop.scene, stop.clear);
      picture.width = canvas.width;
      picture.height = canvas.height;
      picture.getContext('2d')!.drawImage(canvas, 0, 0);
      label(city, tags, stop.scene, stop.clear, width, height);
    }
  }
  await document.fonts.ready;
  draw();
  let wait = 0;
  addEventListener('resize', () => {
    clearTimeout(wait);
    wait = window.setTimeout(draw, 150);
  });
}

/** The moving version: one city behind the page, and scrolling moves the camera. */
async function moving() {
  const city = await load();
  root.classList.add('has-city');

  // as tall as the screen with a phone's address bar showing
  const small = document.body.appendChild(document.createElement('div'));
  small.style.cssText = 'position:fixed;top:0;width:0;height:100svh;visibility:hidden';

  let stops: { at: number; scene: Scene; clear: Edge }[] = [];
  let height = 0;
  let width = 0;
  /** Drawing pixels per CSS pixel while things move. At rest the city is always drawn sharp. */
  let pace = Math.min(devicePixelRatio, 2.5);
  let all: Words[] = [];
  let rest = 0;
  let touched = 0;
  let where = -1; // the scroll position shown, which trails the real one
  let frame = 0;
  let last = 0;
  let slow = 0;
  let pointer: [number, number] | null = null;
  let glow = 0;
  let opened = 0;

  function measure() {
    // a phone's address bar changes the height while scrolling; the canvas keeps its own
    height = canvas.clientHeight;
    width = canvas.clientWidth;
    // the words stand above the address bar, which hides the foot of the canvas
    const bar = Math.max(0, height - small.clientHeight);
    stops = plan(width, height, height * 0.06 + bar).map(({ el, scene, clear }) => {
      const r = el.getBoundingClientRect();
      // the last scene settles as its section arrives, and then scrolls away with it;
      // the city seen from above starts to fold while the section before it is still leaving
      const middle = el.id === 'join' ? 0 : r.height / 2 - height * (el.dataset.scene === 'above' ? 0.95 : 0.5);
      return { at: r.top + scrollY + middle, scene, clear };
    });
    stops[0].at = 0;
    all = boxes();
    wake();
  }

  /** Upright, the words stay under the picture, and fade before they would be carried across it. */
  const held = marks.filter((el) => !el.matches('.hero, .join')).flatMap((el) => {
    const text = el.querySelector<HTMLElement>('.text');
    return text ? [{ el, text }] : [];
  });
  function fadeWords() {
    const tall = isTall();
    const left = held.map(({ el }) => (tall ? clamp((el.getBoundingClientRect().bottom / innerHeight - 1.03) / 0.17) : 1));
    held.forEach(({ text }, i) => {
      const o = String(left[i]);
      if (text.style.opacity !== o) text.style.opacity = o;
    });
  }

  /** The scene at a scroll position. `real` is where the page is, which the picture trails. */
  function sceneAt(y: number, real: number): { scene: Scene; clear: Edge } {
    let i = stops.findIndex((s) => s.at > y);
    if (i === 0) return stops[0];
    // the mark leaves with the page itself, or it would slide over the words below it
    const end = stops[stops.length - 1];
    const gone = Math.max(0, real - end.at) / height;
    if (i < 0) return { ...end, scene: { ...end.scene, fy: end.scene.fy - gone } };
    const a = stops[i - 1];
    const b = stops[i];
    // each scene holds for a moment before it gives way to the next
    // the last one hurries, to be out of the way before its words arrive
    // and the fold into the mark takes all the way there is
    const [from, take] = i === stops.length - 1 ? [0.02, 0.45] : b.scene.fold > a.scene.fold ? [0, 0.88] : [0.14, 0.72];
    let t = clamp(((y - a.at) / (b.at - a.at) - from) / take);
    // every dot of the fold eases by itself, so there the scroll only sets the pace
    t = b.scene.fold > a.scene.fold ? t * 0.7 + ease(t) * 0.3 : ease(t);
    const out = { ...a.scene };
    for (const k of Object.keys(out) as (keyof Scene)[]) out[k] += (b.scene[k] - out[k]) * t;
    // sizes are blended by ratio, so that zooming keeps an even pace
    for (const k of ['w', 'h'] as const) out[k] = a.scene[k] * (b.scene[k] / a.scene[k]) ** t;
    out.fy -= gone;
    // the empty side belongs to whichever scene has words
    const one = a.scene.clear ? a : b;
    const two = b.scene.clear ? b : a;
    return { scene: out, clear: one.clear.map((v, n) => v + (two.clear[n] - v) * t) as Edge };
  }

  const hidden = () =>
    covers.some((el) => {
      const r = el.getBoundingClientRect();
      return r.top <= 0 && r.bottom >= height;
    });

  function tick(now: number) {
    frame = 0;
    const dt = Math.min(250, now - last || 16);
    // a slow machine gets fewer pixels while it moves; the picture sharpens when it stops
    if (last && now - last > 34 && now - last < 400) slow++;
    else slow = Math.max(0, slow - 1);
    if (slow > 12 && pace > 1) {
      pace = Math.max(1, pace * 0.8);
      slow = 0;
    }
    last = now;

    const goal = scrollY;
    fadeWords();
    if (where < 0) where = goal;
    where += (goal - where) * (1 - Math.exp(-dt / 90));
    if (Math.abs(goal - where) < 0.3) where = goal;
    opened = Math.min(1, opened + Math.min(dt, 64) / 1300);
    city.opening = 1 - (1 - opened) ** 4;

    const { scene: s, clear } = sceneAt(where, goal);
    const reach = pointer && s.fold < 0.05 && s.disc < 0.05 ? 1 : 0;
    glow += (reach - glow) * (1 - Math.exp(-dt / 160));
    if (glow < 0.01 && !reach) glow = 0;

    const busy = where !== goal || opened < 1 || Math.abs(reach - glow) > 0.01 || (glow > 0 && now - touched < 400);
    const still = !busy && rest > 0;
    if (!hidden()) {
      city.words = inView(all, 0, height);
      city.resize(still ? sharp(width, height) : pace);
      if (pointer) {
        const p = city.pick(...pointer);
        if (p) {
          const k = glow < 0.05 ? 1 : 1 - Math.exp(-dt / 70);
          city.touch[0] += (p[0] - city.touch[0]) * k;
          city.touch[1] += (p[1] - city.touch[1]) * k;
        }
      }
      city.touch[2] = glow;
      city.draw(s, clear);
      label(city, names, s, clear, width, height);
    }
    canvas.dataset.state = still ? 'sharp' : 'moving';
    if (busy) wake();
    else {
      last = 0;
      // a moment after the last movement, once more and at full quality
      clearTimeout(rest);
      rest = still ? 0 : window.setTimeout(wake, 90);
    }
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  addEventListener('scroll', wake, { passive: true });
  addEventListener('pointermove', (e) => {
    pointer = [e.clientX / width, e.clientY / height];
    touched = performance.now();
    wake();
  }, { passive: true });
  const leave = () => {
    pointer = null;
    wake();
  };
  root.addEventListener('pointerleave', leave);
  addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && leave());
  addEventListener('pointercancel', leave);
  new ResizeObserver(measure).observe(canvas);
  new ResizeObserver(measure).observe(document.body);
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('has-city'));
  measure();
  document.fonts.ready.then(measure);
}

(calm ? still() : moving()).catch((e) => {
  // without WebGL the page is still complete: the CSS has a flat version of each scene
  console.warn('The city could not be drawn.', e);
  root.classList.add('no-city');
});

/** The sensor box comes apart as it scrolls through the screen. */
const box = document.querySelector<HTMLCanvasElement>('#box');
if (box && !calm) {
  const total = Number(box.dataset.frames);
  const ctx = box.getContext('2d')!;
  const frames: HTMLImageElement[] = [];
  const ready: boolean[] = [];
  // the largest renders only where the screen can show them and the connection can carry them
  const net = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  const light = net?.saveData || /[23]g/.test(net?.effectiveType ?? '');
  const size = !light && box.clientWidth * devicePixelRatio > 900 ? 'large' : 'small';
  box.width = box.height = size === 'large' ? 1600 : 800;
  let now = -1; // how far it has come apart, 0 to 1, trailing the page like the city does
  let wanted = -1;
  let order = 0;
  let painted = 0;
  let frame = 0;
  let last = 0;

  /** Whole until most of it is on the screen, and in pieces before it leaves. */
  const goal = () => ease(clamp((innerHeight * 0.6 - box.getBoundingClientRect().top) / (innerHeight * 0.56)));

  function step(time: number) {
    frame = 0;
    const to = goal();
    const dt = Math.min(100, time - last || 16);
    last = time;
    now = now < 0 ? to : now + (to - now) * (1 - Math.exp(-dt / 90));
    if (Math.abs(to - now) < 0.004) now = to;
    // the closest picture that has arrived
    const exact = now * (total - 1);
    let best = -1;
    for (let i = 0; i < total; i++) if (ready[i] && (best < 0 || Math.abs(i - exact) < Math.abs(best - exact))) best = i;
    if (best >= 0 && best !== wanted) {
      wanted = best;
      const mine = ++order;
      // decoded off the main thread, so that scrolling never waits for a picture
      frames[best].decode().then(() => {
        if (mine < painted) return;
        painted = mine;
        ctx.clearRect(0, 0, box!.width, box!.height);
        ctx.drawImage(frames[best], 0, 0, box!.width, box!.height);
      }, () => {});
    }
    if (now !== to) wake();
    else last = 0;
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(step);
  }

  new IntersectionObserver((seen, io) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    io.disconnect();
    // every eighth picture first: on a slow connection it already moves, and then gets smoother
    const queue = [8, 4, 2, 1].flatMap((n) => Array.from({ length: total }, (_, i) => i).filter((i) => i % n === 0 && (n === 8 || i % (n * 2))));
    const next = () => {
      const i = queue.shift();
      if (i === undefined) return;
      const img = (frames[i] = new Image());
      img.onload = () => {
        ready[i] = true;
        wake();
        next();
      };
      img.onerror = next;
      img.src = `${box.dataset.src}/${size}/${String(i).padStart(2, '0')}.webp`;
    };
    for (let i = 0; i < 4; i++) next();
    addEventListener('scroll', wake, { passive: true });
  }, { rootMargin: '150% 0px' }).observe(box);
}
