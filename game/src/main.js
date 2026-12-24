// Tembaga Roads — Courier of the Nine Wells.
// An open-world courier game in one vale: walk or ride the copper scooter
// along the copper road (or cut through pinewood, wheat and salt flat),
// carry six parcels between six landmarks, stamp your card at the nine
// wells, and get home before the third dusk. Canvas 2D, keyboard + mouse,
// no network, no libraries. World data lives in world.js, sound in audio.js.
import { WORLD, LANDMARKS, ROAD, PATH, RIVER, BRIDGES, LAKE, REGIONS, VILLAGES, WELLS,
  scatter, groundAt, GROUND_SPEED, rng } from './world.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 720, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize);
resize();

const decor = scatter();
const DAY_SECONDS = 260;              // one full day-night cycle
const START_CLOCK = 0.30;             // morning, sun already up
const keys = new Set();
const mouse = { x: W / 2, y: H / 2, down: false };

const S = {
  screen: 'title',        // title | play | pause | win | lose
  mapOpen: false,
  time: 0,                // seconds played
  clock: START_CLOCK,     // 0..1 of a day
  day: 1,
  leg: 0,                 // delivering to LANDMARKS[(leg + 1) % 6]
  delivered: 0,
  carrying: true,
  coins: 0, herbs: 0, score: 0,
  wellsStamped: new Set(),
  banner: '', bannerUntil: 0,
  dialogue: '', dialogueUntil: 0,
  waypoint: null,
  rain: 0,
  finishedAt: 0,
};
const player = { x: 470, y: 2010, angle: -Math.PI / 2, speed: 0, stamina: 1, step: 0, riding: false };
const scooter = { x: 545, y: 1965, angle: -0.6 };
const cam = { x: player.x, y: player.y };

// Villagers wander their own village green; a few walk the road.
const npcs = [];
{
  const rand = rng(777);
  const coats = ['#b5524a', '#4a7ab5', '#c9a13b', '#5d8a4e', '#7a5aa0', '#b57a4a'];
  for (const v of VILLAGES) {
    for (let i = 0; i < 4; i++) {
      npcs.push({ hx: v.x, hy: v.y, x: v.x + (rand() - 0.5) * 220, y: v.y + (rand() - 0.5) * 170,
        a: rand() * Math.PI * 2, t: rand() * 10, coat: coats[Math.floor(rand() * coats.length)] });
    }
  }
  for (let i = 0; i < 5; i++) {
    const [x, y] = ROAD[2 + i * 3];
    npcs.push({ hx: x, hy: y, x, y, a: rand() * Math.PI * 2, t: rand() * 10, coat: coats[i % coats.length], roamer: true });
  }
}

function target() { return LANDMARKS[(S.leg + 1) % LANDMARKS.length]; }
function distTo(m) { return Math.hypot(player.x - m.x, player.y - m.y); }
function say(text, seconds = 5) { S.dialogue = text; S.dialogueUntil = S.time + seconds; }
function banner(text, seconds = 3.2) { S.banner = text; S.bannerUntil = S.time + seconds; }
function announce(text) { statusEl.textContent = text; }

function reset() {
  S.screen = 'play'; S.mapOpen = false; S.time = 0; S.clock = START_CLOCK; S.day = 1;
  S.leg = 0; S.delivered = 0; S.carrying = true; S.coins = 0; S.herbs = 0; S.score = 0;
  S.wellsStamped = new Set(); S.waypoint = null; S.finishedAt = 0;
  player.x = 470; player.y = 2010; player.angle = -Math.PI / 2; player.stamina = 1; player.riding = false;
  scooter.x = 545; scooter.y = 1965; scooter.angle = -0.6;
  for (const c of decor.coins) c.taken = false;
  for (const h of decor.herbs) h.taken = false;
  cam.x = player.x; cam.y = player.y;
  const m = target();
  say(`${LANDMARKS[0].keeper}: “${LANDMARKS[0].line}” — first parcel: ${LANDMARKS[0].parcel}, for ${m.name}.`, 7);
  announce('Tembaga Roads. Deliver six parcels before the third dusk.');
}

function roadDist(x, y) {
  let best = Infinity;
  for (const line of [ROAD, PATH]) {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i], [bx, by] = line[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
    }
  }
  return best;
}

function interact() {
  if (S.screen !== 'play') return;
  const m = target();
  if (S.carrying && distTo(m) < 120) {
    S.delivered += 1;
    S.score += 500;
    sfx.bell();
    if (S.delivered >= 6) {
      S.carrying = false;
      S.score += Math.max(0, Math.round((3 - S.day + (1 - S.clock)) * 300));
      S.finishedAt = S.time;
      S.screen = 'win';
      sfx.fanfare();
      announce('All six parcels delivered. You win.');
      return;
    }
    S.leg += 1;
    const next = target();
    banner(`Delivered to ${m.name} — ${S.delivered} of 6`);
    say(`${m.keeper}: “${m.line}” Next: ${m.parcel}, for ${next.name}.`, 7);
    announce(`Delivered to ${m.name}. Next stop ${next.name}.`);
    return;
  }
  const dScooter = Math.hypot(player.x - scooter.x, player.y - scooter.y);
  if (player.riding) {
    player.riding = false;
    player.x = scooter.x + Math.cos(scooter.angle + Math.PI / 2) * 34;
    player.y = scooter.y + Math.sin(scooter.angle + Math.PI / 2) * 34;
    sfx.engine(false);
    say('You park the copper scooter. E to ride again.', 2.5);
  } else if (dScooter < 70) {
    player.riding = true;
    sfx.engine(true);
    say('On the copper scooter: fast on the road, hopeless in the river. E to get off.', 3.5);
  }
}

function update(dt) {
  if (S.screen !== 'play') return;
  S.time += dt;
  const prevClock = S.clock;
  S.clock += dt / DAY_SECONDS;
  if (S.clock >= 1) { S.clock -= 1; }
  if (prevClock < 0.78 && S.clock >= 0.78) {          // dusk falls
    if (S.day >= 3) { S.screen = 'lose'; S.finishedAt = S.time; announce('The third dusk falls. The round is unfinished.'); return; }
    S.day += 1;
    banner(`Dusk — day ${S.day} of 3. The lamps come on along the road.`);
  }
  // Rain showers drift through on a slow deterministic schedule.
  const shower = Math.sin(S.time / 47) > 0.72;
  S.rain += ((shower ? 1 : 0) - S.rain) * Math.min(1, dt * 0.5);

  // --- movement -----------------------------------------------------------
  let mx = 0, my = 0;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;
  const moving = mx !== 0 || my !== 0;
  const ground = groundAt(player.x, player.y);
  const onRoad = roadDist(player.x, player.y) < 42;
  let speed = 0;
  if (moving) {
    const len = Math.hypot(mx, my);
    mx /= len; my /= len;
    player.angle = Math.atan2(my, mx);
    if (player.riding) {
      speed = (onRoad ? 430 : 235) * (ground === 'river' || ground === 'lake' ? 0.3 : GROUND_SPEED[ground] ** 0.5);
    } else {
      const sprint = (keys.has('shift')) && player.stamina > 0.02;
      speed = 178 * (sprint ? 1.55 : 1) * (onRoad ? 1.18 : GROUND_SPEED[ground]);
      player.stamina = Math.max(0, Math.min(1, player.stamina + (sprint ? -dt * 0.22 : dt * 0.16)));
      player.step += dt * (sprint ? 13 : 9);
    }
    let nx = player.x + mx * speed * dt;
    let ny = player.y + my * speed * dt;
    // Trees and houses are solid on foot and on the scooter alike.
    const blocked = (x, y) =>
      decor.trees.some((t) => Math.abs(t.x - x) < 26 && Math.abs(t.y - y) < 26 && Math.hypot(t.x - x, t.y - y) < 20) ||
      decor.houses.some((h) => Math.abs(h.x - x) < h.w * 0.55 && Math.abs(h.y - y) < 34);
    if (blocked(nx, ny)) {
      if (!blocked(nx, player.y)) ny = player.y;
      else if (!blocked(player.x, ny)) nx = player.x;
      else { nx = player.x; ny = player.y; if (Math.random() < dt * 2) sfx.bump(); }
    }
    player.x = Math.max(60, Math.min(WORLD.w - 60, nx));
    player.y = Math.max(70, Math.min(WORLD.h - 70, ny));
    if (player.riding) { scooter.x = player.x; scooter.y = player.y; scooter.angle = player.angle; }
  } else if (!player.riding) {
    player.stamina = Math.min(1, player.stamina + dt * 0.25);
  }
  player.speed = moving ? speed : 0;

  // --- pickups, wells -----------------------------------------------------
  for (const c of decor.coins) {
    if (!c.taken && Math.hypot(c.x - player.x, c.y - player.y) < 34) {
      c.taken = true; S.coins += 1; S.score += 10; sfx.coin();
    }
  }
  for (const h of decor.herbs) {
    if (!h.taken && Math.hypot(h.x - player.x, h.y - player.y) < 36) {
      h.taken = true; S.herbs += 1; S.score += 25; player.stamina = 1; sfx.herb();
      say('A bundle of road-herbs. Stamina restored.', 2.5);
    }
  }
  WELLS.forEach(([wx, wy], i) => {
    if (!S.wellsStamped.has(i) && Math.hypot(wx - player.x, wy - player.y) < 56) {
      S.wellsStamped.add(i); S.score += 40; player.stamina = 1; sfx.well();
      banner(`Well ${S.wellsStamped.size} of 9 stamped on your card`);
    }
  });

  // --- villagers ----------------------------------------------------------
  for (const n of npcs) {
    n.t -= dt;
    if (n.t <= 0) { n.t = 2 + (Math.sin(n.hx + S.time) * 0.5 + 0.5) * 4; n.a += Math.sin(S.time * 1.7 + n.hy) * 1.9; }
    const nx = n.x + Math.cos(n.a) * 26 * dt;
    const ny = n.y + Math.sin(n.a) * 26 * dt;
    if (Math.hypot(nx - n.hx, ny - n.hy) < (n.roamer ? 260 : 170)) { n.x = nx; n.y = ny; }
    else n.a += Math.PI;
  }

  // Camera eases after the courier, looking a little ahead when riding.
  const look = player.riding ? 90 : 30;
  cam.x += (player.x + Math.cos(player.angle) * look - cam.x) * Math.min(1, dt * 3.2);
  cam.y += (player.y + Math.sin(player.angle) * look - cam.y) * Math.min(1, dt * 3.2);
}

// --- rendering -------------------------------------------------------------
const GROUND_COLOURS = {
  meadow: '#7fae56', wheat: '#d9b45c', pinewood: '#4d7a45', saltflat: '#e3dcc8',
  orchard: '#8fbf6a', hills: '#6b7f52',
};
function daylight() {
  // 0 at night, 1 at noon; dawn and dusk are ramps.
  const c = S.clock;
  if (c < 0.22 || c > 0.86) return 0;
  if (c < 0.34) return (c - 0.22) / 0.12;
  if (c > 0.74) return 1 - (c - 0.74) / 0.12;
  return 1;
}
function view() {
  const scale = H / 880;
  return { scale, ox: W / 2 - cam.x * scale, oy: H / 2 - cam.y * scale };
}
function polyline(points, width, colour, dash) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineWidth = width; ctx.strokeStyle = colour;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}
function circle(x, y, r, colour) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = colour; ctx.fill();
}
function label(text, x, y, size, colour, align = 'center', weight = '700') {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = 'rgba(24,32,20,0.55)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour; ctx.fillText(text, x, y);
}

function drawLandmark(m) {
  const { x, y } = m;
  ctx.save(); ctx.translate(x, y);
  // Plaza disc every landmark stands on.
  circle(0, 10, 86, 'rgba(226,204,160,0.85)');
  circle(0, 10, 86, 'rgba(0,0,0,0)');
  ctx.beginPath(); ctx.arc(0, 10, 86, 0, Math.PI * 2);
  ctx.lineWidth = 4; ctx.strokeStyle = '#b07a3f'; ctx.stroke();
  if (m.kind === 'depot') {
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(-62, -34, 124, 78);
    ctx.fillStyle = '#a63d2e'; ctx.beginPath();
    ctx.moveTo(-72, -34); ctx.lineTo(0, -84); ctx.lineTo(72, -34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d3d22'; ctx.fillRect(-24, -6, 48, 50);
    ctx.fillStyle = '#e8c87a'; ctx.fillRect(-52, -22, 20, 20); ctx.fillRect(32, -22, 20, 20);
    ctx.fillStyle = '#c97b3f'; ctx.fillRect(-84, 22, 26, 22); ctx.fillRect(58, 26, 26, 22); ctx.fillRect(64, 4, 22, 20);
  } else if (m.kind === 'windmill') {
    ctx.fillStyle = '#e6dcc4'; ctx.beginPath();
    ctx.moveTo(-30, 46); ctx.lineTo(-16, -58); ctx.lineTo(16, -58); ctx.lineTo(30, 46); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a63d2e'; ctx.beginPath();
    ctx.moveTo(-22, -58); ctx.lineTo(0, -86); ctx.lineTo(22, -58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d3d22'; ctx.fillRect(-11, 8, 22, 38);
    const a = S.time * 0.7;
    ctx.strokeStyle = '#f2ead2'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const ang = a + (i * Math.PI) / 2;
      ctx.beginPath(); ctx.moveTo(0, -52);
      ctx.lineTo(Math.cos(ang) * 74, -52 + Math.sin(ang) * 74); ctx.stroke();
    }
    circle(0, -52, 9, '#8a5a34');
  } else if (m.kind === 'arch') {
    ctx.fillStyle = '#9b9484';
    ctx.fillRect(-66, -66, 30, 112); ctx.fillRect(36, -66, 30, 112);
    ctx.beginPath(); ctx.arc(0, -40, 66, Math.PI, 0); ctx.lineTo(66, -40); ctx.lineTo(-66, -40);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7d7666';
    for (let i = 0; i < 5; i++) ctx.fillRect(-60 + i * 26, -78 + Math.abs(i - 2) * 7, 20, 14);
    circle(0, -108, 13, '#e8c87a');
    ctx.strokeStyle = '#b07a3f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -108, 19, 0, Math.PI * 2); ctx.stroke();
  } else if (m.kind === 'observatory') {
    circle(0, 16, 58, '#8f9bb0');
    ctx.fillStyle = '#dfe6ee'; ctx.beginPath(); ctx.arc(0, 6, 52, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d6b82'; ctx.fillRect(-52, 2, 104, 44);
    ctx.save(); ctx.rotate(-0.65);
    ctx.fillStyle = '#c97b3f'; ctx.fillRect(6, -12, 96, 20);
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(88, -16, 18, 28);
    ctx.restore();
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(-16, 16, 14, 18); ctx.fillRect(14, 16, 14, 18);
  } else if (m.kind === 'shrine') {
    circle(0, 14, 40, '#7d7666'); circle(0, 14, 30, '#3f7f96'); circle(0, 14, 19, '#57a7bd');
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(-48, -52, 10, 66); ctx.fillRect(38, -52, 10, 66);
    ctx.fillStyle = '#a63d2e'; ctx.beginPath();
    ctx.moveTo(-66, -52); ctx.lineTo(0, -96); ctx.lineTo(66, -52); ctx.lineTo(48, -40);
    ctx.lineTo(-48, -40); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8c87a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, -8); ctx.stroke();
    circle(0, -2, 7, '#c97b3f');
  } else if (m.kind === 'market') {
    const awnings = ['#a63d2e', '#2e7a8a', '#c9a13b', '#5d8a4e', '#7a5aa0', '#b5524a'];
    for (let i = 0; i < 6; i++) {
      const sx = -88 + (i % 3) * 76, sy = -46 + Math.floor(i / 3) * 74;
      ctx.fillStyle = '#8a5a34'; ctx.fillRect(sx, sy + 18, 62, 30);
      ctx.fillStyle = awnings[i]; ctx.beginPath();
      ctx.moveTo(sx - 6, sy + 20); ctx.lineTo(sx + 31, sy - 12); ctx.lineTo(sx + 68, sy + 20);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(sx + 24, sy - 4, 12, 24);
      circle(sx + 16, sy + 34, 7, '#e8873a'); circle(sx + 32, sy + 36, 7, '#c93b3b'); circle(sx + 47, sy + 34, 7, '#8fbf6a');
    }
  }
  ctx.restore();
  label(m.name, x, y + 112, 25, '#fff7e0');
  // Keeper figure beside the plaza.
  drawPerson(x + 58, y + 52, Math.sin(S.time * 2 + x) * 0.3, '#7a3b2e', false);
}

function drawPerson(x, y, angle, coat, isPlayer) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,30,18,0.30)';
  ctx.beginPath(); ctx.ellipse(3, 14, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  const bob = isPlayer && player.speed > 0 && !player.riding ? Math.sin(player.step) * 2.2 : 0;
  ctx.translate(0, bob * 0.4);
  // Legs scissor when walking.
  ctx.strokeStyle = '#3d3a4a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  const swing = isPlayer && player.speed > 0 ? Math.sin(player.step) * 8 : 3;
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(-swing, 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(swing, 16); ctx.stroke();
  // Coat, parcel on the courier's back, head and wide hat.
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.ellipse(0, -4, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
  if (isPlayer && S.carrying) {
    ctx.fillStyle = '#c9a15c'; ctx.fillRect(-11, -14, 22, 18);
    ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 2; ctx.strokeRect(-11, -14, 22, 18);
    ctx.beginPath(); ctx.moveTo(-11, -5); ctx.lineTo(11, -5); ctx.stroke();
  }
  circle(0, -24, 9, '#e8b98a');
  ctx.fillStyle = isPlayer ? '#c97b3f' : '#6b7f52';
  ctx.beginPath(); ctx.ellipse(0, -28, 17, 6, angle * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-8, -38, 16, 9);
  ctx.restore();
}

function drawScooter(x, y, angle) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(20,30,18,0.32)';
  ctx.beginPath(); ctx.ellipse(2, 12, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
  circle(-24, 6, 11, '#2c2c34'); circle(26, 6, 11, '#2c2c34');
  circle(-24, 6, 5, '#c9c9c9'); circle(26, 6, 5, '#c9c9c9');
  ctx.fillStyle = '#b5622e';
  ctx.beginPath(); ctx.ellipse(0, -2, 30, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a4520'; ctx.fillRect(-16, -13, 24, 9);          // saddle
  ctx.strokeStyle = '#5d3d22'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(22, -4); ctx.lineTo(30, -20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30, -20); ctx.lineTo(22, -26); ctx.moveTo(30, -20); ctx.lineTo(38, -24); ctx.stroke();
  circle(33, -12, 6, '#ffe9a8');                                       // headlamp
  ctx.fillStyle = '#c9a15c'; ctx.fillRect(-38, -16, 16, 14);           // rear crate
  ctx.restore();
}

function drawWorld() {
  const { scale, ox, oy } = view();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#5d8a4e'; ctx.fillRect(0, 0, W, H);
  ctx.translate(ox, oy); ctx.scale(scale, scale);
  const vx0 = cam.x - W / scale / 2 - 160, vx1 = cam.x + W / scale / 2 + 160;
  const vy0 = cam.y - H / scale / 2 - 160, vy1 = cam.y + H / scale / 2 + 160;
  const seen = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;

  for (const r of REGIONS) {
    ctx.fillStyle = GROUND_COLOURS[r.kind];
    ctx.fillRect(r.x, r.y, r.w, r.h);
    if (r.kind === 'wheat') {
      ctx.strokeStyle = 'rgba(160,120,40,0.35)'; ctx.lineWidth = 3;
      for (let x = r.x + 24; x < r.x + r.w; x += 46) {
        ctx.beginPath(); ctx.moveTo(x, r.y + 8); ctx.lineTo(x + 14, r.y + r.h - 8); ctx.stroke();
      }
    }
    if (r.kind === 'hills') {
      ctx.fillStyle = 'rgba(90,110,70,0.8)';
      for (let x = r.x + 40; x < r.x + r.w; x += 110) {
        for (let y = r.y + 40; y < r.y + r.h; y += 90) {
          ctx.beginPath(); ctx.moveTo(x - 42, y + 26); ctx.lineTo(x, y - 30); ctx.lineTo(x + 42, y + 26);
          ctx.closePath(); ctx.fill();
        }
      }
    }
  }
  // Lake and river.
  ctx.fillStyle = '#4a90a8';
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath(); ctx.ellipse(LAKE.x - 70, LAKE.y - 40, LAKE.rx * 0.55, LAKE.ry * 0.4, -0.3, 0, Math.PI * 2); ctx.fill();
  polyline(RIVER, 92, '#4a90a8');
  polyline(RIVER, 64, '#57a7bd');
  polyline(RIVER, 10, 'rgba(255,255,255,0.28)');

  // The copper road, its pale centre line, and the pine footpath.
  polyline(PATH, 26, '#c9b184');
  polyline(ROAD, 58, '#a9763f');
  polyline(ROAD, 48, '#c08a4a');
  polyline(ROAD, 5, 'rgba(255,240,200,0.75)', [26, 30]);
  for (const b of BRIDGES) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle);
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(-86, -30, 172, 60);
    ctx.fillStyle = '#a9763f';
    for (let x = -80; x < 84; x += 18) ctx.fillRect(x, -30, 11, 60);
    ctx.fillStyle = '#5d3d22'; ctx.fillRect(-86, -36, 172, 8); ctx.fillRect(-86, 28, 172, 8);
    ctx.restore();
  }
  // Route ribbon to the current objective.
  if (S.screen === 'play' && S.carrying) {
    const m = target();
    const pulse = 0.55 + Math.sin(S.time * 3) * 0.25;
    polyline([[player.x, player.y], [m.x, m.y]], 6, `rgba(255,214,110,${pulse})`, [4, 22]);
    ctx.beginPath(); ctx.arc(m.x, m.y, 104 + Math.sin(S.time * 3) * 10, 0, Math.PI * 2);
    ctx.lineWidth = 6; ctx.strokeStyle = `rgba(255,214,110,${pulse})`; ctx.stroke();
  }
  if (S.waypoint) {
    const { x, y } = S.waypoint;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 16, y - 16); ctx.lineTo(x + 16, y + 16);
    ctx.moveTo(x + 16, y - 16); ctx.lineTo(x - 16, y + 16); ctx.stroke();
  }

  for (const f of decor.flowers) {
    if (!seen(f.x, f.y)) continue;
    circle(f.x, f.y, 4, ['#e87a9a', '#f2d06b', '#ffffff', '#b57ed6'][f.c]);
  }
  for (const h of decor.houses) {
    if (!seen(h.x, h.y)) continue;
    ctx.fillStyle = ['#e6dcc4', '#e8cdb0', '#dcc7a8', '#efe3cc'][h.hue];
    ctx.fillRect(h.x - h.w / 2, h.y - 22, h.w, 44);
    ctx.fillStyle = ['#a63d2e', '#8a5a34', '#2e7a8a', '#7a4a3a'][h.hue];
    ctx.beginPath(); ctx.moveTo(h.x - h.w / 2 - 8, h.y - 22); ctx.lineTo(h.x, h.y - 52);
    ctx.lineTo(h.x + h.w / 2 + 8, h.y - 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d3d22'; ctx.fillRect(h.x - 8, h.y - 2, 16, 24);
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(h.x - h.w / 2 + 8, h.y - 12, 11, 11);
  }
  for (const v of VILLAGES) if (seen(v.x, v.y)) label(v.name, v.x, v.y - 150, 24, '#fff7e0');
  WELLS.forEach(([wx, wy], i) => {
    if (!seen(wx, wy)) return;
    circle(wx, wy, 30, '#7d7666'); circle(wx, wy, 21, '#3f7f96');
    label(S.wellsStamped.has(i) ? '✓ well' : 'well', wx, wy + 48, 19, '#eaf6ff');
  });
  for (const c of decor.coins) {
    if (c.taken || !seen(c.x, c.y)) continue;
    const bob = Math.sin(S.time * 4 + c.x) * 3;
    circle(c.x, c.y + bob, 11, '#e8b93b'); circle(c.x, c.y + bob, 7, '#f7d774');
  }
  for (const h of decor.herbs) {
    if (h.taken || !seen(h.x, h.y)) continue;
    ctx.strokeStyle = '#2e7a4e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(h.x, h.y + 10);
      ctx.quadraticCurveTo(h.x + i * 8, h.y - 8, h.x + i * 13, h.y - 20); ctx.stroke();
    }
    circle(h.x, h.y - 22, 6, '#b57ed6');
  }
  for (const r of decor.rocks) {
    if (!seen(r.x, r.y)) continue;
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.a); ctx.scale(r.s, r.s);
    ctx.fillStyle = '#8d8d84';
    ctx.beginPath(); ctx.moveTo(-18, 10); ctx.lineTo(-8, -14); ctx.lineTo(12, -10); ctx.lineTo(19, 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-8, -13, 12, 6);
    ctx.restore();
  }
  for (const m of LANDMARKS) if (seen(m.x, m.y)) drawLandmark(m);
  for (const n of npcs) if (seen(n.x, n.y)) drawPerson(n.x, n.y, n.a, n.coat, false);
  if (!player.riding) drawScooter(scooter.x, scooter.y, scooter.angle);
  if (player.riding) {
    drawScooter(player.x, player.y, player.angle);
    drawPerson(player.x - Math.cos(player.angle) * 4, player.y - 16, player.angle, '#2e7a8a', true);
  } else {
    drawPerson(player.x, player.y, player.angle, '#2e7a8a', true);
  }
  // Trees last, so canopies overlap the courier in the woods.
  for (const t of decor.trees) {
    if (!seen(t.x, t.y)) continue;
    ctx.save(); ctx.translate(t.x, t.y); ctx.scale(t.s, t.s);
    ctx.fillStyle = 'rgba(20,30,18,0.25)';
    ctx.beginPath(); ctx.ellipse(6, 12, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5d3d22'; ctx.fillRect(-4, -6, 8, 20);
    if (t.pine) {
      ctx.fillStyle = '#2e5d3a';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(-30 + i * 7, -4 - i * 20); ctx.lineTo(0, -44 - i * 20);
        ctx.lineTo(30 - i * 7, -4 - i * 20); ctx.closePath(); ctx.fill();
      }
    } else {
      circle(0, -30, 30, '#4d7a45'); circle(-20, -16, 21, '#5d8a4e'); circle(20, -16, 21, '#679a54');
      circle(-8, -38, 5, '#e8873a'); circle(12, -24, 5, '#e8873a');
    }
    ctx.restore();
  }
  for (const l of decor.lamps) {
    if (!seen(l.x, l.y)) continue;
    ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x, l.y - 34); ctx.stroke();
    circle(l.x, l.y - 40, 8, daylight() < 0.6 ? '#ffd76e' : '#e8e0c8');
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Dusk/night wash with a lantern hole around the courier.
  const dark = 1 - daylight();
  if (dark > 0.03) {
    ctx.fillStyle = `rgba(16,22,48,${dark * 0.52})`;
    ctx.fillRect(0, 0, W, H);
    const px = ox + player.x * scale, py = oy + player.y * scale;
    const grad = ctx.createRadialGradient(px, py, 30, px, py, 300);
    grad.addColorStop(0, `rgba(255,190,90,${dark * 0.34})`);
    grad.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  }
  if (S.clock > 0.68 && S.clock < 0.84) {           // sunset band
    ctx.fillStyle = 'rgba(232,110,60,0.14)'; ctx.fillRect(0, 0, W, H);
  }
  if (S.rain > 0.03) {
    ctx.strokeStyle = `rgba(190,215,240,${S.rain * 0.55})`; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = ((i * 173 + S.time * 620) % (W + 80)) - 40;
      const ry = ((i * 271 + S.time * 980) % (H + 60)) - 30;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 22);
    }
    ctx.stroke();
  }
}

function panel(x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(24,34,24,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,200,122,0.65)'; ctx.lineWidth = 2; ctx.stroke();
}
function clockText() {
  const hours = Math.floor(S.clock * 24);
  const mins = Math.floor((S.clock * 24 - hours) * 60);
  return `Day ${S.day} · ${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}
function drawMinimap(x, y, w, h, full) {
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, full ? 18 : 12); ctx.clip();
  ctx.fillStyle = '#6f9a52'; ctx.fillRect(x, y, w, h);
  for (const r of REGIONS) {
    ctx.fillStyle = GROUND_COLOURS[r.kind];
    ctx.fillRect(x + r.x * sx, y + r.y * sy, r.w * sx, r.h * sy);
  }
  ctx.fillStyle = '#4a90a8';
  ctx.beginPath(); ctx.ellipse(x + LAKE.x * sx, y + LAKE.y * sy, LAKE.rx * sx, LAKE.ry * sy, 0, 0, Math.PI * 2); ctx.fill();
  const line = (pts, width, colour, dash) => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * sx, y + py * sy) : ctx.moveTo(x + px * sx, y + py * sy)));
    ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
  };
  line(RIVER, full ? 9 : 5, '#4a90a8');
  line(PATH, full ? 5 : 3, '#c9b184', [6, 6]);
  line(ROAD, full ? 8 : 5, '#c08a4a');
  if (S.carrying) line([[player.x, player.y], [target().x, target().y]], full ? 4 : 2.5, '#ffd76e', [3, 8]);
  for (const [wx, wy] of WELLS) circle(x + wx * sx, y + wy * sy, full ? 6 : 3.5, '#57a7bd');
  for (const v of VILLAGES) circle(x + v.x * sx, y + v.y * sy, full ? 7 : 4, '#e6dcc4');
  for (const m of LANDMARKS) {
    const isTarget = S.carrying && m === target();
    circle(x + m.x * sx, y + m.y * sy, isTarget ? (full ? 15 : 9) : (full ? 10 : 6), isTarget ? '#ffd76e' : '#a63d2e');
    circle(x + m.x * sx, y + m.y * sy, full ? 5 : 3, '#fff7e0');
    if (full) label(m.name, x + m.x * sx, y + m.y * sy - 26, 21, '#fff7e0');
  }
  if (full) for (const v of VILLAGES) label(v.name, x + v.x * sx, y + v.y * sy + 24, 17, '#eaf2da');
  // The courier, with a facing tick.
  const px = x + player.x * sx, py = y + player.y * sy;
  circle(px, py, full ? 11 : 7, '#2e7a8a');
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(player.angle) * (full ? 24 : 15), py + Math.sin(player.angle) * (full ? 24 : 15)); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(232,200,122,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, full ? 18 : 12); ctx.stroke();
  if (!full) label('M — map', x + w / 2, y - 14, 15, '#fff7e0');
}

function drawHUD() {
  const m = target();
  // Quest card.
  panel(18, 16, 430, S.carrying ? 104 : 76);
  label('✉  THE COURIER ROUND', 38, 40, 17, '#e8c87a', 'left');
  if (S.carrying) {
    label(`Carrying ${LANDMARKS[S.leg].parcel}`, 38, 68, 19, '#fff7e0', 'left', '600');
    label(`→ ${m.name} · ${Math.round(distTo(m))} paces · parcel ${S.delivered + 1} of 6`, 38, 96, 18, '#cfe3b8', 'left', '600');
  } else {
    label('Round complete — home to the depot gate.', 38, 68, 19, '#fff7e0', 'left', '600');
  }
  // Clock, score, purse.
  panel(W - 300, 16, 282, 104);
  label(clockText(), W - 278, 40, 21, '#fff7e0', 'left');
  label(`Score ${S.score}   🪙 ${S.coins}   🌿 ${S.herbs}`, W - 278, 70, 18, '#cfe3b8', 'left', '600');
  label(`Wells stamped ${S.wellsStamped.size}/9 · before 3rd dusk`, W - 278, 96, 16, '#cfe3b8', 'left', '600');
  // Compass strip with the objective bearing.
  const cx = W / 2, cy = 38;
  panel(cx - 190, 14, 380, 48, 0.66);
  const bearing = Math.atan2(m.y - player.y, m.x - player.x);
  for (const [name, ang] of [['E', 0], ['S', Math.PI / 2], ['W', Math.PI], ['N', -Math.PI / 2]]) {
    let rel = ang - player.angle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) < 1.25) label(name, cx + rel * 130, cy, 19, '#cfe3b8');
  }
  let relB = bearing - player.angle;
  while (relB > Math.PI) relB -= Math.PI * 2;
  while (relB < -Math.PI) relB += Math.PI * 2;
  const bx = cx + Math.max(-170, Math.min(170, relB * 130));
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath(); ctx.moveTo(bx, cy - 13); ctx.lineTo(bx - 9, cy + 9); ctx.lineTo(bx + 9, cy + 9);
  ctx.closePath(); ctx.fill();
  // Stamina and controls.
  panel(18, H - 86, 330, 68, 0.66);
  label(player.riding ? '🛵 riding the copper scooter' : '🚶 on foot', 36, H - 62, 17, '#fff7e0', 'left', '600');
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(36, H - 44, 220, 10);
  ctx.fillStyle = player.stamina > 0.25 ? '#8fbf6a' : '#e8873a';
  ctx.fillRect(36, H - 44, 220 * player.stamina, 10);
  label('WASD move · Shift sprint · E deliver / ride · M map · P pause', W / 2, H - 26, 16, '#fff7e0');
  drawMinimap(W - 262, H - 212, 240, 180, false);
  // Context prompt.
  let prompt = '';
  if (S.carrying && distTo(m) < 120) prompt = `E — deliver to ${m.keeper} at ${m.name}`;
  else if (player.riding) prompt = 'E — get off the scooter';
  else if (Math.hypot(player.x - scooter.x, player.y - scooter.y) < 70) prompt = 'E — ride the copper scooter';
  if (prompt) {
    panel(W / 2 - 250, H - 150, 500, 52, 0.88);
    label(prompt, W / 2, H - 124, 21, '#ffd76e');
  }
  if (S.dialogue && S.time < S.dialogueUntil) {
    panel(W / 2 - 470, H - 236, 940, 64, 0.88);
    label(S.dialogue, W / 2, H - 204, 19, '#fff7e0', 'center', '600');
  }
  if (S.banner && S.time < S.bannerUntil) {
    label(S.banner, W / 2, 118, 34, '#ffd76e');
  }
  if (S.mapOpen) {
    ctx.fillStyle = 'rgba(14,22,16,0.72)'; ctx.fillRect(0, 0, W, H);
    const mw = Math.min(W - 120, (H - 170) * (WORLD.w / WORLD.h));
    const mh = mw * (WORLD.h / WORLD.w);
    label('THE VALE OF TEMBAGA — the copper road, six landmarks, nine wells', W / 2, 52, 27, '#ffd76e');
    drawMinimap((W - mw) / 2, 84, mw, mh, true);
    label('Gold ring: your parcel’s destination · dashed gold: your route · blue dots: wells · M or Esc to close',
      W / 2, 84 + mh + 34, 18, '#fff7e0', 'center', '600');
  }
}

function drawScreen() {
  if (S.screen === 'play') return;
  ctx.fillStyle = S.screen === 'title' ? 'rgba(18,30,20,0.42)' : 'rgba(14,22,16,0.68)';
  ctx.fillRect(0, 0, W, H);
  if (S.screen === 'title') {
    label('TEMBAGA ROADS', W / 2, H * 0.20, 76, '#ffd76e');
    label('Courier of the Nine Wells', W / 2, H * 0.20 + 58, 34, '#fff7e0', 'center', '600');
    panel(W / 2 - 470, H * 0.40, 940, 252, 0.86);
    const lines = [
      'Six parcels. Six landmarks. One copper road across a whole vale —',
      'windmill, listening arch, telescope hill, the ninth well, the market, home.',
      'Walk it, or ride the copper scooter. Cut through pinewood and wheat,',
      'wade the river or take a bridge, stamp your card at all nine wells,',
      'and finish the round before the third dusk.',
      '',
      'WASD / arrows move · Shift sprint · E deliver & ride · click sets a waypoint',
      'M map of the vale · P pause · R restart · sound on first keypress',
    ];
    lines.forEach((line, i) => label(line, W / 2, H * 0.40 + 40 + i * 27, 20, i >= 6 ? '#cfe3b8' : '#fff7e0', 'center', '600'));
    label('Press Enter or click to take the first parcel', W / 2, H * 0.40 + 292, 26, '#ffd76e');
  } else if (S.screen === 'pause') {
    label('PAUSED', W / 2, H / 2 - 40, 54, '#ffd76e');
    label('P or Esc to keep riding · R to restart the round', W / 2, H / 2 + 22, 22, '#fff7e0', 'center', '600');
  } else if (S.screen === 'win') {
    label('🏆 THE ROUND IS DONE', W / 2, H * 0.30, 58, '#ffd76e');
    panel(W / 2 - 380, H * 0.40, 760, 210, 0.88);
    label(`Six parcels delivered in ${clockText().toLowerCase()}`, W / 2, H * 0.40 + 46, 24, '#fff7e0', 'center', '600');
    label(`Score ${S.score} · coins ${S.coins} · herbs ${S.herbs} · wells ${S.wellsStamped.size}/9`,
      W / 2, H * 0.40 + 92, 22, '#cfe3b8', 'center', '600');
    label('Old Sari hangs the copper bells on the depot gate.', W / 2, H * 0.40 + 138, 20, '#fff7e0', 'center', '600');
    label('Press R to run the round again', W / 2, H * 0.40 + 252, 24, '#ffd76e');
  } else if (S.screen === 'lose') {
    label('🌆 THE THIRD DUSK', W / 2, H * 0.30, 58, '#e8873a');
    panel(W / 2 - 380, H * 0.40, 760, 190, 0.88);
    label(`The lamps come on with ${6 - S.delivered} parcel${6 - S.delivered === 1 ? '' : 's'} still in your pack.`,
      W / 2, H * 0.40 + 50, 23, '#fff7e0', 'center', '600');
    label(`Delivered ${S.delivered}/6 · Score ${S.score} · wells ${S.wellsStamped.size}/9`,
      W / 2, H * 0.40 + 98, 22, '#cfe3b8', 'center', '600');
    label('Tip: the scooter is three times faster on the copper road.', W / 2, H * 0.40 + 142, 19, '#fff7e0', 'center', '600');
    label('Press R to try the round again', W / 2, H * 0.40 + 232, 24, '#ffd76e');
  }
}

function draw() {
  drawWorld();
  if (S.screen !== 'title') drawHUD();
  drawScreen();
}

// --- input -----------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'shift') keys.add('shift');
  if (S.screen === 'title' && (k === 'enter' || k === ' ')) { reset(); return; }
  if ((S.screen === 'win' || S.screen === 'lose') && k === 'r') { reset(); return; }
  if (k === 'r' && S.screen !== 'title') { reset(); return; }
  if (k === 'm' && S.screen === 'play') S.mapOpen = !S.mapOpen;
  if (k === 'escape') { if (S.mapOpen) S.mapOpen = false; else if (S.screen === 'play') S.screen = 'pause'; else if (S.screen === 'pause') S.screen = 'play'; }
  if (k === 'p') { if (S.screen === 'play') S.screen = 'pause'; else if (S.screen === 'pause') S.screen = 'play'; }
  if (k === 'e') interact();
  if (k === 'n') setMuted(!isMuted());
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
canvas.addEventListener('pointerdown', (e) => {
  mouse.down = true;
  if (S.screen === 'title') { reset(); return; }
  if (S.screen !== 'play' || S.mapOpen) return;
  const { scale, ox, oy } = view();
  S.waypoint = { x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale };
  say('Waypoint set. The gold dashes still point at your parcel.', 2.5);
});

// --- screenshot poses (?shot=title|road|map|deliver) ------------------------
// Each pose stages the real game state, then lets the normal renderer draw it.
function stageShot(name) {
  reset();
  if (name === 'title') {
    S.screen = 'title';
    player.x = 560; player.y = 1880; cam.x = 620; cam.y = 1830;
  } else if (name === 'road') {
    S.leg = 1; S.delivered = 1; S.score = 640; S.coins = 9; S.clock = 0.42;
    player.x = 1330; player.y = 845; player.angle = -0.35; player.riding = true;
    scooter.x = player.x; scooter.y = player.y; scooter.angle = player.angle;
    cam.x = 1420; cam.y = 800;
    say('Bram the Miller: “Flour for the market, and mind the river bend.” Next: the Listening Arch.', 99);
  } else if (name === 'map') {
    S.leg = 3; S.delivered = 3; S.score = 1730; S.coins = 21; S.herbs = 4; S.clock = 0.55;
    S.wellsStamped = new Set([0, 1, 2, 3, 4]);
    player.x = 2520; player.y = 900; player.angle = Math.PI / 2; player.riding = true;
    scooter.x = player.x; scooter.y = player.y;
    cam.x = player.x; cam.y = player.y;
    S.mapOpen = true;
  } else if (name === 'deliver') {
    S.leg = 5; S.delivered = 5; S.score = 2780; S.coins = 27; S.herbs = 6; S.clock = 0.72;
    S.wellsStamped = new Set([0, 1, 2, 3, 4, 5, 8]);
    player.x = 1690; player.y = 1860; player.angle = -0.7; player.riding = false;
    scooter.x = 1620; scooter.y = 1905; scooter.angle = -0.5;
    cam.x = 1760; cam.y = 1780;
    banner('Delivered to Pasar Tembaga Market — 5 of 6', 99);
    say('Haji Rudi: “Copper bells for the depot gate. Ring one on the way home, for luck.”', 99);
  }
  S.time = 120;                       // windmill blades and coin bob in a lively pose
  if (name === 'road' || name === 'deliver') { S.dialogueUntil = 999; S.bannerUntil = 999; }
  draw();
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  stageShot(shot);
} else {
  // Title backdrop: the depot at morning, courier ready.
  reset();
  S.screen = 'title';
  player.x = 560; player.y = 1880; cam.x = 620; cam.y = 1830;
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S.screen === 'title') S.time += dt;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
