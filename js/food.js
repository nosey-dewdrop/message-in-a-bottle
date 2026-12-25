// food.js, crumbs for the fish. A touch drops a pinch, it sinks slowly until somebody eats it.
window.Food = (() => {
  'use strict';
  const COLORS = ['#ffd98a', '#f0a65a', '#c9743c'];
  const PINCH = 7,
    MOST = 90,
    LASTS = 26; // seconds
  let crumbs = [];

  function drop(x, y) {
    for (let i = 0; i < PINCH; i++)
      crumbs.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 10,
        fall: 0,
        sink: 7 + Math.random() * 7,
        turn: Math.random() * 6.3,
        age: 0,
        color: COLORS[i % COLORS.length],
      });
    crumbs = crumbs.slice(-MOST);
  }
  // quick through the air, slow and swaying in the water, still on the sand
  function move(seconds, waterAt, groundAt) {
    for (const c of crumbs) {
      c.age += seconds;
      c.wet = c.y > waterAt(c.x);
      c.fall = c.wet ? c.sink : c.fall + 300 * seconds;
      if (c.y < groundAt(c.x) + 1) {
        c.y += c.fall * seconds;
        if (c.wet) c.x += Math.sin(c.age * 2 + c.turn) * 4 * seconds;
      }
    }
    crumbs = crumbs.filter(c => !c.eaten && c.age < LASTS);
  }
  function draw(ctx) {
    for (const c of crumbs) {
      ctx.fillStyle = c.color;
      ctx.fillRect(Math.round(c.x), Math.round(c.y), 2, 2);
    }
  }
  // the closest crumb in the water, own is a number of the fish so that not all want the same one
  function closest(x, y, own) {
    let best = null,
      least = Infinity;
    crumbs.forEach((c, i) => {
      if (!c.wet || c.eaten) return;
      const far = Math.hypot(c.x - x, c.y - y) + ((i * 7 + own * 3) % 5) * 9;
      if (far < least) [best, least] = [c, far];
    });
    return best;
  }
  return { drop, move, draw, closest, count: () => crumbs.length };
})();
