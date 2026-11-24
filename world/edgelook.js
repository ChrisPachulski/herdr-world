// Looking round with a free cursor. In a seat and beside a planet the cursor has to stay
// free for the buttons on screen, so the view cannot follow every move of the mouse.
// Instead, holding the cursor near an edge of the view turns the head that way, faster the
// closer it is to the edge. Over a panel, off the window, or with the mouse captured,
// nothing turns: captured, the mouse turns the view itself.

const EDGE = 0.78;                                  // from here out to the edge of the view, the head turns
const RATE = { yaw: 1.5, pitch: 0.9 };              // radians a second at the very edge

export function createEdgeLook(canvas) {
  let at = null;                                    // where the cursor is over the view, -1..1 each way; null when not over it

  document.addEventListener('pointermove', (event) => {
    if (event.target !== canvas || document.pointerLockElement === canvas || event.buttons) {
      at = null;
      return;
    }
    const box = canvas.getBoundingClientRect();
    at = { x: ((event.clientX - box.left) / box.width) * 2 - 1, y: ((event.clientY - box.top) / box.height) * 2 - 1 };
  });
  document.documentElement.addEventListener('pointerleave', () => {
    at = null;
  });
  window.addEventListener('blur', () => {
    at = null;
  });
  document.addEventListener('pointerlockchange', () => {
    at = null;
  });

  const push = (n) => {
    const k = Math.min(1, Math.max(0, (Math.abs(n) - EDGE) / (1 - EDGE)));
    return Math.sign(n) * k * k;
  };

  return {
    // How far to turn the head this frame: a yaw to add (left is positive) and a pitch to add (up is positive).
    turn(dt) {
      if (!at) return { yaw: 0, pitch: 0 };
      return { yaw: -push(at.x) * RATE.yaw * dt, pitch: -push(at.y) * RATE.pitch * dt };
    },
    // True while the cursor sits in the band that turns the view.
    turning: () => !!at && (Math.abs(at.x) > EDGE || Math.abs(at.y) > EDGE),
  };
}
