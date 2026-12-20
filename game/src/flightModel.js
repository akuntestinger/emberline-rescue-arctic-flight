// Flight model: throttle, bank and pitch with airspeed-scaled authority,
// stall, icing lift loss, crosswind gusts and terrain collision.
import { terrainHeight } from './worldFjord.js';
import { loseGame, showBanner } from './gameState.js';

export const STALL_SPEED = 34;

export function updateThrottle(state, input, dt) {
  const p = state.plane;
  if (input.throttleUp) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (input.throttleDown) p.throttle = Math.max(0, p.throttle - dt * 0.55);
  if (state.fuel <= 0) p.throttle = 0;
}

export function updateBankAndPitch(state, input, dt) {
  const p = state.plane;
  const authority = Math.min(1.25, 0.45 + p.speed / 70); // answers at every speed
  const targetRoll = clamp(input.roll, -1, 1) * 0.95;
  const targetPitch = clamp(input.pitch, -1, 1) * 0.42;
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.4 * authority);
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 2.6 * authority);
  p.heading += Math.sin(p.roll) * dt * (0.55 + p.speed / 160);
}

export function checkStall(state) {
  const p = state.plane;
  const bankLoad = 1 + Math.abs(Math.sin(p.roll)) * 0.55;
  const iceLoad = 1 + state.icing * 0.004;
  return p.speed < STALL_SPEED * bankLoad * iceLoad * (p.flaps ? 0.82 : 1);
}

export function applyWindGusts(state, dt) {
  const t = state.time;
  state.wind.gust = Math.sin(t * 0.7) * 4 + Math.sin(t * 1.9 + 2) * 2.4;
  state.plane.x += (state.wind.x + state.wind.gust) * dt * 0.55;
  if (Math.abs(state.wind.gust) > 5.2) state.shake = Math.max(state.shake, 0.25);
}

export function updateFlight(state, input, dt) {
  const p = state.plane;
  updateThrottle(state, input, dt);
  updateBankAndPitch(state, input, dt);
  applyWindGusts(state, dt);

  // airspeed: thrust vs drag vs gravity along the flight path
  const thrust = p.throttle * 46;
  const drag = (p.speed - 26) * 0.52 + (p.flaps ? 7 : 0) + state.icing * 0.05;
  p.speed += (thrust - drag - Math.sin(p.pitch) * 30) * dt;
  p.speed = clamp(p.speed, 12, 118);

  const stalled = checkStall(state);
  const liftLoss = state.icing * 0.16;
  p.vy = Math.sin(p.pitch) * p.speed - (stalled ? 15 : 0) - liftLoss - (p.speed < 40 ? (40 - p.speed) * 0.22 : 0);
  if (stalled && state.time - (state.lastStallWarn || 0) > 4) {
    state.lastStallWarn = state.time;
    showBanner(state, 'STALL', 'nose down — add throttle', 1.6);
    state.shake = Math.max(state.shake, 0.5);
  }

  p.x += Math.sin(p.heading) * p.speed * dt;
  p.z += Math.cos(p.heading) * p.speed * dt;
  p.y += p.vy * dt;
  p.y = Math.min(p.y, 640);
  // fjord walls funnel you back: soft push away from the far mountains
  if (Math.abs(p.x) > 1500) p.x = Math.sign(p.x) * 1500;

  // fuel burns with throttle; full power the whole way will not reach stage 3
  state.fuel = Math.max(0, state.fuel - dt * (0.10 + p.throttle * 0.34));
  // icing builds in the low cloud band, sheds in clear air below/above
  const inCloud = p.y > 92 && p.y < 150;
  state.icing = clamp(state.icing + dt * (inCloud ? 3.1 : -3.8), 0, 100);
  if (state.icing > 86) {
    state.hull -= dt * 2.2;
    if (state.hull <= 0) loseGame(state, 'ICING — WING LIFT LOST');
  }
  state.stormLeft -= dt;
  if (state.stormLeft <= 0) loseGame(state, 'THE STORM ARRIVED FIRST');
  if (state.fuel <= 0 && p.y > terrainHeight(p.x, p.z) + 26) {
    // dead-stick glide: you may still make the runway, but the clock is cruel
    if (!state.fuelWarned) { state.fuelWarned = true; showBanner(state, 'FUEL EMPTY', 'glide for the ice runway', 3); }
  }
  checkTerrainCollision(state);
  return { stalled };
}

function checkTerrainCollision(state) {
  const p = state.plane;
  const ground = terrainHeight(p.x, p.z);
  if (p.y > ground + 7) { p.grounded = false; return; }
  // touching down is judged in missions.js on the runway; anywhere else hurts
  const onRunway = Math.abs(p.x) < 60 && p.z > 2320 && p.z < 3240;
  if (!onRunway && p.vy < -6) {
    state.hull -= Math.min(70, (-p.vy - 4) * 4.5);
    state.flash = 1; state.shake = 1;
    showBanner(state, 'ICE IMPACT', `hull ${Math.max(0, Math.round(state.hull))}%`, 2.2);
    p.y = ground + 26; p.vy = Math.abs(p.vy) * 0.3; p.pitch = Math.max(p.pitch, 0.12);
    if (state.hull <= 0) loseGame(state, 'HULL FAILURE — ICE IMPACT');
  } else if (!onRunway) {
    p.y = ground + 7;
    p.speed *= 0.985;
    if (p.speed < 20) loseGame(state, 'DOWN ON THE ICE — TOO FAR FROM HELP');
  }
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
