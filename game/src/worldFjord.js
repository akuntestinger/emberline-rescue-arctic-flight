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

// A point in ship-local space (heading 0.12) projected to screen.
function shipPoint(ctx, cam, basis, view, x, z, lx, ly, lz) {
  const sh = Math.sin(0.12), ch = Math.cos(0.12);
  return projectPoint(cam, basis, view, x + lx * ch + lz * sh, ly, z - lx * sh + lz * ch);
}

export function buildIceBoundShip(ctx, cam, basis, view, time) {
  const { x, z } = WORLD.ship;
  // Long red hull with a white waterline stripe, raked bow wedge, white
  // superstructure with lit window rows, funnel, fore/aft masts with
  // deck lights and rigging — unmistakably a ship, even at thumbnail size.
  box(ctx, cam, basis, view, x, 0, z, 30, 26, 112, 0.12, { top: '#8a3324', right: '#6e271b', left: '#a03d2a', front: '#7e2f20', back: '#571d13' });
  // white stripe along the hull top edge + pale deck
  box(ctx, cam, basis, view, x, 26, z, 30.6, 3.2, 112.6, 0.12, { top: '#e8f1f6', right: '#c9d8e2', left: '#f6fbff', front: '#dbe7ef', back: '#b7c9d6' });
  box(ctx, cam, basis, view, x, 29.2, z, 28, 1.6, 108, 0.12, { top: '#5d7484', right: '#4c616f', left: '#6d8698', front: '#546b7a', back: '#41545f' });
  // raked bow: a wedge rising to a point at the front of the hull
  const bow = [[-30, 0, 112], [30, 0, 112], [0, 30, 152], [-30, 30, 112], [30, 30, 112]]
    .map(([lx, ly, lz]) => shipPoint(ctx, cam, basis, view, x, z, lx, ly, lz));
  if (bow.every(Boolean)) {
    drawPolygon(ctx, [bow[0], bow[2], bow[3]], fogMix('#8a3324', bow[0].depth));
    drawPolygon(ctx, [bow[1], bow[4], bow[2]], fogMix('#6e271b', bow[1].depth));
    drawPolygon(ctx, [bow[3], bow[2], bow[4]], fogMix('#e8f1f6', bow[3].depth));
  }
  // white superstructure aft, bridge with a dark window band, funnel
  box(ctx, cam, basis, view, x - 4, 31, z - 52, 21, 26, 34, 0.12, { top: '#eef4f8', right: '#bcccd6', left: '#f8fbfd', front: '#d9e4ec', back: '#aebfcc' });
  box(ctx, cam, basis, view, x - 4, 57, z - 48, 18, 13, 24, 0.12, { top: '#f4f9fc', right: '#c3d2dd', left: '#ffffff', front: '#22303e', back: '#aebfcc' });
  box(ctx, cam, basis, view, x - 4, 70, z - 72, 9, 30, 10, 0.12, { top: '#c23b2a', right: '#9c2d20', left: '#d94a34', front: '#b03424', back: '#7e2418' });
  box(ctx, cam, basis, view, x - 4, 97, z - 72, 9.4, 5, 10.4, 0.12, { top: '#141d26', right: '#101820', left: '#1a242e', front: '#16202a', back: '#0c1218' });
  // deck containers forward of the superstructure
  box(ctx, cam, basis, view, x + 6, 31, z + 38, 16, 15, 26, 0.12, { top: '#1f7a8c', right: '#17606f', left: '#2793a8', front: '#1c6d7d', back: '#14525f' });
  box(ctx, cam, basis, view, x - 8, 31, z + 78, 14, 13, 18, 0.12, { top: '#d97b2f', right: '#b8621f', left: '#e89040', front: '#c96f28', back: '#9c5219' });
  // fore and aft masts: tall poles, crossbars, rigging lines, masthead lights
  for (const [mz, mh] of [[104, 108], [-96, 96]]) {
    const foot = shipPoint(ctx, cam, basis, view, x, z, 0, 30, mz);
    const head = shipPoint(ctx, cam, basis, view, x, z, 0, mh, mz);
    if (!foot || !head) continue;
    ctx.strokeStyle = '#d7e6f0';
    ctx.lineWidth = Math.max(1.6, head.scale * 2.4);
    ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(head.x, head.y); ctx.stroke();
    const cross = shipPoint(ctx, cam, basis, view, x, z, 0, mh - 18, mz);
    const crossL = shipPoint(ctx, cam, basis, view, x, z, -17, mh - 18, mz);
    const crossR = shipPoint(ctx, cam, basis, view, x, z, 17, mh - 18, mz);
    if (cross && crossL && crossR) {
      ctx.lineWidth = Math.max(1.2, head.scale * 1.6);
      ctx.beginPath(); ctx.moveTo(crossL.x, crossL.y); ctx.lineTo(crossR.x, crossR.y); ctx.stroke();
      // rigging from masthead down to both rails
      const railL = shipPoint(ctx, cam, basis, view, x, z, -29, 30, mz - 34);
      const railR = shipPoint(ctx, cam, basis, view, x, z, 29, 30, mz - 34);
      ctx.strokeStyle = 'rgba(215,230,240,0.55)';
      ctx.lineWidth = 1;
      if (railL) { ctx.beginPath(); ctx.moveTo(head.x, head.y); ctx.lineTo(railL.x, railL.y); ctx.stroke(); }
      if (railR) { ctx.beginPath(); ctx.moveTo(head.x, head.y); ctx.lineTo(railR.x, railR.y); ctx.stroke(); }
    }
    const lampR = Math.max(2.4, head.scale * 4.6);
    const g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, lampR * 4);
    g.addColorStop(0, 'rgba(255,236,180,0.9)'); g.addColorStop(1, 'rgba(255,236,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(head.x, head.y, lampR * 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff6cf';
    ctx.beginPath(); ctx.arc(head.x, head.y, lampR, 0, 7); ctx.fill();
  }
  // rows of warm portholes along the hull + superstructure windows
  for (let i = 0; i < 11; i++) {
    for (const side of [-30.4, 30.4]) {
      const p = shipPoint(ctx, cam, basis, view, x, z, side, 15, -92 + i * 19);
      if (!p) continue;
      ctx.fillStyle = '#ffd98a';
      const s = Math.max(1.8, p.scale * 3);
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
  }
  for (let i = 0; i < 6; i++) {
    const p = shipPoint(ctx, cam, basis, view, x, z, -25.4, 44, -76 + i * 11);
    if (!p) continue;
    ctx.fillStyle = '#ffe9b0';
    const s = Math.max(1.8, p.scale * 3.2);
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 1.3);
  }
  // distress flare glow on deck — the three souls signalling
  const flare = projectPoint(cam, basis, view, x, 40, z + 14);
  if (flare) {
    const pulse = 0.75 + 0.25 * Math.sin(time * 6);
    const g = ctx.createRadialGradient(flare.x, flare.y, 0, flare.x, flare.y, flare.scale * 46 * pulse);
    g.addColorStop(0, 'rgba(255,120,60,0.8)'); g.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(flare.x, flare.y, flare.scale * 46 * pulse, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(flare.x, flare.y, Math.max(2, flare.scale * 3.4), 0, 7); ctx.fill();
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
  // Visual strip is wider than the judged touchdown zone: a broad dark
  // ribbon on the ice with pale shoulders, so final approach reads instantly.
  const vw = r.halfWidth + 20;
  const shoulder = [[-vw - 14, r.z0 - 26], [vw + 14, r.z0 - 26], [vw + 14, r.z1 + 20], [-vw - 14, r.z1 + 20]]
    .map(([x, z]) => projectPoint(cam, basis, view, x, 0.9, z));
  if (shoulder.every(Boolean)) drawPolygon(ctx, shoulder, '#8fc3dd');
  const strip = [[-vw, r.z0], [vw, r.z0], [vw, r.z1], [-vw, r.z1]]
    .map(([x, z]) => projectPoint(cam, basis, view, x, 1.2, z));
  if (strip.every(Boolean)) drawPolygon(ctx, strip, '#122f49', '#dff4ff');
  // threshold piano keys: eight bold white bars across the near end
  for (let i = 0; i < 8; i++) {
    const kx = -vw + 8 + i * ((vw * 2 - 16) / 8);
    const kw = (vw * 2 - 16) / 8 - 5;
    const a = projectPoint(cam, basis, view, kx, 1.7, r.z0 + 14);
    const b = projectPoint(cam, basis, view, kx + kw, 1.7, r.z0 + 14);
    const c = projectPoint(cam, basis, view, kx + kw, 1.7, r.z0 + 92);
    const d = projectPoint(cam, basis, view, kx, 1.7, r.z0 + 92);
    if (a && b && c && d) drawPolygon(ctx, [a, b, c, d], '#f6fdff');
  }
  // touchdown-zone bars + wide centerline dashes
  for (const tz of [r.z0 + 170, r.z0 + 270]) {
    for (const sx of [-17, 17]) {
      const a = projectPoint(cam, basis, view, sx - 4.5, 1.7, tz);
      const b = projectPoint(cam, basis, view, sx + 4.5, 1.7, tz);
      const c = projectPoint(cam, basis, view, sx + 4.5, 1.7, tz + 64);
      const d = projectPoint(cam, basis, view, sx - 4.5, 1.7, tz + 64);
      if (a && b && c && d) drawPolygon(ctx, [a, b, c, d], '#eaf7ff');
    }
  }
  for (let z = r.z0 + 130; z < r.z1 - 20; z += 96) {
    const a = projectPoint(cam, basis, view, -4.2, 1.6, z);
    const b = projectPoint(cam, basis, view, 4.2, 1.6, z);
    const c = projectPoint(cam, basis, view, 4.2, 1.6, z + 46);
    const d = projectPoint(cam, basis, view, -4.2, 1.6, z + 46);
    if (a && b && c && d) drawPolygon(ctx, [a, b, c, d], '#f2fbff');
  }
  // edge lines
  for (const sx of [-vw + 3, vw - 3]) {
    const a = projectPoint(cam, basis, view, sx, 1.55, r.z0 + 6);
    const b = projectPoint(cam, basis, view, sx, 1.55, r.z1 - 6);
    if (a && b) {
      ctx.strokeStyle = 'rgba(240,252,255,0.9)';
      ctx.lineWidth = Math.max(1.6, a.scale * 2.2);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // orange edge lights + sequenced approach flashers (tight glow, no bokeh)
  for (let z = r.z0 - 320; z <= r.z1; z += 80) {
    for (const sx of [-vw - 8, vw + 8]) {
      const p = projectPoint(cam, basis, view, sx, 3, z);
      if (!p || p.depth < 120) continue; // never giant bokeh beside the camera
      const seq = z < r.z0 && ((time * 2.2 + (r.z0 - z) / 80) % 4) < 1;
      ctx.fillStyle = 'rgba(255,154,42,0.16)';
      const s = Math.min(13, Math.max(2.4, p.scale * (seq ? 6.4 : 4.8)));
      ctx.beginPath(); ctx.arc(p.x, p.y, s * 1.9, 0, 7); ctx.fill();
      ctx.fillStyle = seq ? '#ffffff' : '#ff9a2a';
      ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, 7); ctx.fill();
    }
  }
  // PAPI glide-path lights beside the threshold
  for (let i = 0; i < 4; i++) {
    const p = projectPoint(cam, basis, view, -vw - 30 - i * 10, 4, r.z0 + 140);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ff4040' : '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.4, p.scale * 4.6), 0, 7); ctx.fill();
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
