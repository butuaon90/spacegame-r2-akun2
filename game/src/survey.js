// Survey logic for Signal Spikes Aurora: one job, spikes, scans, discoveries.
// Relay-chain bonus: scanning the Relay Mast also fabricates one spare spike.
import { CONFIG } from './config.js';

export function createSurvey() {
  return { active: false, site: null, progress: 0, pulse: 0, staged: false, shock: 0 };
}

export function siteInRange(rover, site) {
  return Math.hypot(site.x - rover.x, site.y - rover.y) < 78;
}

export function triangulate(world) {
  const lines = [];
  if (world.spikes.length === 0) return lines;
  const hidden = world.sites.filter((s) => s.kind === 'beacon' && !s.known && !s.scanned);
  if (hidden.length === 0) return lines;
  for (const spike of world.spikes) {
    let best = null;
    let bestD = Infinity;
    for (const s of hidden) {
      const d = Math.hypot(s.x - spike.x, s.y - spike.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best) lines.push({ from: spike, to: best, dist: Math.round(bestD) });
  }
  return lines;
}

export function plantSpike(rover, world, state, input, audio) {
  if (!input.wasPressed('KeyQ')) return null;
  if (state.spikesLeft <= 0) {
    state.log.push('Spike rack empty — all spikes are in the ground.');
    return null;
  }
  if (state.battery <= CONFIG.spikeCost + 4) {
    state.log.push('Not enough charge to plant a spike.');
    return null;
  }
  if (world.sites.some((s) => Math.hypot(s.x - rover.x, s.y - rover.y) < 110)) {
    state.log.push('Too close to a site to plant — spikes want open ground.');
    return null;
  }
  state.battery -= CONFIG.spikeCost;
  state.spikesLeft -= 1;
  world.spikes.push({ x: rover.x, y: rover.y });
  audio.blip(760, 0.15, 'triangle', 0.06);
  const hidden = world.sites.filter((s) => s.kind === 'beacon' && !s.known && !s.scanned).length;
  if (state.spikesLeft === 0) {
    for (const s of world.sites) if (s.kind === 'beacon') s.known = true;
    state.log.push('TRIANGULATION COMPLETE — all three beacons charted. Follow the bearings.');
    audio.chime();
    return 'TRIANGULATED';
  }
  state.log.push(`Spike ${CONFIG.spikeCount - state.spikesLeft}/${CONFIG.spikeCount} planted. Bearing lines converge on ${hidden} hidden beacon${hidden === 1 ? '' : 's'}.`);
  return 'SPIKE';
}

export function updateSurvey(survey, rover, world, state, input, dt, audio) {
  const near = world.sites.find((s) => siteInRange(rover, s));
  survey.pulse += dt;
  if (survey.shock > 0) survey.shock -= dt;

  if (survey.active) {
    const target = survey.site;
    if (survey.staged) return null;
    if (!target || !siteInRange(rover, target) || state.battery <= 0) {
      survey.active = false;
      survey.site = null;
      survey.progress = 0;
      return null;
    }
    if (input.keys.has('KeyE')) {
      survey.progress += dt / CONFIG.scanTime;
      if (survey.progress >= 1) {
        survey.active = false;
        survey.site = null;
        survey.progress = 0;
        survey.shock = 0.9;
        return completeSite(target, world, state, audio);
      }
      return null;
    }
    survey.active = false;
    survey.site = null;
    survey.progress = 0;
    return null;
  }

  if (near && input.keys.has('KeyE') && state.battery > CONFIG.scanCost) {
    if (near.kind === 'vault' && state.shards < 3) {
      if (input.wasPressed('KeyE')) {
        state.log.push('The Vault stays sealed: it wants three shards.');
        audio.blip(160, 0.25, 'square', 0.05);
      }
      return null;
    }
    survey.active = true;
    survey.site = near;
    survey.progress = 0;
    state.battery = Math.max(0, state.battery - CONFIG.scanCost);
    audio.blip(520, 0.12, 'sine', 0.05);
  }
  return null;
}

function completeSite(site, world, state, audio) {
  if (site.scanned) return null;
  site.scanned = true;
  let event = null;
  if (site.kind === 'beacon') {
    state.shards += 1;
    event = `SHARD ${state.shards}/3 — ${site.name}: ${site.blurb}`;
    state.log.push(event);
    audio.chime();
    const vault = world.sites.find((s) => s.kind === 'vault');
    if (vault) vault.known = true;
  } else if (site.kind === 'uplink') {
    for (const s of world.sites) s.known = true;
    // Relay-chain: the mast fabricates one spare spike, up to the full rack.
    if (state.spikesLeft < CONFIG.spikeCount) {
      state.spikesLeft += 1;
      event = 'RELAY MAST — every site charted, Vault code in hand, +1 spare spike fabricated.';
    } else {
      event = 'RELAY MAST — every site charted, Vault door code in hand.';
    }
    state.log.push(event);
    state.log.push(site.blurb);
    audio.chime();
  } else if (site.kind === 'vault') {
    event = 'VAULT_OPEN';
  } else if (site.kind === 'pylon') {
    event = `${site.name} — charge ring mapped. Park inside it to recharge fast.`;
    state.log.push(event);
    audio.blip(660, 0.2, 'sine', 0.06);
  } else if (site.kind === 'shelter') {
    event = 'STORM SHELTER — inside the dome, storms cannot touch the charge.';
    state.log.push(event);
    audio.blip(520, 0.2, 'sine', 0.06);
  } else if (site.kind === 'lander') {
    event = 'LANDER — systems nominal. The mast blinks green.';
    state.log.push(event);
    audio.blip(440, 0.15, 'sine', 0.05);
  } else {
    event = `${site.name} — ${site.blurb}`;
    state.log.push(event);
    audio.chime();
  }
  return event;
}
