// Arctic night sky: deep-dark gradient, stars, moon, and bold aurora
// curtains — green ribbons with violet fringes and vertical rays — plus
// the storm wall that eats the horizon as the countdown runs down.
import { seededRandom } from './projection3d.js';

export function drawArcticSky(ctx, view, plane, time, darkness = 0) {
  // darkness 0..1: the cover and the flare run fly in near-full night so
  // the aurora owns the sky; even the default sky is properly dark.
  const g = ctx.createLinearGradient(0, 0, 0, view.h * 0.78);
  g.addColorStop(0, darkness > 0.5 ? '#02081a' : '#051430');
  g.addColorStop(0.5, darkness > 0.5 ? '#061e33' : '#0a2a4a');
  g.addColorStop(1, darkness > 0.5 ? '#0d3850' : '#17486b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
  drawStars(ctx, view, plane.heading);
  drawMoon(ctx, view, plane.heading);
  drawAuroraBands(ctx, view, plane.heading, time, darkness);
}

function drawStars(ctx, view, heading) {
  const rng = seededRandom(42);
  for (let i = 0; i < 320; i++) {
    const baseX = rng(), y = rng() * 0.55, s = rng();
    const x = (((baseX - heading / (Math.PI * 2)) % 1) + 1) % 1;
    ctx.fillStyle = `rgba(230,244,255,${0.4 + s * 0.6})`;
    const r = s > 0.92 ? 2.2 : 1.2;
    ctx.fillRect(x * view.w, y * view.h, r, r);
  }
}

function drawMoon(ctx, view, heading) {
  const x = view.w * (0.70 - heading * 0.10), y = view.h * 0.12, r = view.h * 0.04;
  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 4);
  glow.addColorStop(0, 'rgba(220,238,255,0.45)'); glow.addColorStop(1, 'rgba(220,238,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 7); ctx.fill();
  ctx.fillStyle = '#eef6ff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(160,185,210,0.55)';
  ctx.beginPath(); ctx.arc(x - r * 0.3, y + r * 0.15, r * 0.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.3, r * 0.14, 0, 7); ctx.fill();
}

export function drawAuroraBands(ctx, view, heading, time, darkness = 0) {
  const boost = 1 + darkness * 0.35;
  const bands = [
    // main green curtain: thick, bright, the hero of the cover
    { y: 0.05, amp: 0.045, color: '46,255,150', core: '170,255,205', alpha: 0.50, speed: 0.16, thick: 0.17 },
    { y: 0.16, amp: 0.05, color: '40,230,205', core: '150,255,240', alpha: 0.38, speed: -0.11, thick: 0.15 },
    // violet fringe riding above the green
    { y: 0.015, amp: 0.035, color: '178,120,255', core: '220,180,255', alpha: 0.42, speed: 0.08, thick: 0.11 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of bands) {
    const steps = 64;
    const top = [], bot = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const wave = Math.sin(u * 5.2 + time * b.speed * 6 + heading * 2) * b.amp
                 + Math.sin(u * 12.5 - time * b.speed * 9) * b.amp * 0.35;
      const rays = 0.93 + 0.07 * Math.sin(u * 64 + time * 1.6);
      top.push([u * view.w, (b.y + wave) * view.h]);
      bot.push([u * view.w, (b.y + wave + b.thick * rays) * view.h]);
    }
    // soft outer glow pass, then the bright curtain, then a hot core line
    for (const [grow, alphaMul] of [[0.05, 0.35], [0, 1]]) {
      ctx.beginPath();
      top.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y - grow * view.h) : ctx.lineTo(x, y - grow * view.h)));
      for (let i = steps; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1] + grow * view.h);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, b.y * view.h, 0, (b.y + b.thick) * view.h);
      grad.addColorStop(0, `rgba(${b.color},${Math.min(0.95, b.alpha * boost) * alphaMul})`);
      grad.addColorStop(0.35, `rgba(${b.color},${Math.min(0.9, b.alpha * 0.8 * boost) * alphaMul})`);
      grad.addColorStop(1, `rgba(${b.color},0)`);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    // vertical ray striations hanging from the curtain's lower edge
    ctx.lineWidth = Math.max(2, view.w * 0.0022);
    for (let i = 2; i < steps; i += 3) {
      const [x, yTop] = top[i];
      const yBot = bot[i][1];
      const rayGrad = ctx.createLinearGradient(0, yTop, 0, yBot);
      rayGrad.addColorStop(0, `rgba(${b.core},${0.17 * boost})`);
      rayGrad.addColorStop(1, `rgba(${b.color},0)`);
      ctx.strokeStyle = rayGrad;
      ctx.beginPath(); ctx.moveTo(x, yTop + 2); ctx.lineTo(x + view.w * 0.004, yBot); ctx.stroke();
    }
    // bright lower rim — the sharp edge real aurora curtains have
    ctx.beginPath();
    bot.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.strokeStyle = `rgba(${b.core},${Math.min(0.8, 0.42 * boost)})`;
    ctx.lineWidth = Math.max(1.8, view.h * 0.0026);
    ctx.shadowColor = `rgba(${b.color},0.95)`;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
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
    g.addColorStop(0, 'rgba(196,220,238,0.30)');
    g.addColorStop(1, 'rgba(196,220,238,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, r, r * 0.42, 0, 0, 7); ctx.fill();
  }
}
