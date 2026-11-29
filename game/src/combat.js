// Ember Clash combat: melee hit resolution and ember bolts.
import { CFG, MOVES } from './config.js';
import { applyHit } from './fighters.js';

// One melee attempt, called the moment an attack enters its active frames.
// Lands only when the opponent is inside the move's reach and close in height.
export function resolveMeleeHit(att, def, G) {
  const move = MOVES[att.attack.kind];
  if (att.attack.hitDone) return;
  att.attack.hitDone = true;
  const dx = Math.abs(def.x - att.x);
  const dy = Math.abs(def.y - att.y);
  if (dx > move.reach + def.w / 2 || dy > 110) return;
  applyHit(att, def, move, att.attack.kind, G);
}

// A bolt is born at the thrower's hand as a charging ember; it only starts
// moving and hurting once its startup frames have passed.
export function spawnBolt(att, G) {
  G.bolts.push({
    x: att.x + att.facing * 42,
    y: att.y - att.h * 0.62,
    vx: 0,
    dir: att.facing,
    owner: att,
    damage: MOVES.bolt.damage,
    armIn: MOVES.bolt.startup,
    armed: false,
    travelled: 0,
    life: 320,
  });
}

export function updateBolts(G) {
  for (const b of G.bolts) {
    if (!b.armed) {
      b.armIn -= 1;
      if (b.armIn <= 0) {
        b.armed = true;
        b.vx = MOVES.bolt.speed * b.dir;
      }
    } else {
      b.x += b.vx;
      b.travelled += Math.abs(b.vx);
    }
    b.life -= 1;
  }
  // Opposing bolts cancel each other in a spark.
  for (let i = 0; i < G.bolts.length; i++) {
    for (let j = i + 1; j < G.bolts.length; j++) {
      const p = G.bolts[i];
      const q = G.bolts[j];
      if (p.owner === q.owner || !p.armed || !q.armed) continue;
      if (Math.abs(p.x - q.x) < 26 && Math.abs(p.y - q.y) < 30) {
        G.fx.addSparks((p.x + q.x) / 2, (p.y + q.y) / 2, '#ffe9a8', 16);
        p.life = 0;
        q.life = 0;
      }
    }
  }
  // Bolt hits a fighter, but only after leaving the thrower's hand: a bolt
  // fired point-blank still reads as a projectile instead of a melee hit.
  for (const b of G.bolts) {
    if (!b.armed || b.life <= 0 || b.travelled < 50) continue;
    const foe = b.owner === G.a ? G.b : G.a;
    if (foe.hp <= 0) continue;
    if (Math.abs(b.x - foe.x) < foe.w / 2 + 12 && Math.abs(b.y - (foe.y - foe.h / 2)) < foe.h / 2 + 12) {
      applyHit(b.owner, foe, MOVES.bolt, 'bolt', G);
      b.life = 0;
    }
  }
  G.bolts = G.bolts.filter((b) => b.life > 0 && b.x > -40 && b.x < CFG.W + 40);
}
