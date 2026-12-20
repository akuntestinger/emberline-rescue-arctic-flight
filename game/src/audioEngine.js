// Procedural WebAudio: twin-engine drone tied to throttle, wind rush tied
// to airspeed, a chime for delivered cargo and a thud for hard contact.
// Starts on first user gesture; the game is fully playable silent.

export function createAudioEngine() {
  return { ctx: null, engine: null, engineGain: null, windGain: null, started: false };
}

export function startAudio(engine) {
  if (engine.started) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    engine.ctx = ctx;
    const osc1 = ctx.createOscillator(); osc1.type = 'sawtooth'; osc1.frequency.value = 62;
    const osc2 = ctx.createOscillator(); osc2.type = 'square'; osc2.frequency.value = 93;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    const gain = ctx.createGain(); gain.gain.value = 0.0;
    osc1.connect(filter); osc2.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    osc1.start(); osc2.start();
    // wind: filtered noise
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
    const windGain = ctx.createGain(); windGain.gain.value = 0.0;
    noise.connect(bp); bp.connect(windGain); windGain.connect(ctx.destination);
    noise.start();
    engine.engine = { osc1, osc2, filter };
    engine.engineGain = gain; engine.windGain = windGain;
    engine.started = true;
  } catch { /* silent is fine */ }
}

export function updateAudio(engine, plane, mode) {
  if (!engine.started || !engine.ctx) return;
  const t = engine.ctx.currentTime;
  const flying = mode === 'flying';
  const rpm = 52 + plane.throttle * 58;
  engine.engine.osc1.frequency.setTargetAtTime(rpm, t, 0.1);
  engine.engine.osc2.frequency.setTargetAtTime(rpm * 1.5 + 2, t, 0.1);
  engine.engine.filter.frequency.setTargetAtTime(300 + plane.throttle * 650, t, 0.1);
  engine.engineGain.gain.setTargetAtTime(flying ? 0.028 + plane.throttle * 0.05 : 0.012, t, 0.15);
  engine.windGain.gain.setTargetAtTime(flying ? Math.min(0.09, plane.speed / 1400) : 0.01, t, 0.2);
}

export function playChime(engine, notes = [660, 880, 1320]) {
  if (!engine.started || !engine.ctx) return;
  const ctx = engine.ctx;
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
    const gain = ctx.createGain();
    const t = ctx.currentTime + i * 0.11;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.55);
  });
}

export function playThud(engine) {
  if (!engine.started || !engine.ctx) return;
  const ctx = engine.ctx;
  const osc = ctx.createOscillator(); osc.type = 'sine';
  osc.frequency.setValueAtTime(90, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.35);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.22, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + 0.45);
}
