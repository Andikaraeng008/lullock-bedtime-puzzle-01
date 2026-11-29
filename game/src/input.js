// The hand: drag the ring with mouse or touch, or turn it with the arrow keys.
// Space begins and begins again; M quiets the sound. Every action is gentle:
// the ring answers the hand, it never jumps.
export const ACTION_CONFIRM = 1;
export const ACTION_MUTE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas) {
  const input = {
    keys: { left: false, right: false },
    dragAngle: null, // pointer angle around the ring's centre while dragging
    dragTurn: 0, // turn speed the drag asks for this frame, radians per second
    actions: 0,
    pointerDown: false,
  };

  function pointerAngle(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    return Math.atan2(y, x);
  }

  canvas.addEventListener('pointerdown', (event) => {
    input.pointerDown = true;
    input.dragAngle = pointerAngle(event);
    input.actions |= ACTION_CONFIRM;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!input.pointerDown || input.dragAngle === null) return;
    const angle = pointerAngle(event);
    let gap = angle - input.dragAngle;
    if (gap > Math.PI) gap -= Math.PI * 2;
    if (gap < -Math.PI) gap += Math.PI * 2;
    // The drag's turn speed is the angle moved since the last event, per second.
    input.dragTurn = gap / (1 / 60);
    input.dragAngle = angle;
  });
  function endDrag() {
    input.pointerDown = false;
    input.dragAngle = null;
    input.dragTurn = 0;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.key === 'ArrowLeft') {
      input.keys.left = true;
      event.preventDefault();
    } else if (event.key === 'ArrowRight') {
      input.keys.right = true;
      event.preventDefault();
    } else if (event.key === ' ' || event.key === 'Enter') {
      input.actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.key === 'm' || event.key === 'M') {
      input.actions |= ACTION_MUTE;
    } else if (event.key === 'r' || event.key === 'R') {
      input.actions |= ACTION_RESTART;
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === 'ArrowLeft') input.keys.left = false;
    else if (event.key === 'ArrowRight') input.keys.right = false;
  });
  return input;
}

/** Take this frame's one-shot actions, clearing them as they are read. */
export function takeActions(input) {
  const taken = input.actions;
  input.actions = 0;
  return taken;
}

/** The turn speed the hand asks for this frame: drag first, then the keys. */
export function turnRequest(input, keyTurn) {
  if (input.pointerDown && input.dragTurn !== 0) return input.dragTurn;
  return keyTurn(input.keys.left, input.keys.right);
}
