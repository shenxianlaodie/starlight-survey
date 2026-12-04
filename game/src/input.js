// Keyboard and mouse input: thrust on WASD or arrows, E or Space to scan, P to pause,
// Enter/Space/click to confirm, and a click on the star map sets a navigation target.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;

const THRUST_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let navClick = null;

  function key(code) {
    return held.has(code);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    if (event.code === 'KeyE' || event.code === 'Space') actions |= ACTION_SCAN;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    navClick = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  return {
    /** The thrust direction this frame, as a unit-ish {x, y} (0, 0 when no key is held). */
    thrust() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = THRUST_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0, on: false };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len, on: true };
    },
    scanning() {
      return key('KeyE') || key('Space');
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A screen-space click since the last read, or null. */
    takeNavClick() {
      const click = navClick;
      navClick = null;
      return click;
    },
  };
}
