// The rescue plane, drawn large in chase view: twin props, ski gear,
// red-orange rescue livery, lit cockpit, nav lights and a searchlight
// cone raking the ice ahead. It is always in frame while you fly.

export function drawRescuePlane(ctx, view, plane, time, opts = {}) {
  const cx = view.w * 0.5 + (opts.offsetX || 0);
  const cy = view.h * 0.60 + (opts.offsetY || 0);
  const S = view.h * 0.30; // half wingspan in px — plane fills ~30% of frame width
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.72);
  const bob = Math.sin(time * 2.3) * S * 0.008;
  ctx.translate(0, bob);
  const pitchSquash = 1 - Math.abs(plane.pitch) * 0.35;
  ctx.scale(1, pitchSquash);

  drawSearchlightCone(ctx, S, plane);
  drawWing(ctx, S, plane, time);
  drawTail(ctx, S);
  drawFuselage(ctx, S, plane);
  drawCockpitGlass(ctx, S);
  drawEngineNacelles(ctx, S, plane, time);
  drawSkiGear(ctx, S);
  drawNavLights(ctx, S, time);
  ctx.restore();
  return { x: cx, y: cy, span: S * 2 };
}

function poly(ctx, pts, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

function drawWing(ctx, S, plane, time) {
  // high wing with dihedral, white tips, red-orange rescue paint
  const droop = S * 0.10;
  poly(ctx, [[-S, -droop], [-S * 0.16, -S * 0.20], [S * 0.16, -S * 0.20], [S, -droop],
             [S * 0.97, S * 0.015], [S * 0.14, -S * 0.055], [-S * 0.14, -S * 0.055], [-S * 0.97, S * 0.015]],
       '#e8481f', '#8f2410');
  // white tip bands + aileron lines
  poly(ctx, [[-S, -droop], [-S * 0.82, -S * 0.135], [-S * 0.82, -S * 0.02], [-S * 0.97, S * 0.015]], '#f6fbff');
  poly(ctx, [[S, -droop], [S * 0.82, -S * 0.135], [S * 0.82, -S * 0.02], [S * 0.97, S * 0.015]], '#f6fbff');
  ctx.strokeStyle = 'rgba(90,20,8,0.55)'; ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * S * 0.55, -S * 0.155); ctx.lineTo(s * S * 0.55, -S * 0.035);
    ctx.moveTo(s * S * 0.30, -S * 0.185); ctx.lineTo(s * S * 0.30, -S * 0.055);
    ctx.stroke();
  }
  // rescue cross on each wing
  for (const s of [-1, 1]) {
    const x = s * S * 0.68, y = -S * 0.085, r = S * 0.045;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#d92b1c';
    ctx.fillRect(x - r * 0.32, y - r, r * 0.64, r * 2);
    ctx.fillRect(x - r, y - r * 0.32, r * 2, r * 0.64);
  }
}

function drawTail(ctx, S) {
  // tailplane + tall fin with white stripe, seen from behind-above
  poly(ctx, [[-S * 0.34, S * 0.30], [S * 0.34, S * 0.30], [S * 0.30, S * 0.385], [-S * 0.30, S * 0.385]], '#e8481f', '#8f2410');
  poly(ctx, [[-S * 0.045, S * 0.34], [S * 0.045, S * 0.34], [S * 0.03, -S * 0.02], [-S * 0.03, -S * 0.02]], '#f05224', '#8f2410');
  poly(ctx, [[-S * 0.038, S * 0.10], [S * 0.038, S * 0.10], [S * 0.033, S * 0.02], [-S * 0.033, S * 0.02]], '#f6fbff');
}

function drawFuselage(ctx, S, plane) {
  const g = ctx.createLinearGradient(-S * 0.17, 0, S * 0.17, 0);
  g.addColorStop(0, '#b93312'); g.addColorStop(0.38, '#ff6a33');
  g.addColorStop(0.62, '#ff7d42'); g.addColorStop(1, '#a82c0e');
  ctx.beginPath();
  ctx.moveTo(0, -S * 0.34);                                  // nose top
  ctx.bezierCurveTo(S * 0.16, -S * 0.30, S * 0.185, -S * 0.08, S * 0.165, S * 0.14);
  ctx.bezierCurveTo(S * 0.15, S * 0.30, S * 0.07, S * 0.42, 0, S * 0.44);   // tail cone
  ctx.bezierCurveTo(-S * 0.07, S * 0.42, -S * 0.15, S * 0.30, -S * 0.165, S * 0.14);
  ctx.bezierCurveTo(-S * 0.185, -S * 0.08, -S * 0.16, -S * 0.30, 0, -S * 0.34);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#7e1f0a'; ctx.lineWidth = 2.5; ctx.stroke();
  // white cheatline + cabin windows glowing warm
  ctx.fillStyle = '#f6fbff';
  ctx.beginPath();
  ctx.moveTo(-S * 0.168, S * 0.10); ctx.lineTo(S * 0.168, S * 0.10);
  ctx.lineTo(S * 0.155, S * 0.165); ctx.lineTo(-S * 0.155, S * 0.165);
  ctx.closePath(); ctx.fill();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * S * (0.115 + i * 0.012), y = -S * 0.02 + i * S * 0.085;
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.ellipse(x, y, S * 0.026, S * 0.034, s * 0.2, 0, 7); ctx.fill();
      ctx.strokeStyle = '#7e1f0a'; ctx.lineWidth = 1.6; ctx.stroke();
    }
  }
  // exhaust shimmer
  ctx.fillStyle = 'rgba(200,220,235,0.20)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * S * 0.20, S * 0.30, S * 0.05, S * 0.13, s * 0.25, 0, 7);
    ctx.fill();
  }
}

function drawCockpitGlass(ctx, S) {
  const g = ctx.createLinearGradient(0, -S * 0.34, 0, -S * 0.10);
  g.addColorStop(0, '#bfe9ff'); g.addColorStop(0.5, '#3d7ea6'); g.addColorStop(1, '#173d57');
  ctx.beginPath();
  ctx.moveTo(-S * 0.105, -S * 0.12);
  ctx.bezierCurveTo(-S * 0.11, -S * 0.28, -S * 0.05, -S * 0.335, 0, -S * 0.335);
  ctx.bezierCurveTo(S * 0.05, -S * 0.335, S * 0.11, -S * 0.28, S * 0.105, -S * 0.12);
  ctx.bezierCurveTo(S * 0.05, -S * 0.085, -S * 0.05, -S * 0.085, -S * 0.105, -S * 0.12);
  ctx.closePath();
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#5e1808'; ctx.lineWidth = 2.5; ctx.stroke();
  // pilot silhouette + instrument glow inside the glass
  ctx.fillStyle = 'rgba(10,24,38,0.85)';
  ctx.beginPath(); ctx.arc(-S * 0.038, -S * 0.20, S * 0.032, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(S * 0.038, -S * 0.20, S * 0.032, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(84,240,255,0.75)';
  ctx.fillRect(-S * 0.075, -S * 0.145, S * 0.15, S * 0.02);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-S * 0.07, -S * 0.30); ctx.lineTo(-S * 0.015, -S * 0.16); ctx.stroke();
}

function drawEngineNacelles(ctx, S, plane, time) {
  for (const s of [-1, 1]) {
    const x = s * S * 0.42, y = -S * 0.115;
    // nacelle body
    const g = ctx.createLinearGradient(x - S * 0.07, y, x + S * 0.07, y);
    g.addColorStop(0, '#a82c0e'); g.addColorStop(0.5, '#ff6a33'); g.addColorStop(1, '#8f2410');
    ctx.beginPath();
    ctx.ellipse(x, y + S * 0.03, S * 0.068, S * 0.16, 0, 0, 7);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#7e1f0a'; ctx.lineWidth = 2; ctx.stroke();
    drawSpinningPropeller(ctx, x, y - S * 0.135, S * 0.30, plane.throttle, time + s);
  }
}

export function drawSpinningPropeller(ctx, x, y, radius, throttle, time) {
  // translucent blur disc + two blade ghosts + spinner
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.94);
  const disc = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius);
  disc.addColorStop(0, 'rgba(220,235,245,0.05)');
  disc.addColorStop(0.8, `rgba(220,235,245,${0.10 + throttle * 0.13})`);
  disc.addColorStop(1, 'rgba(220,235,245,0.02)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, 7); ctx.fill();
  ctx.strokeStyle = `rgba(235,246,255,${0.35 + throttle * 0.3})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, 7); ctx.stroke();
  const a = time * (14 + throttle * 30);
  ctx.fillStyle = 'rgba(28,36,46,0.55)';
  for (const off of [0, Math.PI]) {
    ctx.save(); ctx.rotate(a + off);
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.55, radius * 0.085, radius * 0.5, 0, 0, 7);
    ctx.fill(); ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#f6fbff';
  ctx.beginPath(); ctx.arc(x, y, radius * 0.13, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7e1f0a'; ctx.lineWidth = 2; ctx.stroke();
}

function drawSkiGear(ctx, S) {
  ctx.strokeStyle = '#2b3844'; ctx.lineWidth = Math.max(3, S * 0.018);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * S * 0.10, S * 0.24); ctx.lineTo(s * S * 0.20, S * 0.47);
    ctx.moveTo(s * S * 0.16, S * 0.30); ctx.lineTo(s * S * 0.20, S * 0.47);
    ctx.stroke();
    // ski with upturned tip
    poly(ctx, [[s * S * 0.20 - S * 0.035, S * 0.50], [s * S * 0.20 + S * 0.035, S * 0.50],
               [s * S * 0.20 + S * 0.035, S * 0.40], [s * S * 0.20, S * 0.345], [s * S * 0.20 - S * 0.035, S * 0.40]],
         '#dfeaf2', '#5d7484');
  }
}

function drawNavLights(ctx, S, time) {
  const blink = (time % 1.2) < 0.14;
  const lights = [
    { x: -S * 0.99, y: -S * 0.055, c: '#ff3040' },  // port red
    { x: S * 0.99, y: -S * 0.055, c: '#2aff7a' },   // starboard green
    { x: 0, y: S * 0.44, c: '#ffffff' },            // tail white
  ];
  for (const l of lights) {
    const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, S * 0.09);
    g.addColorStop(0, l.c); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = blink && l.c === '#ffffff' ? 1 : 0.85;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(l.x, l.y, S * 0.09, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = l.c;
    ctx.beginPath(); ctx.arc(l.x, l.y, Math.max(2.5, S * 0.016), 0, 7); ctx.fill();
  }
  if (blink) { // red anti-collision beacon on the fin
    ctx.fillStyle = '#ff3040';
    ctx.beginPath(); ctx.arc(0, -S * 0.01, Math.max(3, S * 0.02), 0, 7); ctx.fill();
  }
}

export function drawSearchlightCone(ctx, S, plane) {
  // twin beams raking forward-down from the wing roots (screen space)
  for (const s of [-1, 1]) {
    const x0 = s * S * 0.30, y0 = -S * 0.10;
    const grad = ctx.createLinearGradient(x0, y0, s * S * 0.55, -S * 2.6);
    grad.addColorStop(0, 'rgba(255,246,200,0.15)');
    grad.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(s * S * 0.30 - S * 0.42, -S * 2.0);
    ctx.lineTo(s * S * 0.30 + S * 0.58, -S * 2.0);
    ctx.closePath(); ctx.fill();
  }
}

export function drawPlaneShadow(ctx, cam, basis, view, project, plane, groundY) {
  const p = project(cam, basis, view, plane.x + 14, groundY + 1.5, plane.z + 10);
  if (!p) return;
  const alt = Math.max(0, plane.y - groundY);
  const r = Math.max(6, p.scale * 26 * (1 + alt / 260));
  ctx.fillStyle = `rgba(6,24,40,${Math.max(0.08, 0.42 - alt / 700)})`;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, 7); ctx.fill();
}
