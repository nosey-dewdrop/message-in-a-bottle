// note.js, the sheet is taken anywhere on it and carried, a letter also changes its size from its four corners.
window.Note = (() => {
  'use strict';
  const LEAST = { width: 220, height: 84 },
    WIDEST = 700,
    EDGE = 8,
    MENU = 60,
    SLACK = 5; // a finger that moved less than this only touched
  const between = (value, least, most) => Math.max(least, Math.min(most, value));

  function create(paper, redraw) {
    let dx = 0,
      dy = 0,
      asked = 0;
    const put = () => paper.style.setProperty('translate', `${dx}px ${dy}px`);
    // the screen shows one picture at a time, more work than that is only a delay
    function soon(act) {
      cancelAnimationFrame(asked);
      asked = requestAnimationFrame(act);
    }
    // calls move(x, y) with the way from the first touch until the finger goes up
    function follow(event, name, move) {
      const from = [event.clientX, event.clientY],
        id = event.pointerId;
      let began = false;
      const go = e => {
        if (e.pointerId !== id) return;
        const x = e.clientX - from[0],
          y = e.clientY - from[1];
        if (!began && Math.hypot(x, y) < SLACK) return;
        if (!began) {
          began = true;
          document.body.classList.add(name);
          getSelection()?.removeAllRanges();
        }
        e.preventDefault();
        soon(() => move(x, y));
      };
      const end = e => {
        if (e.pointerId !== id) return;
        document.body.classList.remove(name);
        for (const [type, act] of Object.entries(acts)) removeEventListener(type, act);
      };
      const acts = { pointermove: go, pointerup: end, pointercancel: end };
      for (const [type, act] of Object.entries(acts)) addEventListener(type, act);
    }
    // how far it may still go, never under the menu and never off the screen
    function room() {
      const r = paper.getBoundingClientRect();
      return {
        x: [dx + EDGE - r.left, Math.max(dx + EDGE - r.left, dx + innerWidth - EDGE - r.right)],
        y: [dy + MENU - r.top, Math.max(dy + MENU - r.top, dy + innerHeight - EDGE - r.bottom)],
      };
    }
    paper.addEventListener('pointerdown', event => {
      const text = event.target.closest('textarea');
      // words that are written can be selected, an empty letter is only paper
      if (event.target.closest('button, a, .corner') || text?.value) return;
      const start = [dx, dy],
        free = room();
      follow(event, 'carrying', (x, y) => {
        dx = between(start[0] + x, ...free.x);
        dy = between(start[1] + y, ...free.y);
        put();
      });
    });

    // toRight and toDown say which corner it is, 1 or -1
    function grow(event, text, toRight, toDown) {
      const box = paper.getBoundingClientRect(),
        start = { width: box.width, height: text.offsetHeight, dx, dy },
        sideways = toRight > 0 ? innerWidth - EDGE - box.left : box.right - EDGE,
        upright = toDown > 0 ? innerHeight - EDGE - box.bottom : box.top - MENU,
        most = { width: Math.min(WIDEST, sideways), height: start.height + Math.max(0, upright) };
      event.preventDefault();
      follow(event, 'growing', (x, y) => {
        const width = between(start.width + x * toRight, LEAST.width, most.width),
          height = between(start.height + y * toDown, LEAST.height, most.height);
        paper.style.width = width + 'px';
        text.style.height = height + 'px';
        // the sheet hangs from its middle, so half of the growth goes back
        dx = start.dx + ((width - start.width) / 2) * toRight;
        dy = start.dy + ((height - start.height) / 2) * toDown;
        put();
        redraw();
      });
    }
    function corners(text) {
      return [
        ['right low', 1, 1],
        ['left low', -1, 1],
        ['left high', -1, -1],
      ].map(([name, toRight, toDown]) => {
        const made = document.createElement('div');
        made.className = `corner ${name}`;
        made.setAttribute('aria-hidden', 'true');
        made.onpointerdown = event => grow(event, text, toRight, toDown);
        return made;
      });
    }
    function reset() {
      dx = dy = 0;
      paper.style.width = '';
      put();
    }
    addEventListener('resize', () => {
      if (paper.hidden) return;
      const free = room();
      dx = between(dx, ...free.x);
      dy = between(dy, ...free.y);
      put();
    });
    return { corners, reset };
  }
  return { create };
})();
