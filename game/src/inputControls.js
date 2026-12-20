// Keyboard + mouse controls: mouse steers pitch and bank, W/S work the
// throttle, SPACE drops the payload, F toggles flaps, arrows also fly.

export function createInput() {
  return {
    roll: 0, pitch: 0,
    throttleUp: false, throttleDown: false,
    keys: new Set(), mouse: { x: 0, y: 0, active: false },
    dropQueued: false, flapQueued: false, pauseQueued: false, restartQueued: false, startQueued: false,
  };
}

export function bindKeyboard(input, canvas) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(k);
    if (k === ' ' || k === 'enter') { input.dropQueued = true; input.startQueued = true; }
    if (k === 'f') input.flapQueued = true;
    if (k === 'p') input.pauseQueued = true;
    if (k === 'r') input.restartQueued = true;
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointerdown', () => { input.startQueued = true; });
}

export function bindMouseSteering(input, canvas) {
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    input.mouse.active = true;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheelThrottle = (input.wheelThrottle || 0) - Math.sign(e.deltaY) * 0.08;
  }, { passive: false });
}

export function pollInput(input, plane) {
  const k = input.keys;
  let roll = 0, pitch = 0;
  if (k.has('arrowleft') || k.has('a')) roll -= 1;
  if (k.has('arrowright') || k.has('d')) roll += 1;
  if (k.has('arrowup')) pitch += 0.85;      // up arrow climbs (arcade, not stick-inverted)
  if (k.has('arrowdown')) pitch -= 0.85;
  if (roll === 0 && pitch === 0 && input.mouse.active) {
    roll = deadzone(input.mouse.x) * 1.15;
    pitch = -deadzone(input.mouse.y) * 1.05;
  }
  input.roll = clamp(roll, -1, 1);
  input.pitch = clamp(pitch, -1, 1);
  input.throttleUp = k.has('w') || k.has('shift');
  input.throttleDown = k.has('s') || k.has('control');
  if (input.wheelThrottle) {
    plane.throttle = clamp(plane.throttle + input.wheelThrottle, 0, 1);
    input.wheelThrottle = 0;
  }
  return input;
}

function deadzone(v) {
  const d = 0.07;
  if (Math.abs(v) < d) return 0;
  return (v - Math.sign(v) * d) / (1 - d);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function consumeQueues(input) {
  const q = {
    drop: input.dropQueued, flap: input.flapQueued,
    pause: input.pauseQueued, restart: input.restartQueued, start: input.startQueued,
  };
  input.dropQueued = input.flapQueued = input.pauseQueued = input.restartQueued = input.startQueued = false;
  return q;
}
