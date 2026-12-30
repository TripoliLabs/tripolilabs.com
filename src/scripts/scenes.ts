/**
 * The scenes the page scrolls through. Each section with a data-scene attribute
 * names one; between two sections the numbers are blended.
 */
export interface Scene {
  /** What the camera looks at, metres from the clock tower (x east, y north). */
  x: number;
  y: number;
  /** Metres of ground that must fit in the free area, across and up. */
  w: number;
  h: number;
  /** Camera angle: 90 looks straight down. Yaw 0 has north at the top. */
  pitch: number;
  yaw: number;
  /** The free area next to the text, as fractions of the screen: centre and size. */
  fx: number;
  fy: number;
  fw: number;
  fh: number;
  /** The orange disc on the ground: radius as a fraction of the screen's height. */
  disc: number;
  /** Buildings: how far they stand up, and how faded they are. */
  rise: number;
  fade: number;
  /** Sensors standing in the city, 0 to 1. */
  sensors: number;
  /** 0 is the city, 1 is the logo. */
  fold: number;
  /** The dot on the old city: 0 is orange, 1 is white. */
  white: number;
  /** Place names: the neighbourhoods and the islands. */
  names: number;
  isles: number;
  /** 1 keeps the words' side of the screen empty. */
  clear: number;
  /** How strongly far buildings dissolve into the page. */
  haze: number;
}

const base: Scene = {
  x: 471, y: -240, w: 1500, h: 1500, pitch: 90, yaw: 0,
  fx: 0.5, fy: 0.5, fw: 1, fh: 1,
  disc: 0, rise: 1, fade: 0, sensors: 0, fold: 0, white: 0, names: 0, isles: 0, clear: 0, haze: 0,
};

/**
 * `tall` is a phone held upright: the words sit under the picture, not beside it.
 * `aspect` is the screen's width over its height.
 */
export function scenes(tall: boolean, rtl: boolean, aspect: number): Record<string, Scene> {
  const side = tall
    ? { fx: 0.5, fy: 0.3, fw: 1, fh: 0.56 }
    : { fx: 0.68, fy: 0.47, fw: 0.66, fh: 0.96 };
  const logo = tall ? { fx: 0.5, fy: 0.16, fw: 0.8, fh: 0.27 } : { fx: 0.71, fy: 0.45, fw: 0.54, fh: 0.84 };
  const alone = { fw: 0.9, fh: 0.84 };
  // on a phone the city is cut at the edges, so that its buildings stay big enough to see
  const city = { ...base, ...side, x: 0, y: 250, w: tall ? 4300 : 5800, h: 7600, pitch: 30, yaw: 128, clear: 1, haze: 1 };
  const mark = { ...base, x: -622, y: 78, w: 11100, h: 11100, rise: 0, fold: 1 };
  const all: Record<string, Scene> = {
    hero: tall
      ? { ...base, w: 900, h: 1500, fy: 0.36, disc: Math.max(0.545, 1.03 * Math.hypot(aspect / 2, 0.36)) }
      : { ...base, fx: 0.33, fw: 0.9, disc: Math.max(0.47 * aspect, 1.05 * Math.hypot(0.33 * aspect, 0.5)) },
    city: { ...city, names: 1 },
    blind: { ...city, yaw: 150, pitch: 40, rise: 0.02, fade: 1 },
    grid: { ...city, yaw: 172, pitch: 33, x: -100, y: 100, rise: 0.08, fade: 1, sensors: 1 },
    sea: { ...base, ...side, x: -4300, y: 3600, w: 7600, h: 7600, pitch: 62, yaw: -18, isles: 1, clear: 1, haze: 0.35 },
    above: { ...base, ...alone, x: 300, y: 200, w: 8200, h: 8200 },
    mark: { ...mark, ...alone },
    join: { ...mark, ...logo, disc: 2.6, white: 1 },
  };
  // the whole screen is orange by the end, however wide it is
  all.join.disc = 1.9 * Math.hypot(aspect, 1);
  // in Arabic the words are on the right, so the picture moves to the left
  if (rtl) for (const s of Object.values(all)) s.fx = 1 - s.fx;
  return all;
}

/** Where the sensors stand in the grid scene. An illustration, not a survey. */
export const SENSORS: [number, number][] = [
  [471, -240], [-20, -20], [-1290, 200], [-2250, 1500], [-1300, 1250], [1180, 790],
  [1650, -130], [430, -1450], [-900, -1100], [-520, 720], [330, 1180], [2350, 1500],
];
