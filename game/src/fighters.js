// Ember Clash fighters: state, attacks, damage and vector drawing.
// A fighter is a plain object; x is the centre, y is the feet on the ground.
import { CFG, MOVES } from './config.js';
import { spawnBolt } from './combat.js';

export function createFighter(def, side) {
  const h = Math.round(150 * def.bulk);
  return {
    def,
    name: def.name,
    x: 0, y: CFG.GROUND, vx: 0, vy: 0,
    w: Math.round(54 * def.bulk),
    h,
    hp: 100,
    meter: 0,
    roundsWon: 0,
    facing: side,
    state: 'idle',
    attack: null,
    attackCooldown: 0,
    boltCooldown: 0,
    blocking: false,
    wasHit: false,
    hitFlash: 0,
  };
}

export function isBusy(f) {
  return f.attack !== null;
}

// Which phase of its attack a fighter is in, or null when not attacking.
export function attackPhase(f) {
  if (!f.attack) return null;
  const move = MOVES[f.attack.kind];
  if (f.attack.t < move.startup) return 'startup';
  if (f.attack.t < move.startup + move.active) return 'active';
  return 'recovery';
}

// Start an attack if the fighter is free and can afford it. Returns true
// when the attack actually started. A bolt is spawned at once as a charging
// ember and only becomes dangerous when its startup has passed.
export function startAttack(f, kind, G) {
  if (f.attack || f.attackCooldown > 0) return false;
  const move = MOVES[kind];
  if (kind === 'bolt') {
    if (f.meter < move.cost || f.boltCooldown > 0) return false;
    f.meter -= move.cost;
    f.boltCooldown = move.cooldown;
    spawnBolt(f, G);
  }
  f.attack = { kind, t: 0, hitDone: false };
  f.attackCooldown = 2;
  f.state = 'attack';
  f.x += f.facing * move.lunge;
  return true;
}

// Apply a landed hit: block reduction, damage, knockback, meter, KO pose.
export function applyHit(att, def, move, kind, G) {
  const mult = kind === 'sweep' ? att.def.sweepMult : att.def.jabMult;
  let damage = Math.max(1, Math.round(move.damage * (kind === 'bolt' ? 1 : mult)));
  const dir = att.x <= def.x ? 1 : -1;
  const blocked = def.blocking && def.y >= CFG.GROUND && !isBusy(def);
  let knockback = move.knockback;
  if (blocked) {
    damage = Math.max(1, Math.round(damage * 0.12));
    knockback *= 0.4;
  }
  def.hp = Math.max(0, def.hp - damage);
  def.meter = Math.min(100, def.meter + 4);
  att.meter = Math.min(100, att.meter + (move.meter || 0));
  def.hitFlash = 8;
  def.x += dir * knockback * 4;
  if (def.x < 40 + def.w / 2) def.x = 40 + def.w / 2;
  if (def.x > CFG.W - 40 - def.w / 2) def.x = CFG.W - 40 - def.w / 2;
  if (def.hp <= 0) {
    def.state = 'ko';
    def.attack = null;
  } else {
    def.state = 'hit';
  }
  const hitX = def.x - dir * (def.w / 2);
  const hitY = def.y - def.h * 0.55;
  G.fx.applyHitEffects(kind, hitX, hitY, blocked, damage);
  return { damage, blocked };
}

// ---- vector drawing -------------------------------------------------------

function limb(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawHammer(ctx, f, hx, hy, angle) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);
  ctx.fillStyle = '#5c564e';
  ctx.fillRect(-4, -52, 8, 56);
  ctx.fillStyle = '#9a938a';
  ctx.fillRect(-26, -72, 52, 24);
  ctx.fillStyle = '#c9c2b8';
  ctx.fillRect(-26, -72, 52, 7);
  ctx.restore();
}

function drawSpear(ctx, f, hx, hy, angle) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(-3, -30, 6, 108);
  ctx.fillStyle = '#dcefff';
  ctx.beginPath();
  ctx.moveTo(0, -62);
  ctx.lineTo(9, -30);
  ctx.lineTo(-9, -30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawFighter(ctx, f) {
  const d = f.def;
  const dir = f.facing;
  const flash = f.hitFlash > 0;
  const x = f.x;
  const feet = f.y;
  const h = f.h;
  const top = feet - h;
  const hipY = feet - h * 0.42;
  const shoulderY = top + h * 0.22;
  const headR = h * 0.085;

  ctx.save();
  if (f.state === 'ko') {
    // Fallen flat: body along the ground, head at one end.
    const len = h * 0.95;
    const cx = x - dir * len * 0.1;
    ctx.fillStyle = flash ? '#ffffff' : d.shade;
    ctx.beginPath();
    ctx.ellipse(cx, feet - 12, len / 2, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : d.body;
    ctx.beginPath();
    ctx.ellipse(cx, feet - 20, len / 2, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(x + dir * len * 0.52, feet - 16, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.trim;
    ctx.fillRect(x - dir * len * 0.45, feet - 26, 26, 5);
    ctx.restore();
    return;
  }

  const phase = attackPhase(f);
  const attacking = f.attack !== null;
  const sweepPose = attacking && f.attack.kind === 'sweep';
  const airPose = attacking && f.attack.kind === 'air';
  const jabPose = attacking && f.attack.kind === 'jab';
  const boltPose = attacking && f.attack.kind === 'bolt';
  const bob = f.state === 'idle' ? Math.sin((f.walkCycle || 0)) * 0 : 0;
  void bob;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, feet + 4, f.w * 0.75, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs.
  const legColor = flash ? '#ffffff' : d.shade;
  if (sweepPose) {
    limb(ctx, x, hipY, x + dir * f.w * 0.95, feet, legColor, 11);
    limb(ctx, x, hipY, x - dir * f.w * 0.3, feet, legColor, 11);
  } else if (f.state === 'walk') {
    const sw = Math.sin(Date.now() / 90) * 14;
    limb(ctx, x, hipY, x - 12 + sw, feet, legColor, 11);
    limb(ctx, x, hipY, x + 12 - sw, feet, legColor, 11);
  } else {
    limb(ctx, x, hipY, x - 13, feet, legColor, 11);
    limb(ctx, x, hipY, x + 13, feet, legColor, 11);
  }

  // Torso.
  ctx.fillStyle = flash ? '#ffffff' : d.body;
  const torsoW = f.w;
  const torsoH = h * 0.42;
  const torsoY = sweepPose ? shoulderY + 8 : shoulderY;
  ctx.fillRect(x - torsoW / 2, torsoY, torsoW, torsoH);
  ctx.fillStyle = flash ? '#ffffff' : d.trim;
  ctx.fillRect(x - torsoW / 2, torsoY + torsoH - 6, torsoW, 6);
  // Belt / sash.
  ctx.fillStyle = flash ? '#ffffff' : d.shade;
  ctx.fillRect(x - torsoW / 2, hipY - 8, torsoW, 8);

  // Head.
  const headX = x + dir * 4;
  const headY = top + headR + 2;
  ctx.fillStyle = flash ? '#ffffff' : d.skin;
  ctx.beginPath();
  ctx.arc(headX, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  if (d.id === 'braz') {
    // Beard + headband.
    ctx.fillStyle = flash ? '#ffffff' : '#5a3a22';
    ctx.fillRect(headX - headR * 0.7, headY + headR * 0.25, headR * 1.5, headR * 0.9);
    ctx.fillStyle = d.trim;
    ctx.fillRect(headX - headR, headY - headR * 0.55, headR * 2, 5);
  } else {
    // Ponytail swaying behind.
    const sway = Math.sin(Date.now() / 240 + x) * 6;
    ctx.strokeStyle = flash ? '#ffffff' : '#0e4a5e';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(headX - dir * headR * 0.7, headY - headR * 0.3);
    ctx.quadraticCurveTo(headX - dir * (headR + 16), headY + 6 + sway, headX - dir * (headR + 10), headY + headR * 1.9);
    ctx.stroke();
    ctx.fillStyle = d.trim;
    ctx.beginPath();
    ctx.arc(headX - dir * headR * 0.6, headY - headR * 0.4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eyes.
  ctx.fillStyle = '#1c1210';
  ctx.beginPath();
  ctx.arc(headX + dir * headR * 0.4, headY - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Arms + weapon.
  const handX = x + dir * (torsoW / 2 + 6);
  const handY = shoulderY + torsoH * 0.35;
  const armColor = flash ? '#ffffff' : d.body;
  if (d.weapon === 'hammer') {
    if (jabPose || sweepPose) {
      const reach = jabPose ? 46 : 78;
      const ang = sweepPose ? 0.9 : 0.15;
      limb(ctx, x, shoulderY + 8, handX + dir * reach * 0.4, handY - 6, armColor, 10);
      drawHammer(ctx, f, handX + dir * reach * 0.55, handY - 10, dir * ang);
    } else if (boltPose) {
      limb(ctx, x, shoulderY + 8, handX + dir * 10, handY - 26, armColor, 10);
      ctx.fillStyle = '#ff9a2a';
      ctx.beginPath();
      ctx.arc(handX + dir * 14, handY - 30, 9 + Math.sin(Date.now() / 60) * 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      limb(ctx, x, shoulderY + 8, handX, handY + 18, armColor, 10);
      drawHammer(ctx, f, handX + dir * 4, handY + 22, dir * 0.5);
    }
  } else {
    if (jabPose || sweepPose || airPose) {
      const reach = sweepPose ? 92 : airPose ? 60 : 58;
      limb(ctx, x, shoulderY + 8, handX + dir * reach * 0.35, handY, armColor, 9);
      drawSpear(ctx, f, handX + dir * reach * 0.5, handY - 4, dir * (sweepPose ? 1.35 : 1.5));
    } else if (boltPose) {
      limb(ctx, x, shoulderY + 8, handX + dir * 10, handY - 26, armColor, 9);
      ctx.fillStyle = '#7fe3ff';
      ctx.beginPath();
      ctx.arc(handX + dir * 14, handY - 30, 9 + Math.sin(Date.now() / 60) * 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      limb(ctx, x, shoulderY + 8, handX, handY + 16, armColor, 9);
      drawSpear(ctx, f, handX + dir * 2, handY + 18, dir * 0.25);
    }
  }

  // Block arc.
  if (f.blocking) {
    ctx.strokeStyle = 'rgba(127,184,255,0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x + dir * (torsoW / 2 + 14), shoulderY + torsoH / 2, 42, -1.1, 1.1);
    ctx.stroke();
  }
  ctx.restore();
}
