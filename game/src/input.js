// Keyboard and mouse flight controls. Axes are deliberately conventional for
// a chase-view arcade flyer: W / ArrowUp climbs, S / ArrowDown descends,
// A/D bank and turn. Holding the mouse button steers toward the pointer.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    pitch: 0, bank: 0, throttleDelta: 0, boost: false,
    pressed: new Set(), mouseSteer: null,
  };
  const handled = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

  window.addEventListener('keydown', (event) => {
    if (handled.includes(event.code)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  let pointerDown = false;
  canvas.addEventListener('pointerdown', (event) => {
    pointerDown = true;
    input.pressed.add('Pointer');
    updatePointer(event);
  });
  window.addEventListener('pointerup', () => { pointerDown = false; input.mouseSteer = null; });
  canvas.addEventListener('pointermove', (event) => { if (pointerDown) updatePointer(event); });
  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseSteer = {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
    };
  }

  input.poll = function pollControls() {
    const down = (...codes) => codes.some((code) => keys.has(code));
    input.pitch = (down('KeyW', 'ArrowUp') ? 1 : 0) + (down('KeyS', 'ArrowDown') ? -1 : 0);
    input.bank = (down('KeyD', 'ArrowRight') ? 1 : 0) + (down('KeyA', 'ArrowLeft') ? -1 : 0);
    input.throttleDelta =
      (down('ShiftLeft', 'ShiftRight', 'Equal', 'NumpadAdd') ? 1 : 0)
      + (down('ControlLeft', 'ControlRight', 'Minus', 'NumpadSubtract') ? -1 : 0);
    input.boost = down('Space');
    if (input.mouseSteer && input.pitch === 0 && input.bank === 0) {
      input.bank = Math.max(-1, Math.min(1, input.mouseSteer.x * 1.6));
      input.pitch = Math.max(-1, Math.min(1, -input.mouseSteer.y * 1.6));
    }
    return input;
  };
  input.consumePressed = function consumePressed() {
    const pressed = new Set(input.pressed);
    input.pressed.clear();
    return pressed;
  };
  return input;
}
