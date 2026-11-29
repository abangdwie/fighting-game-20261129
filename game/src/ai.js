// Ember Clash CPU opponent: walks into range, strikes when the spacing is
// right, blocks after the other fighter attacks, jumps over incoming bolts
// about half the time, and throws its own bolt when its meter is full.
import { MOVES } from './config.js';

export function decideCpu(me, foe, G) {
  if (!me.ai) me.ai = { t: 0, acts: { move: 0, jump: false, block: false, jab: false, sweep: false, bolt: false } };
  const ai = me.ai;
  ai.t -= 1;
  if (ai.t > 0) return ai.acts;

  ai.t = 10 + Math.floor(Math.random() * 8);
  const acts = { move: 0, jump: false, block: false, jab: false, sweep: false, bolt: false };
  const dx = foe.x - me.x;
  const dist = Math.abs(dx);
  const dir = dx >= 0 ? 1 : -1;

  // Jump over an incoming bolt about half the time.
  for (const b of G.bolts) {
    if (b.owner !== me && b.armed && Math.sign(b.vx) === Math.sign(me.x - b.x) && Math.abs(b.x - me.x) < 260) {
      if (Math.random() < 0.5) acts.jump = true;
      break;
    }
  }

  // Block sometimes right after the other fighter starts an attack.
  if (foe.attack && dist < 220 && Math.random() < 0.45) {
    acts.block = true;
    ai.acts = acts;
    return acts;
  }

  if (dist > MOVES.jab.reach + 30) {
    acts.move = dir;
    // Throw a bolt from range when the meter is full.
    if (me.meter >= 25 && me.boltCooldown <= 0 && dist > 240 && Math.random() < 0.6) {
      acts.bolt = true;
    }
  } else if (dist <= MOVES.sweep.reach && Math.random() < 0.35) {
    acts.sweep = true;
  } else {
    acts.jab = true;
  }
  if (me.meter >= 25 && me.boltCooldown <= 0 && dist > 300 && Math.random() < 0.4) {
    acts.bolt = true;
  }
  ai.acts = acts;
  return acts;
}
