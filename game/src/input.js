// Ember Clash input: keyboard state with press-once edges, plus mouse
// position and clicks mapped into canvas coordinates.
import { CFG } from './config.js';

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  const clicks = [];
  const mouse = { x: 0, y: 0 };

  const blocked = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

  window.addEventListener('keydown', (e) => {
    if (blocked.has(e.code)) e.preventDefault();
    if (!down.has(e.code)) pressed.add(e.code);
    down.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => { down.clear(); pressed.clear(); });

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CFG.W,
      y: ((e.clientY - rect.top) / rect.height) * CFG.H,
    };
  }
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    clicks.push(p);
  });

  return {
    isDown(code) { return down.has(code); },
    wasPressed(code) { return pressed.has(code); },
    takeClick() { return clicks.shift() || null; },
    mouse,
    // Called at the end of each fixed step: press-once edges live one step.
    endFrame() { pressed.clear(); },
  };
}

// True when a point lies inside a button rectangle {x, y, w, h}.
export function clickIn(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w &&
    point.y >= rect.y && point.y <= rect.y + rect.h;
}
