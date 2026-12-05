// World generation for Signal Spikes Aurora: one job, terrain, samples, weather.
// Same survey map as Meridian, new seed: ridges, pebbles, glints, three storms.
import { CONFIG, SITES } from './config.js';
import { makeRng, range } from './random.js';

function clearOfSites(x, y, minDist) {
  return SITES.every((s) => Math.hypot(s.x - x, s.y - y) > minDist);
}

export function generateWorld(seedText) {
  const rng = makeRng(seedText || `aurora-${CONFIG.seed}`);

  const rocks = [];
  let guard = 0;
  while (rocks.length < CONFIG.rockCount && guard < 4000) {
    guard++;
    const band = Math.floor(rng() * 4);
    const t = rng();
    const x = 120 + t * (CONFIG.worldW - 240) + (band - 1.5) * 260;
    const y = 120 + rng() * (CONFIG.worldH - 240);
    const r = range(rng, 13, 38);
    if (x < 80 || x > CONFIG.worldW - 80) continue;
    if (!clearOfSites(x, y, 180)) continue;
    if (rocks.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 24)) continue;
    rocks.push({ x, y, r, shade: rng() });
  }

  const craters = [];
  guard = 0;
  while (craters.length < CONFIG.craterCount && guard < 2000) {
    guard++;
    const x = range(rng, 150, CONFIG.worldW - 150);
    const y = range(rng, 150, CONFIG.worldH - 150);
    const r = range(rng, 50, 110);
    if (!clearOfSites(x, y, 210)) continue;
    if (craters.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 70)) continue;
    craters.push({ x, y, r });
  }

  const hexes = [];
  const step = 260;
  for (let gy = step / 2; gy < CONFIG.worldH; gy += step * 0.86) {
    const row = Math.round(gy / (step * 0.86));
    for (let gx = (row % 2 ? step / 2 : 0) + step / 2; gx < CONFIG.worldW; gx += step) {
      hexes.push({ x: gx, y: gy });
    }
  }

  const ridges = [];
  for (let i = 0; i < 80; i++) {
    ridges.push({
      x: range(rng, 0, CONFIG.worldW),
      y: range(rng, 0, CONFIG.worldH),
      len: range(rng, 90, 260),
      ang: range(rng, 0, Math.PI),
      w: range(rng, 4, 10),
    });
  }

  const pebbles = [];
  for (let i = 0; i < 500; i++) {
    pebbles.push({ x: range(rng, 0, CONFIG.worldW), y: range(rng, 0, CONFIG.worldH), r: range(rng, 1, 3), tone: rng() });
  }

  const samples = [];
  guard = 0;
  while (samples.length < CONFIG.sampleCount && guard < 3000) {
    guard++;
    const x = range(rng, 150, CONFIG.worldW - 150);
    const y = range(rng, 150, CONFIG.worldH - 150);
    if (!clearOfSites(x, y, 150)) continue;
    if (rocks.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + 30)) continue;
    if (samples.some((o) => Math.hypot(o.x - x, o.y - y) < 220)) continue;
    samples.push({ x, y, taken: false, phase: rng() * 6.28 });
  }

  const sites = SITES.map((s) => ({ ...s, scanned: false }));
  const start = { x: 380, y: 600 };

  const storms = [];
  for (let i = 0; i < CONFIG.stormCount; i++) {
    storms.push({
      x: range(rng, 700, CONFIG.worldW - 700),
      y: range(rng, 500, CONFIG.worldH - 500),
      r: CONFIG.stormRadius,
      vx: range(rng, -CONFIG.stormSpeed, CONFIG.stormSpeed),
      vy: range(rng, -CONFIG.stormSpeed * 0.5, CONFIG.stormSpeed * 0.5),
      seed: rng() * 10,
      bolt: rng() * 10,
    });
  }

  return { rocks, craters, hexes, ridges, pebbles, samples, sites, storms, start, spikes: [] };
}

export function collideRocks(x, y, r, world) {
  let hit = false;
  for (const rock of world.rocks) {
    const dx = x - rock.x;
    const dy = y - rock.y;
    const d = Math.hypot(dx, dy);
    const min = rock.r + r;
    if (d < min && d > 0.001) {
      const push = (min - d) / d;
      x += dx * push;
      y += dy * push;
      hit = true;
    }
  }
  return { x, y, hit };
}

export function inCrater(x, y, world) {
  return world.craters.some((c) => Math.hypot(c.x - x, c.y - y) < c.r);
}

export function inStorm(x, y, world) {
  return world.storms.some((s) => Math.hypot(s.x - x, s.y - y) < s.r);
}

export function inShelter(x, y, world) {
  const sh = world.sites.find((s) => s.kind === 'shelter');
  return sh ? Math.hypot(sh.x - x, sh.y - y) < 130 : false;
}

export function nearestSite(x, y, world, predicate) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.sites) {
    if (predicate && !predicate(s)) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best ? { site: best, dist: bestD } : null;
}

export function updateStorms(world, dt) {
  for (const s of world.storms) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < s.r * 0.5 || s.x > CONFIG.worldW - s.r * 0.5) s.vx *= -1;
    if (s.y < s.r * 0.5 || s.y > CONFIG.worldH - s.r * 0.5) s.vy *= -1;
    s.x = Math.max(s.r * 0.5, Math.min(CONFIG.worldW - s.r * 0.5, s.x));
    s.y = Math.max(s.r * 0.5, Math.min(CONFIG.worldH - s.r * 0.5, s.y));
    s.bolt += dt;
  }
}

export function collectSamples(rover, world) {
  let n = 0;
  for (const s of world.samples) {
    if (!s.taken && Math.hypot(s.x - rover.x, s.y - rover.y) < 30) {
      s.taken = true;
      n++;
    }
  }
  return n;
}

// True when a storm is near the rover and its heading closes the distance.
export function stormFrontInbound(rover, world) {
  for (const s of world.storms) {
    const dx = rover.x - s.x;
    const dy = rover.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d > 700) continue;
    const closing = (s.vx * dx + s.vy * dy) / Math.max(1, d);
    if (closing > 4) return s;
  }
  return null;
}
