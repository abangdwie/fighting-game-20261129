// Ember Clash — Twin Forge Duel: main game loop and state machine.
// One canvas, two fighters, best of three rounds. Written fresh in this
// session from the design notes; no prototype source was read first.
import { CFG, MOVES, FIGHTERS, KEYS } from './config.js';
import { createFighter, startAttack, attackPhase, drawFighter, isBusy } from './fighters.js';
import { resolveMeleeHit, spawnBolt, updateBolts } from './combat.js';
import { createInput } from './input.js';
import { drawGame, titleButtons, matchEndButtons } from './render.js';
import { createAudio } from './audio.js';
import { decideCpu } from './ai.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotKind = params.get('shot');

// The whole live game state. The playtest reads it through window.__ember,
// which is assigned only after this object exists.
const G = {
  state: 'title',
  mode: '2p',
  round: 1,
  timerFrames: CFG.ROUND_TIME * 60,
  a: createFighter(FIGHTERS.braz, -1),
  b: createFighter(FIGHTERS.mira, 1),
  bolts: [],
  particles: [],
  floats: [],
  embers: [],
  hitstop: 0,
  shake: 0,
  introTimer: 0,
  roundEndTimer: 0,
  roundWinner: null,
  matchWinner: null,
  helpOpen: false,
  muted: false,
  frame: 0,
};
window.__ember = G;

// Effect hooks the combat module calls back through the game state:
// hit sparks, floating damage numbers and the hitstop/shake freeze.
G.fx = { applyHitEffects, addSparks, addFloat };

const input = createInput(canvas);
const audio = createAudio();

for (let i = 0; i < 70; i++) {
  G.embers.push({
    x: Math.random() * CFG.W,
    y: Math.random() * CFG.H,
    vy: 0.3 + Math.random() * 0.7,
    drift: (Math.random() - 0.5) * 0.4,
    size: 1 + Math.random() * 2.5,
    alpha: 0.25 + Math.random() * 0.55,
  });
}

export function addFloat(x, y, text, color) {
  G.floats.push({ x, y, text, color, life: 45, maxLife: 45 });
}

export function addSparks(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.5 + Math.random() * 4.5;
    G.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      life: 14 + Math.floor(Math.random() * 14),
      maxLife: 28,
      color,
      size: 3 + Math.random() * 4,
    });
  }
}

export function applyHitEffects(kind, x, y, blocked, damage) {
  const stop = kind === 'sweep' ? 7 : kind === 'bolt' ? 5 : 4;
  G.hitstop = Math.max(G.hitstop, stop);
  G.shake = blocked ? 4 : 9;
  if (blocked) {
    addSparks(x, y, '#7fb8ff', 8);
    addFloat(x, y - 46, 'BLOCK', '#9ecbff');
    audio.block();
  } else {
    addSparks(x, y, '#ffc23d', 22);
    addFloat(x, y - 46, String(damage), '#ffe9a8');
    audio.hit();
  }
}

function resetPositions() {
  G.a.x = 450; G.b.x = 830;
  G.a.y = CFG.GROUND; G.b.y = CFG.GROUND;
  G.a.vx = 0; G.b.vx = 0;
  G.a.vy = 0; G.b.vy = 0;
  G.a.facing = 1; G.b.facing = -1;
}

function resetFighterForRound(f) {
  f.hp = 100;
  f.meter = 0;
  f.attack = null;
  f.attackCooldown = 0;
  f.boltCooldown = 0;
  f.state = 'idle';
  f.hitFlash = 0;
}

function startRound() {
  resetPositions();
  resetFighterForRound(G.a);
  resetFighterForRound(G.b);
  G.bolts = [];
  G.particles = [];
  G.floats = [];
  G.timerFrames = CFG.ROUND_TIME * 60;
  G.roundWinner = null;
  G.state = 'intro';
  G.introTimer = 80;
  audio.bell();
}

export function startMatch(mode) {
  G.mode = mode;
  G.round = 1;
  G.a.roundsWon = 0;
  G.b.roundsWon = 0;
  G.matchWinner = null;
  G.helpOpen = false;
  audio.select();
  startRound();
}

function endRound(winner) {
  G.roundWinner = winner;
  winner.roundsWon += 1;
  const loser = winner === G.a ? G.b : G.a;
  loser.state = 'ko';
  loser.attack = null;
  G.state = 'roundEnd';
  G.roundEndTimer = 110;
  G.bolts = [];
  audio.ko();
}

function checkRoundEnd() {
  if (G.a.hp <= 0 && G.b.hp <= 0) {
    endRound(Math.random() < 0.5 ? G.a : G.b);
  } else if (G.a.hp <= 0) {
    endRound(G.b);
  } else if (G.b.hp <= 0) {
    endRound(G.a);
  }
}

function fighterInput(f, keys, foe) {
  const acts = { move: 0, jump: false, block: false, jab: false, sweep: false, bolt: false };
  if (input.isDown(keys.left)) acts.move -= 1;
  if (input.isDown(keys.right)) acts.move += 1;
  if (input.wasPressed(keys.jump)) acts.jump = true;
  if (input.isDown(keys.block)) acts.block = true;
  if (input.wasPressed(keys.jab)) acts.jab = true;
  if (input.wasPressed(keys.sweep)) acts.sweep = true;
  if (input.wasPressed(keys.bolt)) acts.bolt = true;
  return acts;
}

function updateFighter(f, foe, acts) {
  if (f.hp <= 0) { f.state = 'ko'; return; }
  if (f.hitFlash > 0) f.hitFlash -= 1;
  if (f.attackCooldown > 0) f.attackCooldown -= 1;
  if (f.boltCooldown > 0) f.boltCooldown -= 1;

  const onGround = f.y >= CFG.GROUND;
  const busy = isBusy(f);

  // A blocked hit still hurts a little and barely pushes the defender.
  f.blocking = acts.block && onGround && !busy;

  if (f.attack) {
    f.attack.t += 1;
    const phase = attackPhase(f);
    // Check the hit on every active frame, not just the first one: an
    // opponent stepping into reach mid-swing still gets hit, once only
    // (resolveMeleeHit guards on hitDone).
    if (phase === 'active' && f.attack.kind !== 'bolt') {
      resolveMeleeHit(f, foe, G);
    }
    if (f.attack.t >= MOVES[f.attack.kind].total) {
      f.attack = null;
      f.state = 'idle';
    }
  } else if (!f.blocking) {
    if (acts.bolt) {
      if (startAttack(f, 'bolt', G)) audio.bolt();
    } else if (acts.jab) {
      if (!onGround) {
        if (startAttack(f, 'air', G)) audio.swing();
      } else if (startAttack(f, 'jab', G)) {
        audio.swing();
      }
    } else if (acts.sweep) {
      if (startAttack(f, 'sweep', G)) audio.swing();
    }
  }

  if (!isBusy(f) && !f.blocking) {
    const speed = f.def.walk * (onGround ? 1 : 0.85);
    f.vx = acts.move * speed;
    if (acts.move !== 0) {
      f.state = onGround ? 'walk' : f.state;
    } else if (onGround) {
      f.state = 'idle';
    }
    if (acts.jump && onGround) {
      f.vy = f.def.jump;
      f.state = 'jump';
      audio.jump();
    }
  } else if (f.blocking) {
    f.vx = 0;
    f.state = 'block';
  } else if (isBusy(f)) {
    f.vx = 0;
  }

  if (!onGround || f.vy !== 0) {
    f.vy += CFG.GRAVITY;
    f.y += f.vy;
    if (f.y >= CFG.GROUND) {
      f.y = CFG.GROUND;
      f.vy = 0;
      if (f.state === 'jump') f.state = 'idle';
    }
  }
  f.x += f.vx;
  const half = f.w / 2;
  if (f.x < 40 + half) f.x = 40 + half;
  if (f.x > CFG.W - 40 - half) f.x = CFG.W - 40 - half;

  // Always face the opponent while not locked in an attack.
  if (!isBusy(f)) f.facing = foe.x >= f.x ? 1 : -1;
}

function pushApart() {
  const min = 46;
  const dx = G.b.x - G.a.x;
  if (Math.abs(dx) < min && Math.abs(G.a.y - G.b.y) < 120) {
    const push = (min - Math.abs(dx)) / 2;
    const dir = dx >= 0 ? 1 : -1;
    G.a.x -= push * dir;
    G.b.x += push * dir;
  }
}

function updateParticles() {
  for (const p of G.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.12;
    p.life -= 1;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const fl of G.floats) {
    fl.y -= 1.2;
    fl.life -= 1;
  }
  G.floats = G.floats.filter((fl) => fl.life > 0);
  for (const e of G.embers) {
    e.y -= e.vy;
    e.x += e.drift;
    if (e.y < -4) { e.y = CFG.H + 4; e.x = Math.random() * CFG.W; }
  }
}

function updateFight() {
  if (G.timerFrames > 0) {
    G.timerFrames -= 1;
    if (G.timerFrames === 0) {
      if (G.a.hp === G.b.hp) endRound(Math.random() < 0.5 ? G.a : G.b);
      else endRound(G.a.hp > G.b.hp ? G.a : G.b);
      return;
    }
  }
  const actsA = fighterInput(G.a, KEYS.p1, G.b);
  let actsB;
  if (G.mode === 'cpu') {
    actsB = decideCpu(G.b, G.a, G);
  } else {
    actsB = fighterInput(G.b, KEYS.p2, G.a);
  }
  updateFighter(G.a, G.b, actsA);
  updateFighter(G.b, G.a, actsB);
  pushApart();
  updateBolts(G);
  checkRoundEnd();
}

function step() {
  G.frame += 1;
  if (G.hitstop > 0) {
    G.hitstop -= 1;
    updateParticles();
    return;
  }
  if (G.shake > 0) G.shake -= 1;
  updateParticles();
  if (G.state === 'intro') {
    G.introTimer -= 1;
    if (G.introTimer <= 0) G.state = 'fight';
  } else if (G.state === 'fight') {
    updateFight();
  } else if (G.state === 'roundEnd') {
    G.roundEndTimer -= 1;
    if (G.roundEndTimer <= 0) {
      if (G.a.roundsWon >= 2 || G.b.roundsWon >= 2) {
        G.matchWinner = G.a.roundsWon >= 2 ? G.a : G.b;
        G.state = 'matchEnd';
      } else {
        G.round += 1;
        startRound();
      }
    }
  }
}

function handleGlobalKeys() {
  if (input.wasPressed('KeyM')) {
    G.muted = !G.muted;
    audio.setMuted(G.muted);
  }
  if (G.state === 'title') {
    if (input.wasPressed('Enter')) startMatch('2p');
    else if (input.wasPressed('KeyC')) startMatch('cpu');
    else if (input.wasPressed('KeyH')) G.helpOpen = !G.helpOpen;
  } else if (G.state === 'matchEnd') {
    if (input.wasPressed('Enter')) startMatch(G.mode);
  }
}

function handleClicks() {
  const click = input.takeClick();
  if (!click) return;
  audio.ensure();
  if (G.state === 'title') {
    for (const btn of titleButtons()) {
      if (click.x >= btn.x && click.x <= btn.x + btn.w && click.y >= btn.y && click.y <= btn.y + btn.h) {
        if (btn.id === 'start2p') startMatch('2p');
        else if (btn.id === 'startCpu') startMatch('cpu');
        else if (btn.id === 'help') G.helpOpen = !G.helpOpen;
      }
    }
  } else if (G.state === 'matchEnd') {
    for (const btn of matchEndButtons()) {
      if (click.x >= btn.x && click.x <= btn.x + btn.w && click.y >= btn.y && click.y <= btn.y + btn.h) {
        if (btn.id === 'rematch') startMatch(G.mode);
      }
    }
  }
}

// Staged, deterministic frames for screenshots: one frame, no loop.
function setupShot(kind) {
  resetPositions();
  if (kind === 'start') {
    G.state = 'title';
    G.helpOpen = true;
    G.a.x = 300;
    G.b.x = 980;
    G.a.facing = 1;
    G.b.facing = -1;
  } else if (kind === 'play') {
    G.state = 'fight';
    G.round = 2;
    G.timerFrames = 41 * 60;
    G.a.hp = 62; G.b.hp = 78;
    G.a.meter = 55; G.b.meter = 30;
    G.a.roundsWon = 1; G.b.roundsWon = 0;
    G.a.x = 560; G.b.x = 648;
    G.a.facing = 1; G.b.facing = -1;
    G.a.attack = { kind: 'sweep', t: 14, hitDone: true };
    G.a.state = 'attack';
    G.b.hitFlash = 10;
    G.b.state = 'hit';
    addSparks(640, 520, '#ffc23d', 22);
    for (let s = 0; s < 6; s++) updateParticles();
    addFloat(640, 474, '11', '#ffe9a8');
    G.bolts = [{ x: 780, y: 520, vx: 9, dir: 1, owner: G.a, damage: 9, armed: true, life: 200 }];
  } else if (kind === 'end') {
    G.state = 'matchEnd';
    G.round = 3;
    G.timerFrames = 12 * 60;
    G.a.hp = 34; G.b.hp = 0;
    G.a.roundsWon = 2; G.b.roundsWon = 1;
    G.a.x = 320; G.b.x = 860;
    G.a.facing = 1; G.b.facing = -1;
    G.b.state = 'ko';
    G.matchWinner = G.a;
  }
}

let last = 0;
let acc = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (!last) last = now;
  let dt = now - last;
  last = now;
  if (dt > 250) dt = 250;
  acc += dt;
  const stepMs = 1000 / 60;
  let guard = 0;
  while (acc >= stepMs && guard < 5) {
    acc -= stepMs;
    guard += 1;
    handleGlobalKeys();
    handleClicks();
    step();
    input.endFrame();
  }
}

if (shotKind) {
  setupShot(shotKind);
  drawGame(ctx, G);
} else {
  resetPositions();
  drawGame(ctx, G);
  requestAnimationFrame(loop);
}
