// World rendering for Signal Spikes Aurora: one job, paint Vela-3 at dusk.
// Violet ground, drifting aurora bands, glowing crater rims, storm heading
// arrows, beacon shafts, spinning wheels, scan shockwave. Canvas only.
import { CONFIG } from './config.js';
import { triangulate } from './survey.js';

export function createParticles() {
  return { list: [] };
}

export function updateParticles(particles, dt) {
  for (const p of particles.list) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  particles.list = particles.list.filter((p) => p.life > 0);
}

export function cameraFor(rover) {
  const x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, rover.x - CONFIG.viewW / 2));
  const y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, rover.y - CONFIG.viewH / 2));
  return { x, y };
}

function drawAurora(ctx, time, night) {
  // Three slow sine bands in green/violet, stronger at night.
  const strength = 0.10 + 0.10 * night;
  const bands = [
    { color: '110,255,190', amp: 26, speed: 0.11, y: 90, phase: 0 },
    { color: '190,140,255', amp: 34, speed: 0.07, y: 170, phase: 2.1 },
    { color: '110,220,255', amp: 22, speed: 0.14, y: 40, phase: 4.4 },
  ];
  ctx.save();
  for (const b of bands) {
    ctx.beginPath();
    for (let x = 0; x <= CONFIG.viewW; x += 32) {
      const y = b.y + Math.sin(x * 0.004 + time * b.speed + b.phase) * b.amp
        + Math.sin(x * 0.011 - time * b.speed * 1.7 + b.phase) * b.amp * 0.4;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = CONFIG.viewW; x >= 0; x -= 32) {
      const y = b.y + 46 + Math.sin(x * 0.004 + time * b.speed + b.phase) * b.amp;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(${b.color},${strength})`;
    ctx.fill();
  }
  ctx.restore();
}

function drawGround(ctx, cam, world, night, time) {
  const g = ctx.createLinearGradient(0, 0, 0, CONFIG.viewH);
  if (night > 0.5) {
    g.addColorStop(0, '#2b2340');
    g.addColorStop(1, '#191426');
  } else {
    g.addColorStop(0, '#5a526e');
    g.addColorStop(1, '#3a3248');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);

  for (let i = 0; i < 5; i++) {
    const px = ((i * 977) % CONFIG.worldW) - cam.x;
    const py = ((i * 613) % CONFIG.worldH) - cam.y;
    const rg = ctx.createRadialGradient(px, py, 20, px, py, 320);
    const tint = i % 2 ? 'rgba(150,130,200,0.10)' : 'rgba(30,20,50,0.12)';
    rg.addColorStop(0, tint);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(px - 320, py - 320, 640, 640);
  }

  ctx.lineCap = 'round';
  for (const d of world.ridges) {
    const sx = d.x - cam.x;
    const sy = d.y - cam.y;
    if (sx < -450 || sx > CONFIG.viewW + 450 || sy < -60 || sy > CONFIG.viewH + 60) continue;
    ctx.strokeStyle = night > 0.5 ? 'rgba(12,8,26,0.28)' : 'rgba(35,25,55,0.22)';
    ctx.lineWidth = d.w;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + Math.cos(d.ang) * d.len * 0.5, sy + Math.sin(d.ang) * d.len * 0.5 - 26, sx + Math.cos(d.ang) * d.len, sy + Math.sin(d.ang) * d.len);
    ctx.stroke();
    ctx.strokeStyle = night > 0.5 ? 'rgba(200,170,255,0.10)' : 'rgba(235,225,255,0.20)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 4);
    ctx.quadraticCurveTo(sx + Math.cos(d.ang) * d.len * 0.5, sy + Math.sin(d.ang) * d.len * 0.5 - 30, sx + Math.cos(d.ang) * d.len, sy + Math.sin(d.ang) * d.len - 4);
    ctx.stroke();
  }

  ctx.strokeStyle = night > 0.5 ? 'rgba(170,240,220,0.10)' : 'rgba(235,245,255,0.14)';
  ctx.lineWidth = 1;
  for (const h of world.hexes) {
    const sx = h.x - cam.x;
    const sy = h.y - cam.y;
    if (sx < -30 || sx > CONFIG.viewW + 30 || sy < -30 || sy > CONFIG.viewH + 30) continue;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const px = sx + Math.cos(a) * 16;
      const py = sy + Math.sin(a) * 16;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  for (const p of world.pebbles) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -4 || sx > CONFIG.viewW + 4 || sy < -4 || sy > CONFIG.viewH + 4) continue;
    ctx.fillStyle = p.tone > 0.5 ? 'rgba(235,225,255,0.35)' : 'rgba(15,10,28,0.4)';
    ctx.beginPath();
    ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const c of world.craters) {
    const sx = c.x - cam.x;
    const sy = c.y - cam.y;
    if (sx < -c.r || sx > CONFIG.viewW + c.r || sy < -c.r || sy > CONFIG.viewH + c.r) continue;
    ctx.fillStyle = night > 0.5 ? 'rgba(10,6,22,0.5)' : 'rgba(28,20,44,0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, c.r, c.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glow rim: violet on the upper arc, like aurora light catching the edge.
    ctx.strokeStyle = night > 0.5 ? 'rgba(190,150,255,0.5)' : 'rgba(225,210,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy - 3, c.r, c.r * 0.62, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }

  for (const rock of world.rocks) {
    const sx = rock.x - cam.x;
    const sy = rock.y - cam.y;
    if (sx < -60 || sx > CONFIG.viewW + 60 || sy < -60 || sy > CONFIG.viewH + 60) continue;
    ctx.fillStyle = 'rgba(10,8,20,0.3)';
    ctx.beginPath();
    ctx.ellipse(sx + 4, sy + 6, rock.r, rock.r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rock.shade > 0.5 ? '#372e4a' : '#453a5c';
    ctx.beginPath();
    ctx.arc(sx, sy, rock.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = night > 0.5 ? 'rgba(200,170,255,0.15)' : 'rgba(235,225,255,0.3)';
    ctx.beginPath();
    ctx.arc(sx - rock.r * 0.3, sy - rock.r * 0.35, rock.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSamples(ctx, cam, world, time) {
  for (const s of world.samples) {
    if (s.taken) continue;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -20 || sx > CONFIG.viewW + 20 || sy < -20 || sy > CONFIG.viewH + 20) continue;
    const tw = 0.6 + 0.4 * Math.sin(time * 3 + s.phase);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.PI / 4);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#c8ffe9';
    const r = 7;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

const SITE_COLORS = {
  lander: '#7fd4ff', pylon: '#ffd76a', beacon: '#4dd8ff', vault: '#c9a6ff',
  uplink: '#8affc1', fossil: '#ffb3d9', shelter: '#9fd8ff',
};

function drawSites(ctx, cam, world, time) {
  for (const s of world.sites) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -100 || sx > CONFIG.viewW + 100 || sy < -120 || sy > CONFIG.viewH + 100) continue;
    const color = SITE_COLORS[s.kind] || '#ffffff';
    const pulse = 1 + 0.12 * Math.sin(time * 2.4 + s.x * 0.01);

    if (!s.scanned) {
      const shaft = ctx.createLinearGradient(0, sy - 120, 0, sy);
      shaft.addColorStop(0, color + '00');
      shaft.addColorStop(1, color + '44');
      ctx.fillStyle = shaft;
      ctx.fillRect(sx - 5, sy - 120, 10, 120);
    }

    ctx.strokeStyle = s.scanned ? 'rgba(255,255,255,0.25)' : color + 'aa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 78 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    if (s.kind === 'pylon' || s.kind === 'shelter') {
      ctx.strokeStyle = 'rgba(255,215,106,0.3)';
      ctx.beginPath();
      ctx.arc(sx, sy, s.kind === 'shelter' ? 130 : 120, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#1c1626';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 14);
    ctx.lineTo(sx, sy - 26);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(sx, sy - 30, s.scanned ? 6 : 9, 0, Math.PI * 2);
    ctx.fill();
    if (!s.scanned) {
      ctx.fillStyle = color + '33';
      ctx.beginPath();
      ctx.arc(sx, sy - 30, 16 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#232030';
    ctx.fillRect(sx - 14, sy + 8, 28, 12);
    ctx.fillStyle = color;
    ctx.fillRect(sx - 14, sy + 8, 28, 3);
    if (s.known || s.kind === 'lander') {
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(s.name).width + 14;
      ctx.fillStyle = 'rgba(10,8,20,0.55)';
      ctx.fillRect(sx - tw / 2, sy + 28, tw, 20);
      ctx.fillStyle = 'rgba(240,250,255,0.92)';
      ctx.fillText(s.name, sx, sy + 42);
    }
  }
}

function drawSpikesAndBearings(ctx, cam, world, time) {
  for (const spike of world.spikes) {
    const sx = spike.x - cam.x;
    const sy = spike.y - cam.y;
    if (sx < -40 || sx > CONFIG.viewW + 40 || sy < -40 || sy > CONFIG.viewH + 40) continue;
    ctx.fillStyle = 'rgba(10,8,20,0.35)';
    ctx.beginPath();
    ctx.ellipse(sx + 2, sy + 10, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4dd8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 10);
    ctx.lineTo(sx, sy - 16);
    ctx.stroke();
    ctx.fillStyle = '#4dd8ff';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 22);
    ctx.lineTo(sx - 6, sy - 10);
    ctx.lineTo(sx + 6, sy - 10);
    ctx.closePath();
    ctx.fill();
  }
  const lines = triangulate(world);
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -time * 24;
  for (const line of lines) {
    const x1 = line.from.x - cam.x;
    const y1 = line.from.y - cam.y;
    const x2 = line.to.x - cam.x;
    const y2 = line.to.y - cam.y;
    ctx.strokeStyle = 'rgba(77,216,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(190,240,255,0.9)';
    ctx.fillText(`${line.dist}m`, (x1 + x2) / 2, (y1 + y2) / 2 - 8);
    ctx.setLineDash([10, 8]);
  }
  ctx.restore();
}

function drawRover(ctx, cam, rover, time, particles) {
  const sx = rover.x - cam.x;
  const sy = rover.y - cam.y;
  const bobY = rover.moving ? Math.sin(rover.bob * 9) * 1.6 : 0;
  if (rover.moving && Math.random() < 0.7) {
    if (particles.list.length < 320) {
      particles.list.push({
        x: rover.x - Math.cos(rover.angle) * 18, y: rover.y - Math.sin(rover.angle) * 18,
        vx: -rover.vx * 0.15 + (Math.random() - 0.5) * 34, vy: -rover.vy * 0.15 + (Math.random() - 0.5) * 34 - 14,
        life: 0.5 + Math.random() * 0.4, maxLife: 0.9, size: 3 + Math.random() * 5, color: 'rgba(200,220,255,0.5)',
      });
    }
  }
  for (const p of particles.list) {
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.8;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(10,8,20,0.35)';
  ctx.beginPath();
  ctx.ellipse(sx + 3, sy + 12, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(sx, sy + bobY);
  ctx.rotate(rover.angle);
  ctx.fillStyle = '#e8e2f4';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-14, -12);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-14, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4dd8ff';
  ctx.fillRect(-2, -5, 12, 10);
  ctx.fillStyle = '#20202e';
  ctx.beginPath();
  ctx.arc(8, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14101f';
  for (const [wx, wy] of [[12, -13], [12, 13], [-10, -13], [-10, 13]]) {
    ctx.beginPath();
    ctx.arc(wx, wy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a89fc8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wx - Math.cos(rover.wheel) * 4, wy - Math.sin(rover.wheel) * 4);
    ctx.lineTo(wx + Math.cos(rover.wheel) * 4, wy + Math.sin(rover.wheel) * 4);
    ctx.stroke();
  }
  ctx.strokeStyle = '#2a2438';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(-4, -16);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(-4, -18, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (rover.waypoint) {
    const wx = rover.waypoint.x - cam.x;
    const wy = rover.waypoint.y - cam.y;
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wy, 10 + 2 * Math.sin(time * 5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx, wy - 14); ctx.lineTo(wx, wy - 6);
    ctx.moveTo(wx, wy + 6); ctx.lineTo(wx, wy + 14);
    ctx.moveTo(wx - 14, wy); ctx.lineTo(wx - 6, wy);
    ctx.moveTo(wx + 6, wy); ctx.lineTo(wx + 14, wy);
    ctx.stroke();
  }
}

function drawStorms(ctx, cam, world, time) {
  for (const s of world.storms) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -s.r - 160 || sx > CONFIG.viewW + s.r + 160 || sy < -s.r - 160 || sy > CONFIG.viewH + s.r + 160) continue;
    for (let i = 0; i < 3; i++) {
      const rr = s.r * (0.55 + i * 0.22);
      const a = 0.10 + i * 0.05 + 0.03 * Math.sin(time * 1.7 + s.seed + i);
      ctx.fillStyle = `rgba(170,190,230,${a})`;
      ctx.beginPath();
      ctx.arc(sx, sy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(230,245,255,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a0 = time * 0.7 + s.seed + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r * (0.4 + i * 0.15), a0, a0 + 1.1);
      ctx.stroke();
    }
    const beat = Math.sin(s.bolt * 1.9 + s.seed * 7) + Math.sin(s.bolt * 3.7);
    if (beat > 1.55) {
      ctx.strokeStyle = 'rgba(240,250,255,0.85)';
      ctx.lineWidth = 2.5;
      let lx = sx - 30;
      let ly = sy - s.r * 0.6;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      for (let k = 0; k < 5; k++) {
        lx += 14 + ((k * 37) % 12);
        ly += 26;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
    // Heading arrow: the forecast. Dashed, pointing where the front is going.
    const speed = Math.hypot(s.vx, s.vy);
    if (speed > 1) {
      const ux = s.vx / speed;
      const uy = s.vy / speed;
      const x1 = sx + ux * (s.r + 16);
      const y1 = sy + uy * (s.r + 16);
      const x2 = sx + ux * (s.r + 150);
      const y2 = sy + uy * (s.r + 150);
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = 'rgba(255,180,140,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,180,140,0.9)';
      ctx.beginPath();
      ctx.moveTo(x2 + ux * 14, y2 + uy * 14);
      ctx.lineTo(x2 - uy * 7, y2 + ux * 7);
      ctx.lineTo(x2 + uy * 7, y2 - ux * 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(235,250,255,0.85)';
    ctx.fillText('DUST STORM', sx, sy - s.r - 10);
  }
}

function drawNight(ctx, night, rover, cam) {
  if (night <= 0.05) return;
  ctx.fillStyle = `rgba(8,6,22,${0.42 * night})`;
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  const sx = rover.x - cam.x;
  const sy = rover.y - cam.y;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, 150);
  g.addColorStop(0, `rgba(220,245,255,${0.35 * night})`);
  g.addColorStop(1, 'rgba(220,245,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSurveyRing(ctx, cam, survey, time) {
  if (!survey.active || !survey.site) return;
  const sx = survey.site.x - cam.x;
  const sy = survey.site.y - cam.y;
  const frac = survey.progress;
  ctx.strokeStyle = '#4dd8ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sx, sy, 46, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(77,216,255,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, 46 + 6 * Math.sin(time * 6), 0, Math.PI * 2);
  ctx.stroke();
  const r = 20 + 60 * frac;
  ctx.strokeStyle = `rgba(77,216,255,${0.5 * (1 - frac)})`;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  if (survey.shock > 0) {
    const f = 1 - survey.shock / 0.9;
    ctx.strokeStyle = `rgba(138,255,193,${0.7 * (1 - f)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, 30 + f * 190, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawGame(ctx, world, rover, survey, particles, time, night, dt) {
  const cam = cameraFor(rover);
  updateParticles(particles, dt);
  drawGround(ctx, cam, world, night, time);
  drawAurora(ctx, time, night);
  drawSamples(ctx, cam, world, time);
  drawSpikesAndBearings(ctx, cam, world, time);
  drawSites(ctx, cam, world, time);
  drawRover(ctx, cam, rover, time, particles);
  drawStorms(ctx, cam, world, time);
  drawSurveyRing(ctx, cam, survey, time);
  drawNight(ctx, night, rover, cam);
  return cam;
}
