// Rover physics for Signal Spikes Aurora: one job, thrust, drift, steering.
import { CONFIG } from './config.js';
import { collideRocks } from './world.js';

export function createRover(start) {
  return {
    x: start.x,
    y: start.y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    moving: false,
    throttling: false,
    waypoint: null,
    wheel: 0,
    bob: 0,
  };
}

export function updateRover(rover, input, world, dt, slowed) {
  const ax = input.axis();
  let tx = 0;
  let ty = 0;
  rover.throttling = false;

  if (ax.x !== 0 || ax.y !== 0) {
    tx = ax.x;
    ty = ax.y;
    rover.waypoint = null;
    rover.throttling = true;
  } else if (rover.waypoint) {
    const dx = rover.waypoint.x - rover.x;
    const dy = rover.waypoint.y - rover.y;
    const d = Math.hypot(dx, dy);
    if (d < 22) rover.waypoint = null;
    else {
      tx = dx / d;
      ty = dy / d;
      rover.throttling = true;
    }
  }

  if (rover.throttling) {
    const want = Math.atan2(ty, tx);
    let diff = want - rover.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxTurn = CONFIG.turnRate * dt;
    rover.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
    const power = slowed ? CONFIG.thrust * 0.55 : CONFIG.thrust;
    rover.vx += Math.cos(rover.angle) * power * dt;
    rover.vy += Math.sin(rover.angle) * power * dt;
  }

  const drag = Math.exp(-CONFIG.drag * dt);
  rover.vx *= drag;
  rover.vy *= drag;
  const speed = Math.hypot(rover.vx, rover.vy);
  const cap = slowed ? CONFIG.maxSpeed * 0.55 : CONFIG.maxSpeed;
  if (speed > cap) {
    rover.vx = (rover.vx / speed) * cap;
    rover.vy = (rover.vy / speed) * cap;
  }

  rover.x += rover.vx * dt;
  rover.y += rover.vy * dt;
  rover.x = Math.max(30, Math.min(CONFIG.worldW - 30, rover.x));
  rover.y = Math.max(30, Math.min(CONFIG.worldH - 30, rover.y));

  const hit = collideRocks(rover.x, rover.y, CONFIG.roverRadius, world);
  if (hit.hit) {
    rover.x = hit.x;
    rover.y = hit.y;
    rover.vx *= 0.35;
    rover.vy *= 0.35;
  }
  rover.moving = speed > 24;
  rover.wheel += (speed / 16) * dt;
  rover.bob += dt * (rover.moving ? speed / 60 : 0);
  return speed;
}
