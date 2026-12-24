// Tembaga Roads — the vale itself: one hand-laid open world, 3200 x 2400 paces,
// crossed by the copper road. Everything here is data: six landmarks the courier
// serves, three villages, a river with two bridges, a lake, pine woods, wheat
// fields, a dry salt flat in the south-east and the hills that wall the vale in.
// Decor (trees, rocks, flowers, houses) is scattered from a fixed seed so the
// world is the same on every load and every screenshot is reproducible.

export const WORLD = { w: 3200, h: 2400 };

// A tiny deterministic generator (mulberry32) so decor never depends on Math.random.
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The six stops of the courier round, in the order the parcels chain them.
// Each has a keeper who hands over the next parcel and a line of their own.
export const LANDMARKS = [
  { id: 'depot', name: 'Copper Depot', x: 420, y: 1960, kind: 'depot', keeper: 'Old Sari',
    line: 'Six parcels, courier. The road knows the way if you let it.',
    parcel: 'a crate of lamp oil' },
  { id: 'windmill', name: 'Kincir Windmill', x: 760, y: 1180, kind: 'windmill', keeper: 'Bram the Miller',
    line: 'Flour for the market, and mind the river bend — it bites carts.',
    parcel: 'two sacks of stone-ground flour' },
  { id: 'arch', name: 'The Listening Arch', x: 1500, y: 760, kind: 'arch', keeper: 'Wren, arch-warden',
    line: 'Stand under the arch at dusk and you can hear tomorrow. Take this north-east.',
    parcel: 'a sealed tube of star charts' },
  { id: 'observatory', name: 'Telescope Hill', x: 2380, y: 480, kind: 'observatory', keeper: 'Dr. Ilma',
    line: 'The comet ledger, for the shrine. Do not let it get wet.',
    parcel: 'the comet ledger, wrapped in waxed cloth' },
  { id: 'shrine', name: 'Shrine of the Ninth Well', x: 2720, y: 1280, kind: 'shrine', keeper: 'Sister Pita',
    line: 'Well-water for the market stalls. Nine wells, one road, no shortcuts.',
    parcel: 'a stoppered jar of ninth-well water' },
  { id: 'market', name: 'Pasar Tembaga Market', x: 1760, y: 1780, kind: 'market', keeper: 'Haji Rudi',
    line: 'Copper bells for the depot gate. Ring one on the way home, for luck.',
    parcel: 'a string of copper gate-bells' },
];

// The copper road: one long route the eye can follow from the depot, up past
// the windmill, over the river bridge, under the arch, to Telescope Hill,
// down the east track to the shrine, west to the market and home again.
export const ROAD = [
  [420, 1960], [520, 1720], [610, 1480], [760, 1180], [980, 1040], [1180, 920],
  [1360, 830], [1500, 760], [1760, 660], [2050, 560], [2380, 480], [2580, 760],
  [2720, 1040], [2720, 1280], [2480, 1520], [2140, 1680], [1760, 1780],
  [1400, 1900], [1000, 2000], [640, 2020], [420, 1960],
];

// A footpath shortcut through the pine woods (slower ground, shorter line).
export const PATH = [
  [760, 1180], [900, 1380], [1120, 1560], [1400, 1720], [1760, 1780],
];

// The river runs from the north-west hills to the lake in the south-west.
// Crossing off a bridge means wading: slow, and the parcel gets damp.
export const RIVER = [
  [1080, 0], [1120, 300], [1180, 560], [1240, 800], [1180, 1080], [1040, 1360],
  [880, 1620], [700, 1880], [560, 2140], [520, 2400],
];
export const BRIDGES = [
  { x: 1240, y: 815, angle: -0.42 },   // on the copper road, west of the arch
  { x: 905, y: 1575, angle: 0.85 },    // on the pine footpath
];
export const LAKE = { x: 430, y: 2240, rx: 330, ry: 190 };

// Ground regions, painted in order. kind drives colour and travel speed.
export const REGIONS = [
  { kind: 'meadow', x: 0, y: 0, w: 3200, h: 2400 },
  { kind: 'wheat', x: 240, y: 820, w: 620, h: 520 },
  { kind: 'wheat', x: 1980, y: 1420, w: 640, h: 460 },
  { kind: 'pinewood', x: 820, y: 1240, w: 760, h: 620 },
  { kind: 'pinewood', x: 2280, y: 120, w: 820, h: 520 },
  { kind: 'saltflat', x: 2380, y: 1760, w: 820, h: 640 },
  { kind: 'orchard', x: 1240, y: 1560, w: 520, h: 420 },
  { kind: 'hills', x: 0, y: 0, w: 3200, h: 150 },
  { kind: 'hills', x: 0, y: 2250, w: 3200, h: 150 },
  { kind: 'hills', x: 0, y: 0, w: 130, h: 2400 },
  { kind: 'hills', x: 3070, y: 0, w: 130, h: 2400 },
];

export const VILLAGES = [
  { name: 'Dusun Kincir', x: 700, y: 1300, houses: 7 },
  { name: 'Dusun Lengkung', x: 1580, y: 900, houses: 6 },
  { name: 'Dusun Pasar', x: 1900, y: 1640, houses: 8 },
];

// Wells: nine of them, one is the shrine's. Touching one refills stamina and
// stamps the courier's card — a reason to leave the road.
export const WELLS = [
  [520, 1760], [980, 900], [1500, 980], [2050, 760], [2620, 620],
  [2860, 1560], [1500, 2060], [900, 2080], [2720, 1400],
];

// Collectible copper coins and herb bundles, seeded along and off the road.
export function scatter() {
  const rand = rng(20261224);
  const trees = [], rocks = [], flowers = [], houses = [], coins = [], herbs = [], lamps = [];
  const nearRoad = (x, y, d) => ROAD.some(([rx, ry]) => (x - rx) ** 2 + (y - ry) ** 2 < d * d);
  const nearMark = (x, y, d) => LANDMARKS.some((m) => (x - m.x) ** 2 + (y - m.y) ** 2 < d * d);
  for (let i = 0; i < 900; i++) {
    const x = 160 + rand() * 2880, y = 180 + rand() * 2040;
    const inPine = REGIONS.some((r) => r.kind === 'pinewood' && x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);
    if (nearRoad(x, y, 90) || nearMark(x, y, 130)) continue;
    if (inPine || rand() < 0.3) trees.push({ x, y, s: 0.75 + rand() * 0.7, pine: inPine || rand() < 0.5 });
  }
  for (let i = 0; i < 220; i++) {
    const x = 150 + rand() * 2900, y = 170 + rand() * 2060;
    if (nearRoad(x, y, 70) || nearMark(x, y, 110)) continue;
    rocks.push({ x, y, s: 0.5 + rand() * 1.1, a: rand() * Math.PI });
  }
  for (let i = 0; i < 700; i++) {
    const x = 150 + rand() * 2900, y = 170 + rand() * 2060;
    flowers.push({ x, y, c: Math.floor(rand() * 4) });
  }
  for (const v of VILLAGES) {
    for (let i = 0; i < v.houses; i++) {
      const a = (i / v.houses) * Math.PI * 2 + rand() * 0.5;
      houses.push({ x: v.x + Math.cos(a) * (90 + rand() * 90), y: v.y + Math.sin(a) * (70 + rand() * 70),
        w: 54 + rand() * 26, hue: Math.floor(rand() * 4) });
    }
  }
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, ay] = ROAD[i], [bx, by] = ROAD[i + 1];
    const n = Math.floor(Math.hypot(bx - ax, by - ay) / 130);
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n;
      lamps.push({ x: ax + (bx - ax) * t + (j % 2 ? 34 : -34), y: ay + (by - ay) * t + (j % 2 ? -20 : 20) });
      if (rand() < 0.55) coins.push({ x: ax + (bx - ax) * t + (rand() - 0.5) * 120, y: ay + (by - ay) * t + (rand() - 0.5) * 120, taken: false });
    }
  }
  for (let i = 0; i < 26; i++) {
    herbs.push({ x: 200 + rand() * 2800, y: 220 + rand() * 1960, taken: false });
  }
  return { trees, rocks, flowers, houses, coins, herbs, lamps };
}

// Distance from a point to the river polyline, for wading checks.
export function riverDist(x, y) {
  let best = Infinity;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, ay] = RIVER[i], [bx, by] = RIVER[i + 1];
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
  }
  return best;
}

export function onBridge(x, y) {
  return BRIDGES.some((b) => Math.hypot(x - b.x, y - b.y) < 95);
}

export function groundAt(x, y) {
  const lakeD = ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2;
  if (lakeD < 1) return 'lake';
  if (riverDist(x, y) < 46 && !onBridge(x, y)) return 'river';
  let kind = 'meadow';
  for (const r of REGIONS) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) kind = r.kind;
  }
  return kind;
}

// Travel speed multiplier per ground kind (road itself is handled in main).
export const GROUND_SPEED = {
  meadow: 1, wheat: 0.82, pinewood: 0.78, saltflat: 0.9, orchard: 0.92,
  hills: 0.45, river: 0.42, lake: 0.35,
};
