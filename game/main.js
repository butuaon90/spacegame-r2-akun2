// Signal Spikes Aurora: the frame loop. Play, pause-free, one continuous survey.
import { CONFIG, INTRO_LOG } from './src/config.js';
import { createInput } from './src/input.js';
import { generateWorld, updateStorms, inCrater, inStorm, inShelter, collectSamples } from './src/world.js';
import { createRover, updateRover } from './src/rover.js';
import { createSurvey, updateSurvey, plantSpike } from './src/survey.js';
import { createAudio } from './src/audio.js';
import { drawGame, createParticles } from './src/render.js';
import { drawHUD, drawTitle, drawEnd } from './src/hud.js';
import { shotParams, applyShot, seedFor } from './src/shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const params = shotParams();
const world = generateWorld(seedFor(params));
const rover = createRover(world.start);
const survey = createSurvey();
const particles = createParticles();

const state = {
  mode: 'title',
  time: 0,
  battery: CONFIG.batteryMax,
  maxBattery: CONFIG.batteryMax,
  shards: 0,
  spikesLeft: CONFIG.spikeCount,
  samples: 0,
  foundCount: 1,
  night: 0,
  log: [...INTRO_LOG],
  banner: '',
  bannerT: 0,
  inStorm: false,
  ended: false,
  counted: new Set(),
  staged: false,
};

applyShot(params.shot, state, world, rover, survey);
state.staged = params.shot !== '';
if (params.shot === 'scan') survey.staged = true;

// Debug handle for local play-testing only: read-only state for the CDP harness.
window.__dust = { state, world, rover, survey };

// Sites already scanned by a staged shot must not be counted again.
for (const s of world.sites) if (s.scanned) state.counted.add(s.id);

canvas.addEventListener('mousedown', () => {
  audio.ensure();
  if (state.mode === 'title') state.mode = 'play';
  else if (state.mode === 'win' || state.mode === 'lose') restart();
});

function restart() {
  const fresh = generateWorld(seedFor(params));
  world.rocks = fresh.rocks;
  world.craters = fresh.craters;
  world.hexes = fresh.hexes;
  world.ridges = fresh.ridges;
  world.pebbles = fresh.pebbles;
  world.samples = fresh.samples;
  world.sites = fresh.sites;
  world.storms = fresh.storms;
  world.spikes = fresh.spikes;
  const r = createRover(world.start);
  rover.x = r.x;
  rover.y = r.y;
  rover.vx = 0;
  rover.vy = 0;
  rover.angle = r.angle;
  rover.waypoint = null;
  state.mode = 'play';
  state.time = 0;
  state.battery = CONFIG.batteryMax;
  state.shards = 0;
  state.spikesLeft = CONFIG.spikeCount;
  state.samples = 0;
  state.foundCount = 1;
  state.night = 0;
  state.log = [...INTRO_LOG];
  state.banner = '';
  state.bannerT = 0;
  state.ended = false;
  state.counted = new Set();
  survey.active = false;
  survey.site = null;
  survey.progress = 0;
  survey.staged = false;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state.mode === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('Space')) {
      audio.ensure();
      state.mode = 'play';
    }
  } else if (state.mode === 'play') {
    state.time += dt;
    updateStorms(world, dt);
    const dayPhase = (state.time % CONFIG.dayLength) / CONFIG.dayLength;
    const targetNight = dayPhase > CONFIG.dayFraction ? 1 : 0;
    state.night += (targetNight - state.night) * Math.min(1, dt * 1.5);
    const slowed = inCrater(rover.x, rover.y, world);
    updateRover(rover, input, world, dt, slowed);
    state.inStorm = inStorm(rover.x, rover.y, world);
    const sheltered = inShelter(rover.x, rover.y, world);
    const nearPylon = world.sites.some((s) => s.kind === 'pylon' && Math.hypot(s.x - rover.x, s.y - rover.y) < 120);

    if (state.inStorm) audio.warn();

    const picked = collectSamples(rover, world);
    if (picked > 0) {
      state.samples += picked;
      state.battery = Math.min(state.maxBattery, state.battery + picked * CONFIG.sampleValue);
      state.log.push(`Sample secured +${picked * CONFIG.sampleValue} charge.`);
      audio.blip(880, 0.12, 'sine', 0.05);
    }

    if (sheltered) {
      state.battery = Math.min(state.maxBattery, state.battery + 2.0 * dt);
    } else if (nearPylon) {
      state.battery = Math.min(state.maxBattery, state.battery + CONFIG.pylonRate * dt);
    } else {
      let drain = CONFIG.drainIdle;
      if (rover.moving) drain = CONFIG.drainDrive;
      if (state.inStorm) drain += CONFIG.drainStorm;
      if (state.night > 0.5) drain += 0.3;
      drain = Math.max(0, drain - (state.night < 0.5 ? CONFIG.solarDay : 0));
      state.battery -= drain * dt;
    }

    if (state.battery <= 25 && !state.counted.has('low')) {
      state.counted.add('low');
      state.log.push('Charge low — reach a pylon, the shelter, or daylight.');
      audio.warn();
    }

    const ev = plantSpike(rover, world, state, input, audio);
    if (ev === 'TRIANGULATED') {
      state.banner = 'TRIANGULATED';
      state.bannerT = 2.6;
    } else if (ev === 'SPIKE') {
      state.banner = 'SPIKE PLANTED';
      state.bannerT = 1.6;
    }
    const scanEv = updateSurvey(survey, rover, world, state, input, dt, audio);
    if (scanEv === 'VAULT_OPEN') {
      state.mode = 'win';
      state.ended = true;
      audio.fanfare();
    }

    for (const s of world.sites) {
      if (s.scanned && !state.counted.has(s.id)) {
        state.counted.add(s.id);
        state.foundCount += 1;
      }
    }
    if (state.bannerT > 0) state.bannerT -= dt;

    if (input.mouse.clicked && state.mode === 'play') {
      const camX = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, rover.x - CONFIG.viewW / 2));
      const camY = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, rover.y - CONFIG.viewH / 2));
      const wx = input.mouse.clickX + camX;
      const wy = input.mouse.clickY + camY;
      const clickedSite = world.sites.find((s) => Math.hypot(s.x - wx, s.y - wy) < 80);
      if (!clickedSite) {
        rover.waypoint = { x: wx, y: wy };
        audio.blip(660, 0.06, 'sine', 0.03);
      }
    }

    if (state.battery <= 0) {
      state.battery = 0;
      state.mode = 'lose';
      state.ended = true;
      audio.blip(120, 0.6, 'sawtooth', 0.05);
    }
  } else if (state.mode === 'win' || state.mode === 'lose') {
    if (input.wasPressed('KeyR')) restart();
  }

  ctx.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  const cam = drawGame(ctx, world, rover, survey, particles, state.time, state.night, dt);
  if (state.mode === 'play') {
    drawHUD(ctx, state, world, rover, survey, cam, state.time);
  } else if (state.mode === 'title') {
    drawTitle(ctx, state.time);
  } else {
    drawHUD(ctx, state, world, rover, survey, cam, state.time);
    drawEnd(ctx, state, state.mode === 'win');
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
