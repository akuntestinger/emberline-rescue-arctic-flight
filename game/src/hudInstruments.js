// HUD and lit instruments: giant altitude / speed / heading readouts,
// a compass strip, fuel-hull-storm bars, and a four-gauge panel with
// ICE and FUEL warning lamps. Built to stay readable shrunk to a thumbnail.
import { currentTarget } from './gameState.js';
import { objectiveText } from './missions.js';

const CYAN = '#54f0ff', AMBER = '#ffb020', PANEL = 'rgba(6,20,36,0.72)';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(84,240,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}

function bigReadout(ctx, x, y, label, value, unit, align = 'left') {
  ctx.textAlign = align;
  ctx.fillStyle = CYAN;
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 46px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(84,240,255,0.8)'; ctx.shadowBlur = 12;
  ctx.fillText(value, x, y + 46);
  ctx.shadowBlur = 0;
  ctx.fillStyle = CYAN;
  ctx.font = '700 16px system-ui, sans-serif';
  const w = ctx.measureText(value).width;
  ctx.fillText(unit, align === 'left' ? x + w + 8 : x - w - 8, y + 46);
  ctx.textAlign = 'left';
}

export function drawAltitudeSpeedHeading(ctx, view, state) {
  const p = state.plane;
  const altFt = Math.max(0, Math.round(p.y * 3.28));
  const spdKt = Math.round(p.speed * 1.94);
  const hdg = Math.round(((p.heading * 180 / Math.PI) % 360 + 360) % 360);
  panel(ctx, 18, 16, 252, 96);
  bigReadout(ctx, 36, 44, 'ALTITUDE', String(altFt), 'ft');
  panel(ctx, view.w - 270, 16, 252, 96);
  bigReadout(ctx, view.w - 252, 44, 'AIRSPEED', String(spdKt), 'kt');
  drawCompassStrip(ctx, view, hdg, state);
  drawVerticalSpeed(ctx, view, p.vy);
}

function drawCompassStrip(ctx, view, hdg, state) {
  const w = Math.min(460, view.w * 0.4), x = view.w / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 74);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 66, 9); ctx.clip();
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let abs = Math.floor((hdg - 70) / 5) * 5; abs <= hdg + 70; abs += 5) {
    const deg = ((abs % 360) + 360) % 360;
    const d = abs - hdg;
    const px = view.w / 2 + d * (w / 130);
    if (deg % 45 === 0) {
      if (px < x + 24 || px > x + w - 24) continue;
      ctx.fillStyle = deg === 0 ? AMBER : '#ffffff';
      ctx.fillText(names[deg], px, y + 34);
    } else if (deg % 15 === 0) {
      ctx.fillStyle = CYAN;
      ctx.fillRect(px - 1.5, y + 40, 3, 14);
    } else {
      ctx.fillStyle = 'rgba(84,240,255,0.5)';
      ctx.fillRect(px - 1, y + 46, 2, 8);
    }
  }
  // target bearing diamond
  const t = currentTarget(state), p = state.plane;
  const bearing = Math.atan2(t.x - p.x, t.z - p.z) * 180 / Math.PI;
  let rel = ((bearing - hdg + 540) % 360) - 180;
  rel = Math.max(-62, Math.min(62, rel));
  const tx = view.w / 2 + rel * (w / 130);
  ctx.fillStyle = '#3dff9e';
  ctx.beginPath();
  ctx.moveTo(tx, y + 52); ctx.lineTo(tx + 9, y + 62); ctx.lineTo(tx, y + 72); ctx.lineTo(tx - 9, y + 62);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(view.w / 2 - 10, y + 2); ctx.lineTo(view.w / 2 + 10, y + 2); ctx.lineTo(view.w / 2, y + 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, view.w / 2, y + 108);
  ctx.textAlign = 'left';
}

function drawVerticalSpeed(ctx, view, vy) {
  const x = 18, y = 128, w = 252, h = 34;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = CYAN; ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('VERT SPEED', x + 14, y + 22);
  const fpm = Math.round(vy * 197);
  ctx.fillStyle = vy < -7 ? '#ff5a4a' : '#ffffff';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${fpm > 0 ? '+' : ''}${fpm} fpm`, x + w - 12, y + 23);
  ctx.textAlign = 'left';
}

export function drawStatusBars(ctx, view, state) {
  const x = view.w - 270, y = 128, w = 252;
  panel(ctx, x, y, w, 150);
  bar(ctx, x + 16, y + 16, w - 32, 'FUEL', state.fuel, state.fuel < 25 ? AMBER : '#3dff9e');
  bar(ctx, x + 16, y + 52, w - 32, 'HULL', state.hull, state.hull < 35 ? '#ff5a4a' : CYAN);
  const stormPct = Math.max(0, state.stormLeft / 360 * 100);
  bar(ctx, x + 16, y + 88, w - 32, 'STORM', stormPct, stormPct < 30 ? '#ff5a4a' : '#a78bfa',
      `${Math.floor(state.stormLeft / 60)}:${String(Math.floor(state.stormLeft % 60)).padStart(2, '0')}`);
  // wind readout under the bars
  ctx.fillStyle = CYAN; ctx.font = '700 15px system-ui, sans-serif';
  const windKt = Math.round((state.wind.x + state.wind.gust) * 1.94);
  ctx.fillStyle = '#ffffff'; ctx.fillText(`WIND ${windKt >= 0 ? '→' : '←'} ${Math.abs(windKt)} kt   SCORE ${state.score}`, x + 16, y + 140);
}

function bar(ctx, x, y, w, label, pct, color, valueText) {
  ctx.fillStyle = CYAN; ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(label, x, y + 4);
  const bx = x + 62, bw = w - 62 - 44;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(bx, y - 8, bw, 15, 7); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(bx, y - 8, Math.max(6, bw * Math.max(0, Math.min(100, pct)) / 100), 15, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(valueText || `${Math.round(pct)}%`, bx + bw + 7, y + 4);
}

export function drawObjectiveBanner(ctx, view, state) {
  const text = objectiveText(state);
  ctx.font = '800 27px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 56;
  const x = view.w / 2 - w / 2, y = 142;
  panel(ctx, x, y, w, 50);
  ctx.fillStyle = '#3dff9e';
  ctx.beginPath(); ctx.arc(x + 26, y + 25, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(text, view.w / 2 + 14, y + 35);
  ctx.textAlign = 'left';
  // stage pips
  for (let i = 0; i < 3; i++) {
    const px = view.w / 2 - 44 + i * 44, py = y + 72;
    ctx.fillStyle = i < state.stage ? '#3dff9e' : i === state.stage ? AMBER : 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.arc(px, py, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#071426'; ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), px, py + 4);
    ctx.textAlign = 'left';
  }
}

export function drawLitGauges(ctx, view, state, time) {
  const p = state.plane;
  const w = Math.min(760, view.w * 0.72), h = 118;
  const x = view.w / 2 - w / 2, y = view.h - h - 12;
  // cockpit coaming
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#1b2c3e'); g.addColorStop(1, '#0a1624');
  ctx.fillStyle = g;
  ctx.strokeStyle = 'rgba(84,240,255,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath(); ctx.roundRect(x + 8, y + 6, w - 16, 14, 7); ctx.fill();

  const gy = y + h / 2 + 2, r = 42;
  const slots = [x + w * 0.14, x + w * 0.36, x + w * 0.58, x + w * 0.80];
  gauge(ctx, slots[0], gy, r, 'SPEED', p.speed / 120, `${Math.round(p.speed * 1.94)}`);
  gauge(ctx, slots[1], gy, r, 'ALT', Math.min(1, p.y / 500), `${Math.round(p.y * 3.28)}`);
  drawArtificialHorizon(ctx, slots[2], gy, r, p);
  gauge(ctx, slots[3], gy, r, 'FUEL', state.fuel / 100, `${Math.round(state.fuel)}%`,
        state.fuel < 25 ? AMBER : CYAN);
  // throttle lever
  const tx = x + w * 0.925;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(tx - 5, gy - 40, 10, 80, 5); ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(tx, gy + 40 - p.throttle * 80, 11, 0, 7); ctx.fill();
  ctx.fillStyle = CYAN; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('THR', tx, gy + 54);
  ctx.textAlign = 'left';
  drawWarningLamps(ctx, x, y, w, state, time);
}

function gauge(ctx, cx, cy, r, label, frac, value, color = CYAN) {
  ctx.fillStyle = '#0d1d2e';
  ctx.strokeStyle = 'rgba(160,200,225,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = i >= 8 ? '#ff5a4a' : 'rgba(220,240,255,0.75)';
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 4;
  ctx.shadowColor = color; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12)); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
  ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = CYAN; ctx.fillText(label, cx, cy + r * 0.62);
  ctx.font = '800 15px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText(value, cx, cy - r * 0.34);
  ctx.textAlign = 'left';
}

function drawArtificialHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.8);
  const pitchPx = plane.pitch * r * 1.4;
  ctx.fillStyle = '#2a7ab8'; ctx.fillRect(-r, -r + pitchPx, r * 2, r - pitchPx);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-r, pitchPx, r * 2, r);
  ctx.fillStyle = '#eaf4ff'; ctx.fillRect(-r, pitchPx - 2, r * 2, 4);
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,200,225,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy); ctx.lineTo(cx - r * 0.16, cy);
  ctx.lineTo(cx, cy + r * 0.16); ctx.lineTo(cx + r * 0.16, cy); ctx.lineTo(cx + r * 0.55, cy);
  ctx.stroke();
  ctx.fillStyle = CYAN; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HORIZON', cx, cy + r * 0.62);
  ctx.textAlign = 'left';
}

function drawWarningLamps(ctx, x, y, w, state, time) {
  const lamps = [
    { label: 'ICE', on: state.icing > 32, color: AMBER },
    { label: 'FUEL', on: state.fuel < 25, color: AMBER },
    { label: 'STALL', on: state.plane.speed < 40, color: '#ff5a4a' },
    { label: 'FLAPS', on: state.plane.flaps, color: '#3dff9e' },
  ];
  lamps.forEach((lamp, i) => {
    const lx = x + 26 + i * 86, ly = y - 34;
    const lit = lamp.on && (lamp.label !== 'STALL' || (time % 0.8) < 0.5);
    ctx.fillStyle = lit ? lamp.color : 'rgba(16,34,52,0.85)';
    ctx.strokeStyle = lit ? '#ffffff' : 'rgba(120,160,190,0.5)';
    ctx.lineWidth = 2;
    if (lit) { ctx.shadowColor = lamp.color; ctx.shadowBlur = 16; }
    ctx.beginPath(); ctx.roundRect(lx, ly, 76, 26, 7); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = lit ? '#14100a' : 'rgba(170,200,220,0.75)';
    ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(lamp.label, lx + 38, ly + 18);
    ctx.textAlign = 'left';
  });
}

export function drawBanners(ctx, view, state) {
  const b = state.banners[state.banners.length - 1];
  if (!b || state.time > b.until) return;
  const age = state.time - b.born;
  const alpha = Math.min(1, age * 4, (b.until - state.time) * 2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(61,255,158,0.9)'; ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(b.text, view.w / 2, view.h * 0.30);
  ctx.shadowBlur = 0;
  if (b.sub) {
    ctx.font = '700 23px system-ui, sans-serif';
    ctx.fillStyle = CYAN;
    ctx.fillText(b.sub, view.w / 2, view.h * 0.30 + 38);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawTargetMarker(ctx, view, screenPos, label, distM) {
  if (!screenPos) return;
  const x = Math.max(70, Math.min(view.w - 70, screenPos.x));
  const y = Math.max(150, Math.min(view.h - 260, screenPos.y));
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = '#3dff9e'; ctx.lineWidth = 2;
  ctx.font = '800 19px system-ui, sans-serif';
  const text = `${label} · ${Math.round(distM)} m`;
  const w = ctx.measureText(text).width + 30;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - 64, w, 34, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.fillText(text, x, y - 41);
  ctx.textAlign = 'left';
}
