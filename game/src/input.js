// input.js — keyboard state for live play. Queues discrete lane moves so a quick
// double-tap doesn't get eaten between frames.
export function createInput() {
  const keys = {};
  let moveQueue = 0;
  let jumpQueued = false;

  window.addEventListener('keydown', (e) => {
    if (e.repeat) { keys[e.code] = true; return; }
    keys[e.code] = true;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveQueue -= 1;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') moveQueue += 1;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') jumpQueued = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  return {
    poll() {
      const move = Math.sign(moveQueue);
      moveQueue -= move;
      const jump = jumpQueued;
      jumpQueued = false;
      return { move, jump };
    },
    keys,
  };
}
