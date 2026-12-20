// Emberline Rescue — boot, game loop and scene composition.
// One plane. One storm. Three souls waiting on the ice.
import { createChaseCamera, cameraBasis, projectPoint } from './projection3d.js';
import { createGameState, restartGame, currentTarget, WORLD } from './gameState.js';
import { buildIceFjord, buildIceBoundShip, buildLighthouse, buildPineForest, buildLitVillage, buildIceRunway, drawTargetRing, terrainHeight } from './worldFjord.js';
import { drawArcticSky, drawStormWall, drawSnowfall, drawLowClouds } from './skyAurora.js';
import { drawRescuePlane, drawPlaneShadow } from './rescuePlane.js';
import { updateFlight } from './flightModel.js';
import { dropPayload, updateDrops, updateParticles, checkIceLanding, drawDrops, drawDropSight, predictedLanding, objectiveText } from './missions.js';
import { drawAltitudeSpeedHeading, drawStatusBars, drawObjectiveBanner, drawLitGauges, drawBanners, drawTargetMarker } from './hudInstruments.js';
import { createInput, bindKeyboard, bindMouseSteering, pollInput, consumeQueues } from './inputControls.js';
import { createAudioEngine, startAudio, updateAudio, playChime, playThud } from './audioEngine.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: 1280, h: 800 };
const state = createGameState();
const input = createInput();
const audio = createAudioEngine();
let lastBannerCount = 0, lastHull = 100;

export function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth; view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function bootGame() {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  bindKeyboard(input, canvas);
  bindMouseSteering(input, canvas);
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) setupShotPose(shot);
  if (params.get('autotest')) runAutopilotTest();
  requestAnimationFrame(gameLoop);
}

let lastTs = 0;
export function gameLoop(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;
  stepGame(dt);
  renderScene();
  requestAnimationFrame(gameLoop);
}

export function stepGame(dt) {
  if (state.shot) return; // screenshot poses are frozen real renders
  const q = consumeQueues(input);
  if (q.start && state.mode === 'title') { state.mode = 'flying'; startAudio(audio); }
  if (q.restart && state.mode !== 'title') restartGame(state);
  if (q.pause && (state.mode === 'flying' || state.mode === 'paused')) {
    state.mode = state.mode === 'flying' ? 'paused' : 'flying';
  }
  if (state.mode === 'title') { state.time += dt; idleTitleFlight(dt); return; }
  if (state.mode !== 'flying') { state.time += dt; updateParticles(state, dt); return; }
  state.time += dt;
  pollInput(input, state.plane);
  if (q.drop) { dropPayload(state); playChime(audio, [520, 390]); }
  if (q.flap) state.plane.flaps = !state.plane.flaps;
  updateFlight(state, input, dt);
  updateDrops(state, dt);
  updateParticles(state, dt);
  checkIceLanding(state);
  state.shake = Math.max(0, state.shake - dt * 2.4);
  state.flash = Math.max(0, state.flash - dt * 2.2);
  if (state.banners.length > lastBannerCount) {
    lastBannerCount = state.banners.length;
    const b = state.banners[lastBannerCount - 1];
    if (/DELIVERED|LIT|TOUCHDOWN/.test(b.text)) playChime(audio);
  }
  if (state.hull < lastHull - 4) playThud(audio);
  lastHull = state.hull;
  updateAudio(audio, state.plane, state.mode);
  document.getElementById('status').textContent = objectiveText(state);
}

function idleTitleFlight(dt) {
  // gentle autopilot behind the title so the fjord is alive before you start
  const p = state.plane;
  p.heading = Math.sin(state.time * 0.08) * 0.35;
  p.roll = Math.cos(state.time * 0.08) * 0.3;
  p.pitch = Math.sin(state.time * 0.21) * 0.05;
  p.x += Math.sin(p.heading) * p.speed * dt;
  p.z += Math.cos(p.heading) * p.speed * dt;
  if (p.z > 1500) { p.z = -620; p.x = -60; }
}

// Per-shot framing: each dossier screenshot composes differently — the
// cover parks the plane small and left under the aurora with the ship and
// the falling medkit as the story; gameplay keeps the plane large.
const SHOT_FRAMING = {
  cover:   { offsetX: -0.21, offsetY: 0.055, scale: 0.64, darkness: 0.9 },
  drop:    { offsetX: 0.17, offsetY: 0.03, scale: 0.92, darkness: 0.45 },
  flare:   { offsetX: -0.16, offsetY: 0.02, scale: 0.86, darkness: 1 },
  landing: { offsetX: 0.15, offsetY: 0.075, scale: 0.8, darkness: 0.3 },
};

export function renderScene() {
  const p = state.plane;
  const cam = createChaseCamera(p);
  const basis = cameraBasis(cam);
  const framing = SHOT_FRAMING[state.shot] || { offsetX: -0.135, offsetY: 0.015, scale: 1, darkness: 0.35 };
  ctx.save();
  if (state.shake > 0.02) {
    ctx.translate((Math.random() - 0.5) * state.shake * 14, (Math.random() - 0.5) * state.shake * 10);
  }
  drawArcticSky(ctx, view, p, state.time, framing.darkness);
  buildIceFjord(ctx, cam, basis, view, p);
  buildIceRunway(ctx, cam, basis, view, state.time);
  buildLitVillage(ctx, cam, basis, view);
  buildIceBoundShip(ctx, cam, basis, view, state.time);
  buildLighthouse(ctx, cam, basis, view, state.time);
  buildPineForest(ctx, cam, basis, view, p);
  drawLowClouds(ctx, cam, basis, view, projectPoint, p, state.time);

  // target ring + marker (not on the title screen)
  let ringPos = null;
  if (state.mode !== 'title' && state.stage < 3) {
    const t = currentTarget(state);
    // rings already lit stay green behind you, so a burning flare sits in its ring
    for (let i = 0; i < state.flaresDropped; i++) drawTargetRing(ctx, cam, basis, view, WORLD.flareRings[i], state.time, true);
    if (state.stage < 2) ringPos = drawTargetRing(ctx, cam, basis, view, t, state.time, false);
    else ringPos = projectPoint(cam, basis, view, WORLD.runway.x, 30, WORLD.runway.z0 + 200);
  }
  drawDrops(ctx, cam, basis, view, projectPoint, state, state.time);
  if (state.mode === 'flying' && !state.shot) drawDropSight(ctx, cam, basis, view, projectPoint, state, state.time);
  drawPlaneShadow(ctx, cam, basis, view, projectPoint, p, terrainHeight(p.x, p.z));
  drawStormWall(ctx, view, state.stormLeft, state.time);
  drawRescuePlane(ctx, view, p, state.time, {
    offsetX: view.w * framing.offsetX,
    offsetY: view.h * framing.offsetY,
    scale: framing.scale,
  });
  drawSnowfall(ctx, view, p.speed, state.time, state.mode === 'flying' ? 1 : 0.55);
  ctx.restore();

  if (state.flash > 0.02) {
    ctx.fillStyle = `rgba(255,60,40,${state.flash * 0.32})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (state.mode === 'title') { drawTitleScreen(ctx, view, state); return; }
  drawAltitudeSpeedHeading(ctx, view, state);
  drawStatusBars(ctx, view, state);
  if (state.mode === 'flying' || state.mode === 'paused') {
    drawObjectiveBanner(ctx, view, state);
    if (ringPos) {
      const t = currentTarget(state);
      drawTargetMarker(ctx, view, ringPos, t.label, Math.hypot(t.x - p.x, t.z - p.z));
    }
  }
  drawLitGauges(ctx, view, state, state.time);
  drawBanners(ctx, view, state);
  if (state.mode === 'paused') drawCenterCard(ctx, view, 'PAUSED', ['P — resume · R — restart the rescue']);
  if (state.mode === 'won') drawWinScreen(ctx, view, state);
  if (state.mode === 'lost') drawLoseScreen(ctx, view, state);
}

function drawTitleScreen(ctx, view, state) {
  ctx.fillStyle = 'rgba(4,14,28,0.42)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff7a33';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255,90,42,0.85)'; ctx.shadowBlur = 34;
  ctx.fillText('EMBERLINE', view.w / 2, view.h * 0.30);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('RESCUE', view.w / 2, view.h * 0.30 + 92);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#54f0ff';
  ctx.font = '700 27px system-ui, sans-serif';
  ctx.fillText('One plane. One storm. Three souls waiting on the ice.', view.w / 2, view.h * 0.30 + 142);
  const lines = [
    '1 · Drop the medkit onto the ice-bound ship',
    '2 · Light two flares up the dark fjord',
    '3 · Land on the orange-lit ice runway',
    '',
    'MOUSE steers · W/S throttle · SPACE drop · F flaps · P pause',
    'Watch fuel, icing in the low cloud, and the storm clock.',
  ];
  ctx.font = '600 23px system-ui, sans-serif';
  ctx.fillStyle = '#eaf4ff';
  lines.forEach((line, i) => ctx.fillText(line, view.w / 2, view.h * 0.56 + i * 36));
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#3dff9e';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS SPACE TO FLY', view.w / 2, view.h * 0.90);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawCenterCard(ctx, view, title, lines) {
  ctx.fillStyle = 'rgba(4,14,28,0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(title, view.w / 2, view.h * 0.36);
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillStyle = '#cfe9f7';
  lines.forEach((line, i) => ctx.fillText(line, view.w / 2, view.h * 0.36 + 56 + i * 38));
  ctx.textAlign = 'left';
}

function drawWinScreen(ctx, view, state) {
  drawCenterCard(ctx, view, 'RESCUE COMPLETE', [
    `Touchdown: ${state.landingGrade} · Final score ${state.score}`,
    `Medkit +${state.stats.medkit} · Flares +${state.stats.flares} · Landing +${state.stats.landing}`,
    `Fuel left ${Math.round(state.fuel)}% · Hull ${Math.round(state.hull)}% · Storm beaten by ${Math.round(state.stormLeft)} s`,
    '',
    'The three souls are warm, fed and telling the story already.',
    'Press R to fly the rescue again',
  ]);
}

function drawLoseScreen(ctx, view, state) {
  drawCenterCard(ctx, view, 'RESCUE LOST', [
    state.loseReason,
    `Score ${state.score} · Stage reached ${Math.min(3, state.stage + 1)} of 3`,
    '',
    'The aurora keeps watch over the fjord tonight.',
    'Press R to try again before the storm',
  ]);
}

// Deterministic poses for the four dossier screenshots: real renders of
// this same code, parked at the moments the rescue is about, each framed
// differently so the set reads as four scenes, not one scene four times.
export function setupShotPose(shot) {
  state.shot = shot;
  state.mode = 'flying';
  const p = state.plane;
  if (shot === 'cover') {
    // Hero: small banking plane left, aurora overhead, medkit already
    // falling toward the lit ship ahead-right.
    Object.assign(p, { x: -45, y: 152, z: 10, heading: 0.36, pitch: 0.05, roll: 0.56, speed: 66, throttle: 0.68, vy: 3.4 });
    state.stage = 0; state.fuel = 88; state.hull = 100; state.time = 14.2; state.stormLeft = 262;
    state.drops.push({ kind: 'medkit', x: 96, y: 102, z: 352, vx: 4, vz: 6, vy: -12, landed: false, chute: 1 });
  } else if (shot === 'drop') {
    // Just delivered: plane banks away right, second view of the ship
    // close below-left, celebration pill clear of the stage pips.
    Object.assign(p, { x: 6, y: 178, z: 218, heading: 0.34, pitch: 0.10, roll: -0.52, speed: 60, throttle: 0.6, vy: 5.1 });
    state.stage = 1; state.flaresDropped = 0; state.fuel = 81; state.time = 31.5; state.stormLeft = 238;
    state.score = 940; state.stats.medkit = 940;
    state.drops.push({ kind: 'medkit', x: 72, y: 108, z: 382, vx: 4, vz: 6, vy: -7, landed: false, chute: 1 });
    state.banners.push({ text: 'MEDKIT DELIVERED +940', sub: 'three souls can hold on — now light their way', born: 30.6, until: 34.5 });
  } else if (shot === 'flare') {
    // The lit flare stands in its ring as a pillar of light; the plane
    // banks hard left toward the next ring up the dark fjord.
    Object.assign(p, { x: -338, y: 126, z: 852, heading: 0.34, pitch: -0.04, roll: 0.64, speed: 84, throttle: 0.86, vy: -3.8 });
    state.stage = 1; state.flaresDropped = 1; state.fuel = 57; state.icing = 46;
    state.time = 52.8; state.stormLeft = 176; state.score = 1580;
    state.drops.push({ kind: 'flare', x: -250, y: 6, z: 1080, vx: 0, vz: 0, vy: 0, landed: true, chute: 1, burn: 20 });
    state.banners.push({ text: 'FLARE LIT +640', sub: 'one more, further up the fjord', born: 52.0, until: 55.5 });
  } else if (shot === 'landing') {
    // Final approach: low, aligned, runway ribbon filling the centre,
    // threshold keys and edge lights ahead, plane offset right.
    Object.assign(p, { x: -8, y: 52, z: 2185, heading: 0.03, pitch: -0.11, roll: 0.10, speed: 52, throttle: 0.34, flaps: true, vy: -4.6 });
    state.stage = 2; state.flaresDropped = 2; state.fuel = 38; state.time = 84.4; state.stormLeft = 118;
    state.score = 2240;
  }
}

// Headless self-check: an autopilot flies the whole rescue with scripted
// inputs and reports the outcome in the document title.
export function runAutopilotTest() {
  restartGame(state);
  const dt = 1 / 30;
  let droppedAt = -1;
  for (let step = 0; step < 30 * 300 && state.mode === 'flying'; step++) {
    const p = state.plane;
    const t = currentTarget(state);
    const aim = state.stage === 2 ? { x: 0, z: WORLD.runway.z0 + 260 } : t;
    const wantHeading = Math.atan2(aim.x - p.x, aim.z - p.z);
    let err = wantHeading - p.heading;
    err = Math.atan2(Math.sin(err), Math.cos(err));
    input.roll = Math.max(-1, Math.min(1, err * 1.6));
    const wantY = state.stage === 2
      ? (p.z > WORLD.runway.z0 - 60 ? 5 : Math.max(26, Math.min(150, (WORLD.runway.z0 - p.z) * 0.15)))
      : t.y + 22;
    input.pitch = Math.max(-1, Math.min(1, (wantY - p.y) / 90));
    if (state.stage === 2 && p.vy < -5.5) input.pitch = Math.max(input.pitch, 0.3);
    input.throttleUp = p.speed < (state.stage === 2 ? 46 : 68);
    input.throttleDown = p.speed > (state.stage === 2 ? 52 : 76);
    if (state.stage === 2 && !p.flaps && p.z > 1900) p.flaps = true;
    const dist = Math.hypot(t.x - p.x, t.z - p.z);
    if (state.stage < 2 && dist < 700 && state.time - droppedAt > 6) {
      const spot = predictedLanding(state);
      if (Math.hypot(t.x - spot.x, t.z - spot.z) < 80) { dropPayload(state); droppedAt = state.time; }
    }
    state.time += dt;
    updateFlight(state, input, dt);
    updateDrops(state, dt);
    updateParticles(state, dt);
    checkIceLanding(state);
  }
  document.title = `AUTOTEST mode=${state.mode} stage=${state.stage} score=${state.score} fuel=${Math.round(state.fuel)} hull=${Math.round(state.hull)} grade=${state.landingGrade} reason=${state.loseReason} vy=${state.plane.vy.toFixed(1)} spd=${Math.round(state.plane.speed)} hdg=${state.plane.heading.toFixed(2)} x=${Math.round(state.plane.x)} y=${Math.round(state.plane.y)} z=${Math.round(state.plane.z)} t=${Math.round(state.time)}`;
  window.__emberline = state;
}

bootGame();
