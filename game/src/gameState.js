// Game state for Emberline Rescue: one rescue plane, one frozen fjord,
// three souls waiting on the ice, and a storm wall closing in behind you.

export const WORLD = {
  ship: { x: 130, z: 420 },
  medkitRing: { x: 130, y: 165, z: 420, r: 62 },
  flareRings: [
    { x: -250, y: 150, z: 1080, r: 58 },
    { x: 235, y: 165, z: 1680, r: 58 },
  ],
  runway: { x: 0, z0: 2380, z1: 3180, halfWidth: 34 },
  lighthouse: { x: -390, z: 760 },
  village: { x: 430, z: 1980 },
};

export function createGameState() {
  return {
    mode: 'title', // title | flying | won | lost | paused
    time: 0,
    plane: {
      x: -60, y: 215, z: -620,
      heading: 0.06, pitch: 0.02, roll: 0,
      speed: 62, throttle: 0.62, vy: 0,
      flaps: false, grounded: false,
    },
    fuel: 100, hull: 100, icing: 0,
    stormLeft: 360, score: 0,
    stage: 0, // 0 medkit, 1 flares, 2 landing, 3 done
    flaresDropped: 0,
    drops: [], particles: [], banners: [],
    wind: { x: 6, gust: 0 },
    message: '', messageUntil: 0,
    landingGrade: '', shake: 0, flash: 0,
    stats: { medkit: 0, flares: 0, landing: 0 },
    loseReason: '',
    shot: null,
  };
}

export function currentTarget(state) {
  if (state.stage === 0) return { ...WORLD.medkitRing, label: 'MEDKIT DROP' };
  if (state.stage === 1) return { ...WORLD.flareRings[state.flaresDropped], label: `FLARE ${state.flaresDropped + 1} OF 2` };
  return { x: WORLD.runway.x, y: 40, z: (WORLD.runway.z0 + WORLD.runway.z1) / 2, r: 90, label: 'ICE RUNWAY' };
}

export function showBanner(state, text, sub = '', seconds = 3.2) {
  state.banners.push({ text, sub, until: state.time + seconds, born: state.time });
}

export function winGame(state, grade, landingScore) {
  state.mode = 'won';
  state.landingGrade = grade;
  state.stats.landing = landingScore;
  state.score += landingScore + Math.round(state.fuel) * 8 + Math.round(state.stormLeft) * 3;
}

export function loseGame(state, reason) {
  if (state.mode === 'won' || state.mode === 'lost') return;
  state.mode = 'lost';
  state.loseReason = reason;
}

export function restartGame(state) {
  const fresh = createGameState();
  fresh.mode = 'flying';
  fresh.shot = state.shot;
  Object.assign(state, fresh);
  return state;
}
