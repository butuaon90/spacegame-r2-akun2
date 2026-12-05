// Interface for Signal Spikes Aurora: one job, HUD, log, minimap, compass, screens.
// Adds the storm-front inbound warning to the Meridian HUD.
import { CONFIG } from './config.js';
import { nearestSite, stormFrontInbound } from './world.js';

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(12,10,22,0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(170,220,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
}

function batteryColor(frac) {
  if (frac > 0.5) return '#8affc1';
  if (frac > 0.25) return '#ffd76a';
  return '#ff6a4d';
}

export function objectiveFor(state, world, rover) {
  if (state.spikesLeft > 0 && state.shards === 0) {
    return { text: `Plant spikes (Q): ${state.spikesLeft} left — open ground, away from sites`, target: null };
  }
  if (state.shards < 3) {
    const next = nearestSite(rover.x, rover.y, world, (s) => s.kind === 'beacon' && !s.scanned);
    if (next) return { text: `Recover shards: ${state.shards}/3 — nearest beacon ${Math.round(next.dist)}m`, target: next.site };
    return { text: `Recover shards: ${state.shards}/3`, target: null };
  }
  const vault = world.sites.find((s) => s.kind === 'vault');
  return { text: 'All shards found — reach THE VAULT and scan to transmit', target: vault };
}

function wrapLines(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawTopBar(ctx, state, time) {
  panel(ctx, 0, 0, CONFIG.viewW, 54, 'rgba(10,8,20,0.85)');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#4dd8ff';
  ctx.fillText('SIGNAL SPIKES', 16, 28);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(230,245,255,0.75)';
  ctx.fillText('VELA-3 TRIANGULATION SURVEY', 16, 45);

  const bx = 300;
  const bw = 220;
  const frac = Math.max(0, state.battery / state.maxBattery);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(bx, 14, bw, 18);
  ctx.fillStyle = batteryColor(frac);
  ctx.fillRect(bx, 14, bw * frac, 18);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(bx + 0.5, 14.5, bw, 18);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#f0faff';
  ctx.fillText(`CHARGE ${Math.ceil(state.battery)}%`, bx, 46);

  ctx.font = 'bold 15px system-ui, sans-serif';
  let sx = 570;
  ctx.fillStyle = '#f0faff';
  ctx.fillText('SHARDS', sx, 27);
  for (let i = 0; i < 3; i++) {
    const cx = sx + 72 + i * 26;
    ctx.beginPath();
    ctx.moveTo(cx, 14);
    ctx.lineTo(cx + 8, 24);
    ctx.lineTo(cx, 34);
    ctx.lineTo(cx - 8, 24);
    ctx.closePath();
    ctx.fillStyle = i < state.shards ? '#4dd8ff' : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.stroke();
  }

  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#f0faff';
  ctx.fillText('SPIKES', 780, 27);
  for (let i = 0; i < CONFIG.spikeCount; i++) {
    const cx = 852 + i * 24;
    ctx.strokeStyle = i < state.spikesLeft ? '#4dd8ff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, 34);
    ctx.lineTo(cx, 14);
    ctx.stroke();
    ctx.fillStyle = i < state.spikesLeft ? '#4dd8ff' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(cx, 10);
    ctx.lineTo(cx - 5, 18);
    ctx.lineTo(cx + 5, 18);
    ctx.closePath();
    ctx.fill();
  }

  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#f0faff';
  ctx.fillText('SAMPLES', 940, 27);
  ctx.fillStyle = '#c8ffe9';
  ctx.save();
  ctx.translate(1032, 24);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
  ctx.fillStyle = '#f0faff';
  ctx.fillText(`${state.samples}`, 1048, 29);

  const mins = Math.floor(state.time / 60);
  const secs = Math.floor(state.time % 60);
  ctx.textAlign = 'right';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#f0faff';
  ctx.fillText(`T+${mins}:${String(secs).padStart(2, '0')}`, CONFIG.viewW - 16, 27);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = state.night > 0.5 ? '#c9b8ff' : '#ffd76a';
  ctx.fillText(state.night > 0.5 ? 'NIGHT — aurora up, solar offline' : 'DUSK — solar charging', CONFIG.viewW - 16, 45);
  ctx.textAlign = 'left';
}

function drawObjective(ctx, state, world, rover) {
  const obj = objectiveFor(state, world, rover);
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = ctx.measureText(obj.text).width + 28;
  panel(ctx, 16, 66, w, 30, 'rgba(12,10,22,0.72)');
  ctx.fillStyle = '#dff3ff';
  ctx.fillText(obj.text, 30, 86);
  return obj;
}

function drawLog(ctx, state) {
  const w = 420;
  const h = 168;
  const x = CONFIG.viewW - w - 14;
  const y = CONFIG.viewH - h - 14;
  panel(ctx, x, y, w, h, 'rgba(12,10,22,0.78)');
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#4dd8ff';
  ctx.fillText('EXPEDITION LOG', x + 14, y + 22);
  ctx.font = '13.5px system-ui, sans-serif';
  const entries = state.log.slice(-6);
  const budgeted = [];
  for (let i = entries.length - 1; i >= 0; i--) {
    const lines = wrapLines(ctx, entries[i], w - 28);
    if (budgeted.length + lines.length > 6) {
      const keep = 6 - budgeted.length;
      if (keep > 0) budgeted.unshift(...lines.slice(lines.length - keep));
      break;
    }
    budgeted.unshift(...lines);
    if (budgeted.length >= 6) break;
  }
  budgeted.forEach((line, i) => {
    ctx.fillStyle = i >= budgeted.length - 2 ? '#f0faff' : 'rgba(230,245,255,0.72)';
    ctx.fillText(line, x + 14, y + 44 + i * 19);
  });
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#8affc1';
  ctx.fillText(`SITES FOUND ${state.foundCount}/9 · SAMPLES ${state.samples}`, x + 14, y + h - 10);
}

function drawMinimap(ctx, world, rover, cam) {
  const mw = 200;
  const mh = 146;
  const x = 14;
  const y = CONFIG.viewH - mh - 14;
  panel(ctx, x, y, mw, mh, 'rgba(12,10,22,0.78)');
  const kx = mw / CONFIG.worldW;
  const ky = mh / CONFIG.worldH;
  ctx.fillStyle = '#241d33';
  ctx.fillRect(x + 6, y + 6, mw - 12, mh - 12);
  for (const c of world.craters) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(x + 6 + c.x * kx, y + 6 + c.y * ky, Math.max(2, c.r * kx), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.storms) {
    ctx.fillStyle = 'rgba(170,200,235,0.45)';
    ctx.beginPath();
    ctx.arc(x + 6 + s.x * kx, y + 6 + s.y * ky, Math.max(4, s.r * kx), 0, Math.PI * 2);
    ctx.fill();
    const sp = Math.hypot(s.vx, s.vy);
    if (sp > 1) {
      ctx.strokeStyle = 'rgba(255,180,140,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 6 + s.x * kx, y + 6 + s.y * ky);
      ctx.lineTo(x + 6 + (s.x + (s.vx / sp) * 220) * kx, y + 6 + (s.y + (s.vy / sp) * 220) * ky);
      ctx.stroke();
    }
  }
  for (const spike of world.spikes) {
    ctx.fillStyle = '#4dd8ff';
    ctx.fillRect(x + 4 + spike.x * kx, y + 4 + spike.y * ky, 4, 4);
  }
  for (const s of world.sites) {
    if (!s.known && s.kind !== 'lander') continue;
    ctx.fillStyle = s.scanned ? '#8affc1' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(x + 6 + s.x * kx, y + 6 + s.y * ky, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(x + 6 + cam.x * kx, y + 6 + cam.y * ky, CONFIG.viewW * kx, CONFIG.viewH * ky);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + 6 + rover.x * kx, y + 6 + rover.y * ky, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(230,245,255,0.8)';
  ctx.fillText('MAP', x + 10, y + 18);
}

function drawCompass(ctx, state, world, rover) {
  const obj = objectiveFor(state, world, rover);
  if (!obj.target) return;
  const cx = CONFIG.viewW - 240;
  const cy = 96;
  const ang = Math.atan2(obj.target.y - rover.y, obj.target.x - rover.x);
  const dist = Math.round(Math.hypot(obj.target.x - rover.x, obj.target.y - rover.y));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-10, -12);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0faff';
  ctx.fillText(`${obj.target.name} · ${dist}m`, cx, cy + 44);
  ctx.textAlign = 'left';
}

function drawScanHint(ctx, world, rover, survey) {
  const near = world.sites.find((s) => Math.hypot(s.x - rover.x, s.y - rover.y) < 78);
  let label = '';
  if (near && !survey.active) {
    label = near.scanned ? `${near.name} — already surveyed` : `Hold E to scan ${near.name}`;
  } else if (!near) {
    label = 'Q — plant a spike here (open ground, away from sites)';
  }
  if (!label) return;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 28;
  const x = (CONFIG.viewW - w) / 2;
  panel(ctx, x, CONFIG.viewH - 210, w, 32, 'rgba(12,10,22,0.8)');
  ctx.fillStyle = '#8affc1';
  ctx.fillText(label, x + 14, CONFIG.viewH - 188);
}

function drawBanner(ctx, state, time) {
  if (!state.banner || state.bannerT <= 0) return;
  const age = 2.6 - state.bannerT;
  const slide = age < 0.3 ? (age / 0.3) * 18 - 18 : 0;
  const a = Math.min(1, state.bannerT / 0.6);
  ctx.globalAlpha = a;
  ctx.font = 'bold 26px system-ui, sans-serif';
  const w = ctx.measureText(state.banner).width + 48;
  const x = (CONFIG.viewW - w) / 2;
  panel(ctx, x, 116 + slide, w, 44, 'rgba(12,10,22,0.85)');
  ctx.fillStyle = '#4dd8ff';
  ctx.textAlign = 'center';
  ctx.fillText(state.banner, CONFIG.viewW / 2, 146 + slide);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

function drawStormWarning(ctx, state, world, rover) {
  // Drop below the banner when a discovery banner is showing: never overlap it.
  const y = state.banner && state.bannerT > 0 ? 172 : 118;
  if (state.inStorm) {
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb08a';
    ctx.fillText('⚠ DUST STORM — charge draining, seek clear ground or the shelter', CONFIG.viewW / 2, y);
    ctx.textAlign = 'left';
    return;
  }
  const front = stormFrontInbound(rover, world);
  if (front) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb08a';
    ctx.fillText('STORM FRONT INBOUND — dashed arrow shows its heading', CONFIG.viewW / 2, y);
    ctx.textAlign = 'left';
  }
}

export function drawHUD(ctx, state, world, rover, survey, cam, time) {
  drawTopBar(ctx, state, time);
  drawObjective(ctx, state, world, rover);
  drawCompass(ctx, state, world, rover);
  drawMinimap(ctx, world, rover, cam);
  drawLog(ctx, state);
  drawScanHint(ctx, world, rover, survey);
  drawBanner(ctx, state, time);
  drawStormWarning(ctx, state, world, rover);
}

function screenBase(ctx, title, titleColor) {
  ctx.fillStyle = 'rgba(10,8,20,0.82)';
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillStyle = titleColor;
  ctx.fillText(title, CONFIG.viewW / 2, 190);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, time) {
  screenBase(ctx, 'SIGNAL SPIKES', '#4dd8ff');
  ctx.textAlign = 'center';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#f0faff';
  ctx.fillText('A triangulation survey of Vela-3: plant spikes, read the bearings, bring the shards home.', CONFIG.viewW / 2, 240);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(230,245,255,0.85)';
  const lines = [
    'WASD / ARROWS — drive (the rover drifts: plan your stops)',
    'Q — plant a sensor spike · E — hold to scan a site · CLICK ground — set a waypoint',
    'Three spikes triangulate the hidden beacons; bearings show the way.',
    'Glints are samples: drive over one for +3 charge.',
    'Storm arrows show where each front is heading — a front on your line means move.',
    'The Relay Mast fabricates a spare spike when scanned. Charge ticks down always.',
    'Recover 3 signal shards, then scan THE VAULT to transmit.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, CONFIG.viewW / 2, 282 + i * 30));
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#8affc1';
  ctx.fillText('Press ENTER or CLICK to begin', CONFIG.viewW / 2, 512 + 8 * Math.sin(time * 3));
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(230,245,255,0.6)';
  ctx.fillText('Keyboard and mouse · offline · headphones optional', CONFIG.viewW / 2, 572);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, state, won) {
  screenBase(ctx, won ? 'TRANSMISSION SENT' : 'ROVER STRANDED', won ? '#8affc1' : '#ff6a4d');
  ctx.textAlign = 'center';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#f0faff';
  const mins = Math.floor(state.time / 60);
  const secs = Math.floor(state.time % 60);
  const lines = won
    ? [
        'All three shards reached the Vault. Vela-3 is charted.',
        `Survey time T+${mins}:${String(secs).padStart(2, '0')} · shards ${state.shards}/3 · sites found ${state.foundCount}/9 · samples ${state.samples}`,
        `Charge remaining ${Math.ceil(state.battery)}% — the spikes keep humming behind you.`,
      ]
    : [
        'The charge ran out far from any pylon. The rover sleeps under the dust.',
        `Survey time T+${mins}:${String(secs).padStart(2, '0')} · shards ${state.shards}/3 · sites found ${state.foundCount}/9 · samples ${state.samples}`,
        'Tip: plant spikes early — triangulated beacons are never far from a pylon.',
      ];
  lines.forEach((l, i) => ctx.fillText(l, CONFIG.viewW / 2, 250 + i * 34));
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('Press R or CLICK to survey again', CONFIG.viewW / 2, 420 + 8 * Math.sin(state.time * 3));
  ctx.textAlign = 'left';
}
