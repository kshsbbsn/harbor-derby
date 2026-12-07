// Harbor Derby — keyboard and mouse input.
// One job: turn raw events into one clean state the game reads each frame.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    shootPressed: false,
    passPressed: false,
    chipPressed: false,
    pausePressed: false,
    restartPressed: false,
    mutePressed: false,
    click: null,        // {x, y} in canvas pixels, consumed by the game
    clickWorld: null,   // same click converted to world coords by the game
    pointer: { x: 0, y: 0 },
    pointerDown: false,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    Space: 'shoot',
    KeyX: 'pass', KeyZ: 'pass',
    KeyC: 'chip',
    KeyP: 'pause', Escape: 'pause',
    KeyR: 'restart',
    KeyM: 'mute',
  };

  function edge(action) {
    // A press that fires once per keydown, not while held.
    if (action === 'shoot') state.shootPressed = true;
    if (action === 'pass') state.passPressed = true;
    if (action === 'chip') state.chipPressed = true;
    if (action === 'pause') state.pausePressed = true;
    if (action === 'restart') state.restartPressed = true;
    if (action === 'mute') state.mutePressed = true;
  }

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'shoot'].includes(action)) e.preventDefault();
    if (!e.repeat) edge(action);
    keys.add(action);
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.pointer.x = e.clientX - r.left;
    state.pointer.y = e.clientY - r.top;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    state.pointer.x = e.clientX - r.left;
    state.pointer.y = e.clientY - r.top;
    state.pointerDown = true;
    state.click = { x: state.pointer.x, y: state.pointer.y };
  });
  window.addEventListener('pointerup', () => { state.pointerDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function poll() {
    const left = keys.has('left') ? -1 : 0;
    const right = keys.has('right') ? 1 : 0;
    const up = keys.has('up') ? -1 : 0;
    const down = keys.has('down') ? 1 : 0;
    state.moveX = left + right;
    state.moveY = up + down;
    state.sprint = keys.has('sprint');
  }

  function consumeEdges() {
    const edges = {
      shoot: state.shootPressed,
      pass: state.passPressed,
      chip: state.chipPressed,
      pause: state.pausePressed,
      restart: state.restartPressed,
      mute: state.mutePressed,
    };
    state.shootPressed = false;
    state.passPressed = false;
    state.chipPressed = false;
    state.pausePressed = false;
    state.restartPressed = false;
    state.mutePressed = false;
    return edges;
  }

  function consumeClick() {
    const c = state.click;
    state.click = null;
    state.clickWorld = null;
    return c;
  }

  return { state, poll, consumeEdges, consumeClick };
}
