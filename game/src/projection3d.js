// Software 3D projection for the frozen fjord: a chase camera with its own
// perspective divide and painter's-algorithm polygon sorting. No engine,
// no library — every vertex of terrain, ship and runway passes through here.

export function createChaseCamera(plane) {
  const back = 50, up = 11;
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  return {
    x: plane.x - fx * back,
    y: plane.y + up - Math.sin(plane.pitch) * back * 0.55,
    z: plane.z - fz * back,
    heading: plane.heading,
    pitch: plane.pitch * 0.62 - 0.055,
    roll: plane.roll * 0.38,
  };
}

export function cameraBasis(cam) {
  const sh = Math.sin(cam.heading), ch = Math.cos(cam.heading);
  const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
  return {
    right: { x: ch, y: 0, z: -sh },
    up: { x: -sh * sp, y: cp, z: -ch * sp },
    fwd: { x: sh * cp, y: sp, z: ch * cp },
  };
}

export function projectPoint(cam, basis, view, px, py, pz) {
  const dx = px - cam.x, dy = py - cam.y, dz = pz - cam.z;
  const cx = dx * basis.right.x + dy * basis.right.y + dz * basis.right.z;
  const cy = dx * basis.up.x + dy * basis.up.y + dz * basis.up.z;
  const cz = dx * basis.fwd.x + dy * basis.fwd.y + dz * basis.fwd.z;
  if (cz < 3) return null;
  const f = view.h * 0.92;
  let sx = view.w / 2 + (cx / cz) * f;
  let sy = view.h / 2 - (cy / cz) * f;
  if (cam.roll) {
    const ox = sx - view.w / 2, oy = sy - view.h / 2;
    const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
    sx = view.w / 2 + ox * cr - oy * sr;
    sy = view.h / 2 + ox * sr + oy * cr;
  }
  return { x: sx, y: sy, depth: cz, scale: f / cz };
}

export function drawPolygon(ctx, pts, fill, stroke) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
}

export function sortPolygonsByDepth(polys) {
  polys.sort((a, b) => b.depth - a.depth);
  return polys;
}

export function shadeColor(hex, mul) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * mul));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * mul));
  const b = Math.min(255, Math.round((n & 255) * mul));
  return `rgb(${r},${g},${b})`;
}

export function fogMix(hex, depth, fogHex = '#16283f') {
  const t = Math.min(0.82, Math.max(0, (depth - 500) / 2600));
  const a = parseInt(hex.slice(1), 16), b = parseInt(fogHex.slice(1), 16);
  const mix = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return `rgb(${mix(16)},${mix(8)},${mix(0)})`;
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
