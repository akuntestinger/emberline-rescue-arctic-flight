// Arctic night sky: gradient, stars, moon, aurora bands and the storm wall
// that eats the horizon behind you as the countdown runs down.
import { seededRandom } from './projection3d.js';

export function drawArcticSky(ctx, view, plane, time, darkness = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h * 0.72);
  g.addColorStop(0, darkness ? '#040d1f' : '#0b1e3a');
  g.addColorStop(0.55, darkness ? '#0a2438' : '#123a5e');
  g.addColorStop(1, darkness ? '#14425a' : '#2a6a8c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
  drawStars(ctx, view, plane.heading);
  drawMoon(ctx, view, plane.heading);
  drawAuroraBands(ctx, view, plane.heading, time);
}

function drawStars(ctx, view, heading) {
  const rng = seededRandom(42);
  for (let i = 0; i < 240; i++) {
    const baseX = rng(), y = rng() * 0.52, s = rng();
    const x = (((baseX - heading / (Math.PI * 2)) % 1) + 1) % 1;
    ctx.fillStyle = `rgba(230,244,255,${0.35 + s * 0.65})`;
    const r = s > 0.92 ? 2 : 1.1;
    ctx.fillRect(x * view.w, y * view.h, r, r);
  }
}

function drawMoon(ctx, view, heading) {
  const x = view.w * (0.82 - heading * 0.12), y = view.h * 0.13, r = view.h * 0.042;
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 4);
  glow.addColorStop(0, 'rgba(220,238,255,0.5)'); glow.addColorStop(1, 'rgba(220,238,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 7); ctx.fill();
  ctx.fillStyle = '#eef6ff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(160,185,210,0.55)';
  ctx.beginPath(); ctx.arc(x - r * 0.3, y + r * 0.15, r * 0.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.3, r * 0.14, 0, 7); ctx.fill();
}

export function drawAuroraBands(ctx, view, heading, time) {
  const bands = [
    { y: 0.07, amp: 0.04, color: '61,255,158', alpha: 0.42, speed: 0.16, thick: 0.11 },
    { y: 0.13, amp: 0.05, color: '64,224,208', alpha: 0.3, speed: -0.11, thick: 0.13 },
    { y: 0.06, amp: 0.04, color: '167,139,250', alpha: 0.3, speed: 0.08, thick: 0.12 },
  ];
  for (const b of bands) {
    ctx.beginPath();
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const wave = Math.sin(u * 9 + time * b.speed * 6 + heading * 2) * b.amp
                 + Math.sin(u * 23 - time * b.speed * 9) * b.amp * 0.35;
      const x = u * view.w, y = (b.y + wave) * view.h;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const wave = Math.sin(u * 9 + time * b.speed * 6 + heading * 2) * b.amp
                 + Math.sin(u * 23 - time * b.speed * 9) * b.amp * 0.35;
      const rays = 0.75 + 0.25 * Math.sin(u * 90 + time * 1.4);
      ctx.lineTo(u * view.w, (b.y + wave + b.thick * rays) * view.h);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, b.y * view.h, 0, (b.y + b.thick) * view.h);
    grad.addColorStop(0, `rgba(${b.color},${b.alpha})`);
    grad.addColorStop(1, `rgba(${b.color},0)`);
    ctx.fillStyle = grad;
    ctx.fill();
  }
}

export function drawStormWall(ctx, view, stormLeft, time) {
  // The blizzard front: a ragged white wall whose height grows as time dies.
  const urgency = Math.max(0, 1 - stormLeft / 360);
  if (urgency < 0.25) return;
  const baseY = view.h * (0.72 - urgency * 0.34);
  ctx.beginPath();
  ctx.moveTo(0, view.h);
  for (let x = 0; x <= view.w; x += 26) {
    const n = Math.sin(x * 0.013 + time * 2.1) * 16 + Math.sin(x * 0.047 - time * 3.3) * 9;
    ctx.lineTo(x, baseY + n);
  }
  ctx.lineTo(view.w, view.h);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, baseY - 40, 0, view.h);
  grad.addColorStop(0, `rgba(220,236,248,${0.12 + urgency * 0.3})`);
  grad.addColorStop(1, `rgba(200,224,242,${0.3 + urgency * 0.45})`);
  ctx.fillStyle = grad;
  ctx.fill();
}

export function drawSnowfall(ctx, view, speed, time, intensity = 1) {
  const rng = seededRandom(9001);
  ctx.fillStyle = 'rgba(240,248,255,0.85)';
  const count = Math.floor(90 * intensity);
  for (let i = 0; i < count; i++) {
    const bx = rng(), by = rng(), bs = rng();
    const x = (((bx + time * (0.03 + bs * 0.05) + speed * 0.0004) % 1) + 1) % 1;
    const y = (((by + time * (0.12 + bs * 0.22)) % 1) + 1) % 1;
    const r = 0.8 + bs * 2.2;
    ctx.globalAlpha = 0.35 + bs * 0.6;
    ctx.beginPath(); ctx.arc(x * view.w, y * view.h, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawLowClouds(ctx, cam, basis, view, project, plane, time) {
  // Icing cloud deck: soft billboards in the 90-170 m band over the fjord.
  const rng = seededRandom(31337);
  const puffs = [];
  for (let i = 0; i < 60; i++) {
    const x = (rng() - 0.5) * 1500, z = -700 + rng() * 4200, y = 95 + rng() * 80;
    if (z - plane.z < -200 || z - plane.z > 2800) continue;
    puffs.push({ x, y, z, s: 90 + rng() * 160 });
  }
  puffs.sort((a, b) => b.z - a.z);
  for (const p of puffs) {
    const c = project(cam, basis, view, p.x + Math.sin(time * 0.05 + p.z) * 12, p.y, p.z);
    if (!c) continue;
    const r = p.s * c.scale;
    if (r < 6) continue;
    const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
    g.addColorStop(0, 'rgba(196,220,238,0.34)');
    g.addColorStop(1, 'rgba(196,220,238,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, r, r * 0.42, 0, 0, 7); ctx.fill();
  }
}
