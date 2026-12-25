// throw.js, the visitor's bottle: first in the hand, then in the air, then it is the sea's.
window.Throw = (() => {
  'use strict';
  const GRAVITY = 420,
    FASTEST = 460,
    REACH = 34; // how far from the bottle a finger may be

  function create({ x, y, kind }) {
    const b = { x, y, kind, state: 'held', angle: -1, spin: 0, vx: 0, vy: 0, trail: [], grip: null };
    b.isNear = (px, py) => b.state === 'held' && Math.hypot(px - b.x, py - b.y) < REACH;
    b.take = (px, py) => {
      b.grip = [b.x - px, b.y - py];
      b.trail = [[px, py, performance.now()]];
      b.moved = 0;
    };
    b.carry = (px, py) => {
      const last = b.trail[b.trail.length - 1];
      b.moved += Math.hypot(px - last[0], py - last[1]);
      b.x = px + b.grip[0];
      b.y = py + b.grip[1];
      b.trail.push([px, py, performance.now()]);
      b.trail = b.trail.filter(t => performance.now() - t[2] < 110);
    };
    b.letGo = () => {
      const first = b.trail[0],
        last = b.trail[b.trail.length - 1],
        seconds = Math.max(0.03, (performance.now() - (first?.[2] ?? 0)) / 1000);
      b.grip = null;
      if (b.moved < 5 || b.trail.length < 2) return b.moved < 5 && b.toss();
      const speed = [(last[0] - first[0]) / seconds, (last[1] - first[1]) / seconds],
        slower = Math.min(1, FASTEST / Math.max(1, Math.hypot(...speed)));
      fly(speed[0] * slower, speed[1] * slower);
    };
    // a tap or the enter key throws it too
    b.toss = () => fly(46, -170);
    function fly(vx, vy) {
      Object.assign(b, { state: 'air', vx, vy, spin: vx * 0.035 });
    }
    // returns true in the moment it meets the water
    b.move = (seconds, waterAt, width) => {
      if (b.state !== 'air') return false;
      b.vy += GRAVITY * seconds;
      b.x += b.vx * seconds;
      b.y += b.vy * seconds;
      b.angle += b.spin * seconds;
      if (b.x < 14 || b.x > width - 14) {
        b.vx *= -0.5;
        b.x = Math.max(14, Math.min(width - 14, b.x));
      }
      if (b.y < waterAt(b.x) || (b.vy < 0 && b.y < waterAt(b.x) + 6)) return false;
      b.state = 'water';
      b.from = b.angle;
      return true;
    };
    return b;
  }
  return { create };
})();
