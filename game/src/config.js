// Ember Clash tuning: every number the fight runs on, in one place.
export const CFG = {
  W: 1280,
  H: 720,
  GROUND: 618,
  GRAVITY: 0.9,
  ROUND_TIME: 60,
  BODY_PUSH: 46,
};

// One entry per move. total = startup + active + recovery frames.
export const MOVES = {
  jab:   { kind: 'jab',   reach: 92,  damage: 6,  startup: 6,  active: 4, recovery: 10, total: 20, knockback: 2.5, meter: 7,  lunge: 14 },
  sweep: { kind: 'sweep', reach: 138, damage: 11, startup: 13, active: 5, recovery: 19, total: 37, knockback: 7,   meter: 10, lunge: 22 },
  bolt:  { kind: 'bolt',  damage: 9,  startup: 16, active: 3, recovery: 24, total: 43, knockback: 4,   meter: 0,  lunge: 0, cost: 25, cooldown: 90, speed: 9 },
  air:   { kind: 'air',   reach: 84,  damage: 8,  startup: 4,  active: 8, recovery: 8,  total: 20, knockback: 5,   meter: 8,  lunge: 6 },
};

export const FIGHTERS = {
  braz: {
    id: 'braz', name: 'BRAZ', walk: 3.1, jump: -14.5, bulk: 1.18,
    jabMult: 1.15, sweepMult: 1.2,
    body: '#e8722a', shade: '#8f2f16', trim: '#f7c65c', skin: '#e8b98a',
    weapon: 'hammer',
  },
  mira: {
    id: 'mira', name: 'MIRA', walk: 3.8, jump: -16.5, bulk: 0.92,
    jabMult: 0.9, sweepMult: 0.9,
    body: '#2fb7c9', shade: '#14606e', trim: '#bfe9ff', skin: '#f2d7c9',
    weapon: 'spear',
  },
};

export const KEYS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', sweep: 'KeyG', bolt: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'KeyK', sweep: 'KeyL', bolt: 'Semicolon' },
};
