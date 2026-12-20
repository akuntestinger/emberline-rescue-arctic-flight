// The three rescue stages: medkit drop to the ice-bound ship, a two-flare
// guide run, then a graded landing on the orange-lit ice runway.
import { WORLD, currentTarget, showBanner, winGame, loseGame } from './gameState.js';
import { terrainHeight } from './worldFjord.js';

export function dropPayload(state) {
  const p = state.plane;
  if (state.stage === 0) return startMedkitDrop(state);
  if (state.stage === 1) return startFlareRun(state);
  showBanner(state, 'NOTHING TO DROP', 'line up on the ice runway', 1.6);
  return null;
}

export function startMedkitDrop(state) {
  if (state.drops.some((d) => d.kind === 'medkit' && !d.landed)) return null;
  const p = state.plane;
  const drop = {
    kind: 'medkit', x: p.x, y: p.y - 6, z: p.z,
    vx: Math.sin(p.heading) * p.speed * 0.55, vz: Math.cos(p.heading) * p.speed * 0.55,
    vy: -2, landed: false, chute: 0,
  };
  state.drops.push(drop);
  showBanner(state, 'MEDKIT AWAY', 'watch the parachute drift', 1.8);
  return drop;
}

export function startFlareRun(state) {
  const p = state.plane;
  const drop = {
    kind: 'flare', x: p.x, y: p.y - 6, z: p.z,
    vx: Math.sin(p.heading) * p.speed * 0.5, vz: Math.cos(p.heading) * p.speed * 0.5,
    vy: -4, landed: false, chute: 0, burn: 26,
  };
  state.drops.push(drop);
  showBanner(state, `FLARE ${state.flaresDropped + 1} AWAY`, 'low and slow drops truer', 1.8);
  return drop;
}

export function updateDrops(state, dt) {
  for (const d of state.drops) {
    if (d.kind === 'flare' && d.landed) { d.burn -= dt; continue; }
    if (d.landed) continue;
    d.chute = Math.min(1, d.chute + dt * 1.6);
    const fall = d.kind === 'medkit' ? -24 + d.chute * 10 : -24;
    d.vy += (fall - d.vy) * Math.min(1, dt * 2.2);
    d.vx += (state.wind.x - d.vx) * dt * 0.5;
    d.x += d.vx * dt; d.z += d.vz * dt; d.y += d.vy * dt;
    const ground = Math.max(terrainHeight(d.x, d.z), 2);
    if (d.y <= ground + 2) {
      d.y = ground + 2; d.landed = true;
      if (d.kind === 'medkit') judgeMedkitLanding(state, d);
      else judgeFlareLanding(state, d);
    }
  }
  state.drops = state.drops.filter((d) => !(d.kind === 'flare' && d.landed && d.burn <= 0));
}

function judgeMedkitLanding(state, d) {
  const dist = Math.hypot(d.x - WORLD.ship.x, d.z - WORLD.ship.z);
  if (dist < 200) {
    const pts = Math.round(500 + Math.max(0, 200 - dist) * 2.4);
    state.score += pts; state.stats.medkit = pts; state.stage = 1;
    showBanner(state, `MEDKIT DELIVERED +${pts}`, 'three souls can hold on — now light their way', 3.6);
    burst(state, d.x, d.y + 8, d.z, '#3dff9e');
  } else {
    showBanner(state, 'MEDKIT LOST ON THE ICE', `${Math.round(dist)} m from the ship — drop again`, 3);
  }
}

function judgeFlareLanding(state, d) {
  const ring = WORLD.flareRings[state.flaresDropped];
  const dist = Math.hypot(d.x - ring.x, d.z - ring.z);
  if (dist < 240) {
    const pts = Math.round(350 + Math.max(0, 240 - dist) * 1.8);
    state.score += pts; state.stats.flares += pts; state.flaresDropped++;
    burst(state, d.x, d.y + 10, d.z, '#ffb020');
    if (state.flaresDropped >= 2) {
      state.stage = 2;
      showBanner(state, `FLARE LIT +${pts}`, 'the ice road glows — bring her home', 3.6);
    } else {
      showBanner(state, `FLARE LIT +${pts}`, 'one more, further up the fjord', 3.2);
    }
  } else {
    showBanner(state, 'FLARE MISSED THE MARK', `${Math.round(dist)} m off — drop again`, 3);
  }
}

export function checkIceLanding(state) {
  const p = state.plane, r = WORLD.runway;
  if (state.stage < 2) return;
  const overStrip = Math.abs(p.x - r.x) < r.halfWidth + 26 && p.z > r.z0 - 40 && p.z < r.z1;
  if (!overStrip || p.y > 9) return;
  const aligned = Math.abs(Math.sin(p.heading)) < 0.35; // runway axis, either direction
  if (p.vy < -13 || p.speed > 86 || !aligned) {
    state.hull -= 55; state.flash = 1; state.shake = 1;
    if (state.hull <= 0 || p.vy < -20) { loseGame(state, 'CRASHED ON THE ICE RUNWAY'); return; }
    showBanner(state, 'HARD BOUNCE', 'go around — slower, flatter, aligned', 3);
    p.y = 42; p.vy = 9; p.pitch = 0.18; p.throttle = Math.max(p.throttle, 0.8);
    return;
  }
  const { grade, pts } = scoreLanding(p);
  showBanner(state, `TOUCHDOWN: ${grade} +${pts}`, 'the three souls are safe', 4);
  winGame(state, grade, pts);
}

export function scoreLanding(plane) {
  const sink = Math.abs(Math.min(0, plane.vy));
  const center = Math.abs(plane.x - WORLD.runway.x);
  const pts = Math.round(Math.max(120, 900 - sink * 55 - center * 7 - Math.max(0, plane.speed - 48) * 6));
  const grade = sink < 2.2 && center < 10 ? 'GREASED' : sink < 4.5 ? 'SMOOTH' : sink < 8 ? 'FIRM' : 'ROUGH';
  return { grade, pts };
}

// Where a payload dropped right now would land: the pilot's drop sight.
export function predictedLanding(state) {
  const p = state.plane;
  const d = {
    x: p.x, y: p.y - 6, z: p.z,
    vx: Math.sin(p.heading) * p.speed * (state.stage === 0 ? 0.55 : 0.5),
    vz: Math.cos(p.heading) * p.speed * (state.stage === 0 ? 0.55 : 0.5),
    vy: state.stage === 0 ? -2 : -4, chute: 0,
  };
  const dt = 1 / 20;
  for (let i = 0; i < 20 * 40; i++) {
    d.chute = Math.min(1, d.chute + dt * 1.6);
    const fall = state.stage === 0 ? -24 + d.chute * 10 : -24;
    d.vy += (fall - d.vy) * Math.min(1, dt * 2.2);
    d.vx += (state.wind.x - d.vx) * dt * 0.5;
    d.x += d.vx * dt; d.z += d.vz * dt; d.y += d.vy * dt;
    if (d.y <= Math.max(terrainHeight(d.x, d.z), 2) + 2) break;
  }
  return d;
}

export function drawDropSight(ctx, cam, basis, view, project, state, time) {
  if (state.stage > 1) return;
  const spot = predictedLanding(state);
  const p = project(cam, basis, view, spot.x, spot.y + 2, spot.z);
  if (!p || p.y > view.h - 250 || p.y < 210) return;
  const t = currentTarget(state);
  const onTarget = Math.hypot(spot.x - t.x, spot.z - t.z) < 200;
  const r = Math.max(14, p.scale * 34) * (1 + 0.08 * Math.sin(time * 5));
  ctx.strokeStyle = onTarget ? '#3dff9e' : '#ffb020';
  ctx.lineWidth = 4;
  ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.42, 0, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - r * 1.35, p.y); ctx.lineTo(p.x - r * 0.4, p.y);
  ctx.moveTo(p.x + r * 0.4, p.y); ctx.lineTo(p.x + r * 1.35, p.y);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = onTarget ? '#3dff9e' : '#ffb020';
  ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(onTarget ? 'DROP!' : 'DROP SIGHT', p.x, p.y - r * 0.62);
  ctx.textAlign = 'left';
}

export function objectiveText(state) {
  const t = currentTarget(state);
  const p = state.plane;
  const dist = Math.round(Math.hypot(t.x - p.x, t.z - p.z));
  if (state.stage === 0) return `DROP THE MEDKIT ON THE SHIP — SPACE · ${dist} m`;
  if (state.stage === 1) return `DROP FLARE ${state.flaresDropped + 1} OF 2 IN THE RING — SPACE · ${dist} m`;
  return `LAND ON THE ICE RUNWAY — F FLAPS · ${dist} m`;
}

export function burst(state, x, y, z, color) {
  for (let i = 0; i < 42; i++) {
    const a = Math.random() * Math.PI * 2, v = 8 + Math.random() * 26;
    state.particles.push({
      x, y, z, vx: Math.cos(a) * v, vy: 10 + Math.random() * 22, vz: Math.sin(a) * v,
      life: 1.4 + Math.random(), color,
    });
  }
}

export function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.life -= dt; pt.vy -= 26 * dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

export function drawDrops(ctx, cam, basis, view, project, state, time) {
  for (const d of state.drops) {
    const p = project(cam, basis, view, d.x, d.y, d.z);
    if (!p) continue;
    if (d.kind === 'medkit') drawParachuteMedkit(ctx, p, d, time);
    else drawBurningFlare(ctx, p, d, time);
  }
  for (const pt of state.particles) {
    const p = project(cam, basis, view, pt.x, pt.y, pt.z);
    if (!p) continue;
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.min(1, pt.life);
    const s = Math.max(2, p.scale * 3.4);
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.globalAlpha = 1;
  }
}

function drawParachuteMedkit(ctx, p, d, time) {
  const s = Math.max(7, p.scale * 15);
  const sway = Math.sin(time * 1.7) * s * 0.24;
  // orange canopy
  ctx.fillStyle = '#ff7a1f';
  ctx.beginPath();
  ctx.ellipse(p.x + sway, p.y - s * 2.5, s * 1.9 * d.chute + 2, s * 0.95, 0, Math.PI, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6fbff';
  ctx.beginPath();
  ctx.ellipse(p.x + sway, p.y - s * 2.5, s * 0.62 * d.chute + 1, s * 0.95, 0, Math.PI, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,255,0.9)'; ctx.lineWidth = 1.6;
  for (const off of [-1.7, -0.6, 0.6, 1.7]) {
    ctx.beginPath();
    ctx.moveTo(p.x + sway + off * s * d.chute, p.y - s * 2.45);
    ctx.lineTo(p.x, p.y - s * 0.5); ctx.stroke();
  }
  // white crate, red cross
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(p.x - s * 0.62, p.y - s * 0.5, s * 1.24, s * 1.05);
  ctx.strokeStyle = '#8aa4b5'; ctx.lineWidth = 1.6;
  ctx.strokeRect(p.x - s * 0.62, p.y - s * 0.5, s * 1.24, s * 1.05);
  ctx.fillStyle = '#d92b1c';
  ctx.fillRect(p.x - s * 0.14, p.y - s * 0.34, s * 0.28, s * 0.72);
  ctx.fillRect(p.x - s * 0.36, p.y - s * 0.12, s * 0.72, s * 0.28);
}

function drawBurningFlare(ctx, p, d, time) {
  const s = Math.max(4, p.scale * 9);
  const flicker = 0.85 + 0.3 * Math.sin(time * 23 + d.x);
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 7 * flicker);
  g.addColorStop(0, 'rgba(255,220,150,0.95)');
  g.addColorStop(0.35, 'rgba(255,140,40,0.55)');
  g.addColorStop(1, 'rgba(255,110,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, s * 7 * flicker, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(p.x, p.y, s * 0.9, 0, 7); ctx.fill();
  if (!d.landed) { // smoke trail
    ctx.fillStyle = 'rgba(220,232,242,0.4)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y - s * 2.6, s * 0.7, s * 2.2, 0.2, 0, 7); ctx.fill();
  }
}
