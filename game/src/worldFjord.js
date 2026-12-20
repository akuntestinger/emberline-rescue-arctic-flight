// The frozen fjord: cracked sea-ice channel, snow mountains on both walls,
// pine forest, a lighthouse, the ice-bound ship, a lit village and the
// orange-lit ice runway. Everything flat-shaded in one arctic style.
import { projectPoint, drawPolygon, sortPolygonsByDepth, shadeColor, fogMix, seededRandom } from './projection3d.js';
import { WORLD } from './gameState.js';

export function terrainHeight(x, z) {
  const wall = Math.max(0, Math.abs(x) - 560);
  let h = Math.pow(wall / 11, 1.5);
  h += wall * 0.20 * (0.6 + 0.4 * Math.sin(z * 0.004 + x * 0.002));
  h += wall > 0 ? 26 * Math.sin(x * 0.011 + z * 0.006) + 18 * Math.sin(z * 0.013 - x * 0.004) : 0;
  // keep the runway shelf and ship basin flat
  if (Math.abs(x) < 190 && z > 2150) h = Math.min(h, 2);
  return Math.max(0, h);
}

function groundColor(x, z, h, slope) {
  if (h < 3) {
    const crack = Math.sin(x * 0.05 + Math.sin(z * 0.031) * 3) + Math.sin(z * 0.043 - x * 0.02);
    if (crack > 1.62) return '#1d5a7d';            // dark open-water crack
    if (crack > 1.35) return '#35779e';            // thin blue ice
    return (Math.floor(x / 130) + Math.floor(z / 130)) % 2 ? '#5fa8c9' : '#4f97bd';
  }
  if (h < 42) return slope > 0.5 ? '#3d5a76' : '#a9cde4';
  if (h < 130) return slope > 0.55 ? '#55779c' : '#d7e9f7';
  return slope > 0.6 ? '#7fa3c4' : '#f2f8ff';
}

export function buildIceFjord(ctx, cam, basis, view, plane) {
  const cell = 96, R = 19;
  const cx = Math.round(plane.x / cell) * cell, cz = Math.round(plane.z / cell) * cell;
  const polys = [];
  for (let i = -R; i < R; i++) {
    for (let j = -4; j < R + 8; j++) {
      const x0 = cx + i * cell, z0 = cz + j * cell;
      const corners = [[x0, z0], [x0 + cell, z0], [x0 + cell, z0 + cell], [x0, z0 + cell]];
      const hs = corners.map(([x, z]) => terrainHeight(x, z));
      const pts = corners.map(([x, z], k) => projectPoint(cam, basis, view, x, hs[k], z));
      if (pts.some((p) => !p)) continue;
      const hAvg = (hs[0] + hs[1] + hs[2] + hs[3]) / 4;
      const slope = Math.max(...hs) - Math.min(...hs);
      const depth = (pts[0].depth + pts[2].depth) / 2;
      if (depth > 4200) continue;
      const base = groundColor(x0 + cell / 2, z0 + cell / 2, hAvg, slope / cell);
      const lit = 0.82 + Math.min(0.3, Math.max(-0.25, (hs[3] - hs[0]) / 160));
      polys.push({ pts, depth, fill: fogMix(base, depth), lit });
    }
  }
  sortPolygonsByDepth(polys);
  for (const p of polys) {
    drawPolygon(ctx, p.pts, p.fill);
    if (p.lit !== 1) { ctx.globalAlpha = Math.abs(p.lit - 1) * 0.55; drawPolygon(ctx, p.pts, p.lit > 1 ? '#ffffff' : '#0a1c30'); ctx.globalAlpha = 1; }
  }
}

function box(ctx, cam, basis, view, x, y, z, w, h, d, heading, colors) {
  const sh = Math.sin(heading), ch = Math.cos(heading);
  const local = [[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d], [-w, h, -d], [w, h, -d], [w, h, d], [-w, h, d]];
  const pts = local.map(([lx, ly, lz]) => projectPoint(cam, basis, view, x + lx * ch + lz * sh, y + ly, z - lx * sh + lz * ch));
  if (pts.some((p) => !p)) return;
  const faces = [
    { idx: [4, 5, 6, 7], c: colors.top }, { idx: [1, 2, 6, 5], c: colors.right },
    { idx: [3, 0, 4, 7], c: colors.left }, { idx: [2, 3, 7, 6], c: colors.front },
    { idx: [0, 1, 5, 4], c: colors.back },
  ];
  faces.sort((a, b) => Math.max(...b.idx.map((i) => pts[i].depth)) - Math.max(...a.idx.map((i) => pts[i].depth)));
  for (const f of faces) drawPolygon(ctx, f.idx.map((i) => pts[i]), fogMix(f.c, pts[f.idx[0]].depth));
}

export function buildIceBoundShip(ctx, cam, basis, view, time) {
  const { x, z } = WORLD.ship;
  // hull: long dark-red box with a raked bow, white superstructure, lit portholes
  box(ctx, cam, basis, view, x, 2, z, 26, 22, 95, 0.12, { top: '#7a2e22', right: '#5e2118', left: '#8a3828', front: '#6e2a1e', back: '#4c1a12' });
  box(ctx, cam, basis, view, x - 4, 24, z - 38, 19, 30, 30, 0.12, { top: '#e8eef2', right: '#b9c6cf', left: '#f4f8fa', front: '#d5dfe6', back: '#a7b6c0' });
  box(ctx, cam, basis, view, x - 4, 54, z - 44, 8, 26, 9, 0.12, { top: '#24313d', right: '#1a242e', left: '#2e3d4b', front: '#222f3a', back: '#141d26' });
  // crane mast + deck containers
  box(ctx, cam, basis, view, x + 6, 24, z + 42, 15, 14, 22, 0.12, { top: '#1f7a8c', right: '#17606f', left: '#2793a8', front: '#1c6d7d', back: '#14525f' });
  box(ctx, cam, basis, view, x - 8, 24, z + 74, 13, 12, 16, 0.12, { top: '#d97b2f', right: '#b8621f', left: '#e89040', front: '#c96f28', back: '#9c5219' });
  // warm windows + distress flare glow on deck
  const rng = seededRandom(77);
  for (let i = 0; i < 26; i++) {
    const p = projectPoint(cam, basis, view, x + (rng() - 0.5) * 34, 12 + rng() * 42, z - 70 + rng() * 150);
    if (!p) continue;
    ctx.fillStyle = i % 5 ? '#ffd98a' : '#fff3c4';
    const s = Math.max(1.6, p.scale * 2.2);
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  }
  const flare = projectPoint(cam, basis, view, x, 34, z + 10);
  if (flare) {
    const pulse = 0.75 + 0.25 * Math.sin(time * 6);
    const g = ctx.createRadialGradient(flare.x, flare.y, 0, flare.x, flare.y, flare.scale * 60 * pulse);
    g.addColorStop(0, 'rgba(255,120,60,0.85)'); g.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(flare.x, flare.y, flare.scale * 60 * pulse, 0, 7); ctx.fill();
  }
}

export function buildLighthouse(ctx, cam, basis, view, time) {
  const { x, z } = WORLD.lighthouse;
  const baseY = terrainHeight(x, z);
  for (let i = 0; i < 5; i++) {
    box(ctx, cam, basis, view, x, baseY + i * 22, z, 13 - i * 1.4, 22, 13 - i * 1.4, 0.4,
      i % 2 ? { top: '#e8eef2', right: '#b9c6cf', left: '#f4f8fa', front: '#d5dfe6', back: '#a7b6c0' }
            : { top: '#c23b2a', right: '#9c2d20', left: '#d94a34', front: '#b03424', back: '#7e2418' });
  }
  const lamp = projectPoint(cam, basis, view, x, baseY + 118, z);
  if (lamp) {
    const ang = time * 0.7;
    const reach = lamp.scale * 700;
    const gx = lamp.x + Math.cos(ang) * reach, gy = lamp.y + Math.sin(ang) * reach * 0.16 + reach * 0.1;
    const grad = ctx.createLinearGradient(lamp.x, lamp.y, gx, gy);
    grad.addColorStop(0, 'rgba(255,240,180,0.5)'); grad.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y);
    ctx.lineTo(gx, gy - reach * 0.07); ctx.lineTo(gx, gy + reach * 0.07); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff6cf'; ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(3, lamp.scale * 7), 0, 7); ctx.fill();
  }
}

export function buildPineForest(ctx, cam, basis, view, plane) {
  const rng = seededRandom(1234);
  const trees = [];
  for (let i = 0; i < 420; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (530 + rng() * 520);
    const z = -900 + rng() * 4600;
    const h = terrainHeight(x, z);
    if (h > 150) continue;
    const dz = z - plane.z;
    if (dz < -260 || dz > 2600) continue;
    trees.push({ x, z, h, s: 0.8 + rng() * 0.9 });
  }
  trees.sort((a, b) => (b.z - plane.z) - (a.z - plane.z));
  for (const t of trees) {
    const top = projectPoint(cam, basis, view, t.x, t.h + 34 * t.s, t.z);
    const bot = projectPoint(cam, basis, view, t.x, t.h, t.z);
    if (!top || !bot) continue;
    const w = Math.max(1.5, bot.scale * 13 * t.s);
    ctx.fillStyle = fogMix('#0e3d3a', bot.depth);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y); ctx.lineTo(bot.x - w, bot.y); ctx.lineTo(bot.x + w, bot.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(234,244,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y); ctx.lineTo(top.x - w * 0.34, top.y + (bot.y - top.y) * 0.34);
    ctx.lineTo(top.x + w * 0.34, top.y + (bot.y - top.y) * 0.34); ctx.closePath(); ctx.fill();
  }
}

export function buildLitVillage(ctx, cam, basis, view) {
  const { x, z } = WORLD.village;
  const rng = seededRandom(555);
  for (let i = 0; i < 14; i++) {
    const hx = x + (rng() - 0.5) * 260, hz = z + (rng() - 0.5) * 340;
    const hy = terrainHeight(hx, hz);
    box(ctx, cam, basis, view, hx, hy, hz, 16, 13, 13, rng() * 0.8,
      { top: '#eaf4ff', right: '#7a4a30', left: '#96603c', front: '#875434', back: '#5f3822' });
    const win = projectPoint(cam, basis, view, hx, hy + 8, hz);
    if (win) { ctx.fillStyle = '#ffd98a'; const s = Math.max(1.6, win.scale * 3); ctx.fillRect(win.x - s / 2, win.y - s / 2, s, s); }
  }
}

export function buildIceRunway(ctx, cam, basis, view, time) {
  const r = WORLD.runway;
  const strip = [[-r.halfWidth, r.z0], [r.halfWidth, r.z0], [r.halfWidth, r.z1], [-r.halfWidth, r.z1]]
    .map(([x, z]) => projectPoint(cam, basis, view, x, 1.2, z));
  if (strip.every(Boolean)) drawPolygon(ctx, strip, '#14334d', '#bfe9ff');
  // threshold bars + centerline dashes
  for (let z = r.z0 + 30; z < r.z1 - 20; z += 90) {
    const a = projectPoint(cam, basis, view, -3.2, 1.6, z);
    const b = projectPoint(cam, basis, view, 3.2, 1.6, z);
    const c = projectPoint(cam, basis, view, 3.2, 1.6, z + 42);
    const d = projectPoint(cam, basis, view, -3.2, 1.6, z + 42);
    if (a && b && c && d) drawPolygon(ctx, [a, b, c, d], '#f2fbff');
  }
  // orange edge lights + sequenced approach flashers
  for (let z = r.z0 - 320; z <= r.z1; z += 80) {
    for (const sx of [-r.halfWidth - 7, r.halfWidth + 7]) {
      const p = projectPoint(cam, basis, view, sx, 3, z);
      if (!p) continue;
      const seq = z < r.z0 && ((time * 2.2 + (r.z0 - z) / 80) % 4) < 1;
      ctx.fillStyle = seq ? '#ffffff' : '#ff9a2a';
      const s = Math.max(2.6, p.scale * (seq ? 7.5 : 5.5));
      ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,154,42,0.25)';
      ctx.beginPath(); ctx.arc(p.x, p.y, s * 2.6, 0, 7); ctx.fill();
    }
  }
  // PAPI glide-path lights beside the threshold
  for (let i = 0; i < 4; i++) {
    const p = projectPoint(cam, basis, view, -r.halfWidth - 26 - i * 9, 4, r.z0 + 130);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ff4040' : '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.4, p.scale * 5), 0, 7); ctx.fill();
  }
}

export function drawTargetRing(ctx, cam, basis, view, target, time, done) {
  const c = projectPoint(cam, basis, view, target.x, target.y, target.z);
  if (!c) return null;
  const R = target.r * c.scale;
  const pulse = 1 + 0.05 * Math.sin(time * 4);
  ctx.save();
  ctx.strokeStyle = done ? '#3dff9e' : '#54f0ff';
  ctx.lineWidth = Math.max(3, R * 0.055);
  ctx.shadowColor = done ? '#3dff9e' : '#54f0ff';
  ctx.shadowBlur = 22;
  ctx.beginPath(); ctx.ellipse(c.x, c.y, R * pulse, R * 0.92 * pulse, 0, 0, 7); ctx.stroke();
  ctx.lineWidth = Math.max(1.5, R * 0.02);
  ctx.beginPath(); ctx.ellipse(c.x, c.y, R * 0.8, R * 0.74, 0, 0, 7); ctx.stroke();
  // beacon column down to the ice
  const gnd = projectPoint(cam, basis, view, target.x, 2, target.z);
  if (gnd) {
    const grad = ctx.createLinearGradient(c.x, c.y, gnd.x, gnd.y);
    grad.addColorStop(0, done ? 'rgba(61,255,158,0.4)' : 'rgba(84,240,255,0.4)');
    grad.addColorStop(1, 'rgba(84,240,255,0)');
    ctx.shadowBlur = 0; ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(c.x - R * 0.16, c.y); ctx.lineTo(c.x + R * 0.16, c.y);
    ctx.lineTo(gnd.x + R * 0.3, gnd.y); ctx.lineTo(gnd.x - R * 0.3, gnd.y);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  return c;
}
