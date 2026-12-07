// input.js — keyboard and mouse state, plus the on-screen help text.
// Movement: WASD or arrow keys. Shoot: Space or K. Pass: J or left click
// (passes toward the click point). Sprint: Shift. Switch player: Tab.
// Pause: P. Mute: M. Restart: R.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, clicked: false, down: false };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    Space: 'shoot', KeyK: 'shoot',
    KeyJ: 'pass',
    Tab: 'switch',
    KeyP: 'pause',
    KeyM: 'mute',
    KeyR: 'restart',
    Enter: 'start',
  };

  // Edge-triggered actions: true only on the frame the key went down.
  const pressed = new Set();

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'shoot', 'pass'].includes(action)) e.preventDefault();
    if (e.code === 'Tab') e.preventDefault();
    if (!e.repeat) pressed.add(action);
    keys.add(action);
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  }
  function onMouseMove(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouse.down = true;
    mouse.clicked = true;
  }
  function onMouseUp() { mouse.down = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    // Held-down movement vector, normalised, in pitch coordinates.
    moveVector() {
      let x = 0, y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    sprinting() { return keys.has('sprint'); },
    shooting() { return keys.has('shoot'); },
    consume(action) {
      if (pressed.has(action)) { pressed.delete(action); return true; }
      return false;
    },
    consumeClick() {
      if (mouse.clicked) { mouse.clicked = false; return { x: mouse.x, y: mouse.y }; }
      return null;
    },
    mouse() { return mouse; },
    // Called at the end of each frame: pressed keys expire after one frame.
    endFrame() { pressed.clear(); },
  };
}

export const HELP_LINES = [
  'Move  WASD / Arrows      Shoot  Space / K      Pass  J / Click',
  'Sprint  Shift (drains stamina)      Switch player  Tab',
  'Pause  P      Mute  M      Restart  R',
];
