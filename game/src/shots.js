// Deterministic screenshot staging for Signal Spikes Aurora: one job, shot states.
// ?shot=start|drive|scan|end&seed=N puts the game in a fixed, readable pose so the
// maker's screenshots are real renders of the game's own code, every run alike.
import { CONFIG } from './config.js';

export function shotParams() {
  const q = new URLSearchParams(window.location.search);
  return { shot: q.get('shot') || '', seed: q.get('seed') || '1' };
}

export function applyShot(shot, state, world, rover, survey) {
  if (!shot) return false;
  if (shot === 'start') {
    state.mode = 'title';
    return true;
  }
  if (shot === 'drive') {
    state.mode = 'play';
    state.time = 30;
    state.battery = 58;
    state.shards = 1;
    state.spikesLeft = 1;
    state.samples = 3;
    world.spikes.push({ x: 900, y: 900 }, { x: 1500, y: 1500 });
    const b1 = world.sites.find((s) => s.id === 'beacon1');
    if (b1) { b1.scanned = true; b1.known = true; }
    state.foundCount = 2;
    rover.x = 1700;
    rover.y = 1150;
    rover.angle = 0.5;
    rover.vx = 110;
    rover.vy = 30;
    state.log = [
      'SOL 1 — wheels down on Vela-3. Triangulation survey begins.',
      'Spike 2/3 planted. Bearing lines converge on 2 hidden beacons.',
      'SHARD 1/3 — BEACON ALPHA: it answers the spikes in a slow pulse.',
      'Sample secured +3 charge. One spike left, bearings say east.',
    ];
    state.banner = 'BEARINGS CONVERGE';
    state.bannerT = 3;
    return true;
  }
  if (shot === 'scan') {
    state.mode = 'play';
    state.time = 100;
    state.battery = 70;
    state.shards = 2;
    state.spikesLeft = 0;
    state.samples = 5;
    world.spikes.push({ x: 900, y: 900 }, { x: 1500, y: 1500 }, { x: 2100, y: 800 });
    for (const s of world.sites) s.known = true;
    const b1 = world.sites.find((s) => s.id === 'beacon1');
    const b2 = world.sites.find((s) => s.id === 'beacon2');
    if (b1) b1.scanned = true;
    if (b2) b2.scanned = true;
    state.foundCount = 5;
    const target = world.sites.find((s) => s.id === 'beacon3');
    rover.x = target.x - 40;
    rover.y = target.y + 30;
    rover.angle = Math.atan2(target.y - rover.y, target.x - rover.x);
    rover.vx = 0;
    rover.vy = 0;
    survey.active = true;
    survey.site = target;
    survey.progress = 0.62;
    survey.staged = true;
    state.log = [
      'SHARD 2/3 — BEACON BETA: out past the glass flats.',
      'RELAY MAST — every site charted, Vault door code in hand.',
      'One shard left, dead centre, where the map folds.',
      'Holding scan on BEACON GAMMA…',
    ];
    return true;
  }
  if (shot === 'end') {
    state.mode = 'win';
    state.time = 512;
    state.battery = 38;
    state.shards = 3;
    state.spikesLeft = 0;
    state.samples = 9;
    state.foundCount = 9;
    world.spikes.push({ x: 900, y: 900 }, { x: 1500, y: 1500 }, { x: 2100, y: 800 });
    for (const s of world.sites) { s.known = true; s.scanned = true; }
    const vault = world.sites.find((s) => s.kind === 'vault');
    rover.x = vault.x - 30;
    rover.y = vault.y + 40;
    state.log = [
      'SHARD 3/3 — BEACON GAMMA secured.',
      'VAULT — three shards accepted. Transmitting survey…',
      'TRANSMISSION SENT. Vela-3 is charted.',
    ];
    return true;
  }
  return false;
}

export function seedFor(params) {
  return `aurora-${CONFIG.seed}-${params.seed}`;
}
