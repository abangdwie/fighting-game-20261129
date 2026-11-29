// Ember Clash rendering: the forge stage, HUD, particles, damage numbers,
// centre banners and menu buttons. Everything is drawn on the canvas so
// screenshots carry the whole game.
import { CFG } from './config.js';
import { drawFighter } from './fighters.js';

export function titleButtons() {
  return [
    { id: 'start2p', x: 340, y: 420, w: 280, h: 56 },
    { id: 'startCpu', x: 660, y: 420, w: 280, h: 56 },
    { id: 'help', x: 490, y: 500, w: 300, h: 56 },
  ];
}

export function matchEndButtons() {
  return [{ id: 'rematch', x: 490, y: 520, w: 300, h: 56 }];
}

function drawStage(ctx, G) {
  // Dusk sky: dark plum above, burnt orange at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, CFG.GROUND);
  sky.addColorStop(0, '#241028');
  sky.addColorStop(0.55, '#4a1e2a');
  sky.addColorStop(1, '#8a4420');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CFG.W, CFG.GROUND);

  // Pale moon, top right, with a glow.
  const glow = ctx.createRadialGradient(1060, 110, 10, 1060, 110, 130);
  glow.addColorStop(0, 'rgba(255,236,200,0.55)');
  glow.addColorStop(1, 'rgba(255,236,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(920, -30, 280, 280);
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath();
  ctx.arc(1060, 110, 44, 0, Math.PI * 2);
  ctx.fill();

  // Dark anvil silhouettes at the back.
  ctx.fillStyle = '#1d0f1c';
  ctx.fillRect(60, 470, 190, 148);
  ctx.beginPath();
  ctx.moveTo(60, 470); ctx.lineTo(250, 470); ctx.lineTo(225, 440); ctx.lineTo(85, 440);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(1030, 490, 190, 128);
  ctx.beginPath();
  ctx.moveTo(1030, 490); ctx.lineTo(1220, 490); ctx.lineTo(1195, 462); ctx.lineTo(1055, 462);
  ctx.closePath(); ctx.fill();

  // Hanging chains.
  ctx.strokeStyle = '#160b14';
  ctx.lineWidth = 5;
  for (const cx of [200, 640, 1080]) {
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, 300);
    ctx.stroke();
    ctx.fillStyle = '#160b14';
    ctx.beginPath();
    ctx.arc(cx, 312, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lava glow band behind the floor.
  const lava = ctx.createLinearGradient(0, 540, 0, CFG.GROUND);
  lava.addColorStop(0, 'rgba(255,110,30,0)');
  lava.addColorStop(1, 'rgba(255,110,30,0.5)');
  ctx.fillStyle = lava;
  ctx.fillRect(0, 540, CFG.W, CFG.GROUND - 540);

  // Stone floor with slab lines.
  ctx.fillStyle = '#2e211d';
  ctx.fillRect(0, CFG.GROUND, CFG.W, CFG.H - CFG.GROUND);
  ctx.strokeStyle = '#1a120f';
  ctx.lineWidth = 2;
  for (let x = 0; x <= CFG.W; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, CFG.GROUND);
    ctx.lineTo(x, CFG.H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, CFG.GROUND + 48);
  ctx.lineTo(CFG.W, CFG.GROUND + 48);
  ctx.stroke();

  // Drifting embers.
  for (const e of G.embers) {
    ctx.fillStyle = `rgba(255,150,60,${e.alpha})`;
    ctx.fillRect(e.x, e.y, e.size, e.size);
  }
}

function healthBar(ctx, x, y, w, h, frac, fromLeft, c1, c2) {
  ctx.fillStyle = '#3a0d12';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#1c0508';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  if (fromLeft) { grad.addColorStop(0, c1); grad.addColorStop(1, c2); }
  else { grad.addColorStop(0, c2); grad.addColorStop(1, c1); }
  ctx.fillStyle = grad;
  if (fromLeft) ctx.fillRect(x, y, fw, h);
  else ctx.fillRect(x + w - fw, y, fw, h);
}

function drawHUD(ctx, G) {
  ctx.textBaseline = 'alphabetic';
  // Names.
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#f7c65c';
  ctx.textAlign = 'left';
  ctx.fillText('BRAZ', 28, 44);
  ctx.fillStyle = '#bfe9ff';
  ctx.textAlign = 'right';
  ctx.fillText('MIRA', CFG.W - 28, 44);

  // Health bars, 480 px wide.
  healthBar(ctx, 28, 56, 480, 26, G.a.hp / 100, true, '#e8722a', '#ffe9a8');
  healthBar(ctx, CFG.W - 28 - 480, 56, 480, 26, G.b.hp / 100, false, '#2fb7c9', '#d8f7ff');

  // Round pips under the bars.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < G.a.roundsWon ? '#f7c65c' : '#5a3a2a';
    ctx.beginPath(); ctx.arc(44 + i * 30, 102, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < G.b.roundsWon ? '#7fe3ff' : '#24444e';
    ctx.beginPath(); ctx.arc(CFG.W - 44 - i * 30, 102, 9, 0, Math.PI * 2); ctx.fill();
  }

  // Timer in a gold-ringed circle, centre top.
  ctx.fillStyle = '#241028';
  ctx.beginPath(); ctx.arc(CFG.W / 2, 78, 38, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f7c65c';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(CFG.W / 2, 78, 38, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(G.timerFrames / 60)), CFG.W / 2, 90);

  // ROUND n under the timer.
  ctx.fillStyle = '#f7c65c';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('ROUND ' + G.round, CFG.W / 2, 140);
  ctx.fillStyle = '#c9a37e';
  ctx.font = '14px sans-serif';
  ctx.fillText(G.mode === 'cpu' ? 'VS CPU' : '2 PLAYERS', CFG.W / 2, 160);

  // Meter bars, bottom corners.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7c65c';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('METER', 28, CFG.H - 34);
  ctx.fillStyle = '#241a12';
  ctx.fillRect(28, CFG.H - 28, 170, 12);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(28, CFG.H - 28, 170 * (G.a.meter / 100), 12);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7fe3ff';
  ctx.fillText('METER', CFG.W - 28, CFG.H - 34);
  ctx.fillStyle = '#0f1e24';
  ctx.fillRect(CFG.W - 28 - 170, CFG.H - 28, 170, 12);
  ctx.fillStyle = '#4fd2ea';
  ctx.fillRect(CFG.W - 28 - 170 * (G.b.meter / 100), CFG.H - 28, 170 * (G.b.meter / 100), 12);
}

function drawBolts(ctx, G) {
  for (const b of G.bolts) {
    const col = b.owner === G.a ? '#ff9a2a' : '#7fe3ff';
    const r = b.armed ? 11 : 7;
    const glow = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 26);
    glow.addColorStop(0, col);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(b.x, b.y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  for (const fl of G.floats) {
    ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
    ctx.fillStyle = fl.color;
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
}

function banner(ctx, text, sub) {
  ctx.fillStyle = 'rgba(20,8,16,0.55)';
  ctx.fillRect(0, 250, CFG.W, 130);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, CFG.W / 2, 315);
  if (sub) {
    ctx.fillStyle = '#f7c65c';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(sub, CFG.W / 2, 355);
  }
}

function drawButton(ctx, btn, label, active) {
  ctx.fillStyle = active ? '#e8722a' : '#3a1e24';
  ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
  ctx.strokeStyle = '#f7c65c';
  ctx.lineWidth = 2;
  ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, btn.x + btn.w / 2, btn.y + 36);
}

function drawTitle(ctx, G) {
  ctx.fillStyle = 'rgba(16,6,14,0.45)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 92px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER CLASH', CFG.W / 2, 190);
  ctx.fillStyle = '#f7c65c';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('TWIN FORGE DUEL  ·  TWO PLAYERS, ONE SCREEN', CFG.W / 2, 240);
  ctx.fillStyle = '#e8c9a0';
  ctx.font = '20px sans-serif';
  ctx.fillText('BRAZ the Ember Smith  vs  MIRA the Frost Duelist — jab, sweep, ember bolt, block, jump', CFG.W / 2, 290);

  const [b1, b2, b3] = titleButtons();
  drawButton(ctx, b1, 'START 2 PLAYERS', true);
  drawButton(ctx, b2, 'VS CPU', false);
  drawButton(ctx, b3, 'HOW TO PLAY', false);

  if (G.helpOpen) {
    // Compact help block under the buttons, title stays visible.
    ctx.fillStyle = 'rgba(12,5,10,0.92)';
    ctx.fillRect(220, 580, 840, 128);
    ctx.fillStyle = '#f0dcc0';
    ctx.font = '17px monospace';
    ctx.fillText('P1  A/D move · W jump · S block · F jab · G sweep · H ember bolt (25 meter)', CFG.W / 2, 608);
    ctx.fillText('P2  ←/→ move · ↑ jump · ↓ block · K jab · L sweep · ; ember bolt (25 meter)', CFG.W / 2, 634);
    ctx.fillText('First to 2 rounds wins. Blocking stops most damage. Bolts cancel each other.', CFG.W / 2, 660);
    ctx.fillText('Click a button or press Enter. M toggles sound.', CFG.W / 2, 686);
  } else {
    ctx.fillStyle = '#c9a37e';
    ctx.font = '16px sans-serif';
    ctx.fillText('Enter: start  ·  C: vs CPU  ·  M: sound', CFG.W / 2, 660);
  }
}

export function drawGame(ctx, G) {
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  drawStage(ctx, G);
  if (G.state !== 'title') {
    drawFighter(ctx, G.a);
    drawFighter(ctx, G.b);
    drawBolts(ctx, G);
    drawParticles(ctx, G);
    drawHUD(ctx, G);
  } else {
    drawFighter(ctx, G.a);
    drawFighter(ctx, G.b);
    drawParticles(ctx, G);
  }
  if (G.state === 'title') {
    drawTitle(ctx, G);
  } else if (G.state === 'intro') {
    banner(ctx, 'ROUND ' + G.round, G.mode === 'cpu' ? 'VS CPU — first to 2 rounds' : 'First to 2 rounds wins');
  } else if (G.state === 'roundEnd' && G.roundWinner) {
    banner(ctx, G.roundWinner.name + ' WINS THE ROUND', 'Round ' + G.round + ' — ' + G.a.roundsWon + ' : ' + G.b.roundsWon);
  } else if (G.state === 'matchEnd' && G.matchWinner) {
    banner(ctx, G.matchWinner.name + ' WINS', 'Best of 3 — ' + G.a.roundsWon + ' : ' + G.b.roundsWon);
    const [btn] = matchEndButtons();
    drawButton(ctx, btn, 'REMATCH', true);
    ctx.fillStyle = '#c9a37e';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Press Enter for a rematch', CFG.W / 2, 600);
  }
  ctx.restore();
}
