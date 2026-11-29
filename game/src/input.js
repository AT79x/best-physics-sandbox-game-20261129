// ROKET GRAVITASI — keyboard + mouse state, shared by the world and the
// renderer. Buttons are plain rects; hit-testing lives here so the game
// and the tests agree on what a click means.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // keys pressed since last frame (consumed by poll)
    mouse: { x: 0, y: 0, down: false, clicked: false, wheel: 0 },
    // Buttons registered this frame: {id, x, y, w, h, onClick}.
    buttons: [],
  };

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      input.keys.add(e.code);
      input.pressed.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  const toLocal = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = toLocal(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLocal(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.mouse.wheel += e.deltaY;
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  input.down = (code) => input.keys.has(code);
  input.wasPressed = (code) => input.pressed.has(code);
  input.endFrame = () => {
    input.pressed.clear();
    input.mouse.clicked = false;
    input.mouse.wheel = 0;
    input.buttons.length = 0;
  };
  // Register a button for this frame and fire its handler on click.
  input.button = (id, x, y, w, h, onClick) => {
    input.buttons.push({ id, x, y, w, h });
    const m = input.mouse;
    if (m.clicked && m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h) {
      onClick();
      return true;
    }
    return false;
  };
  input.hover = (x, y, w, h) => {
    const m = input.mouse;
    return m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  };
  return input;
}
