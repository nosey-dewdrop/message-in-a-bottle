// note.js, the sheet can be taken and carried anywhere, a letter also grows and shrinks from its corner.
window.Note = (() => {
  'use strict';
  const LEAST = { width: 220, height: 84 };
  const between = (value, least, most) => Math.max(least, Math.min(most, value));

  function create(paper, redraw) {
    let dx = 0,
      dy = 0;
    const put = () => {
      paper.style.setProperty('--dx', dx + 'px');
      paper.style.setProperty('--dy', dy + 'px');
    };
    // calls move(x, y) with the way from the first touch until the finger goes up
    function follow(event, move) {
      const from = [event.clientX, event.clientY],
        target = event.currentTarget,
        go = e => move(e.clientX - from[0], e.clientY - from[1]);
      event.preventDefault();
      target.setPointerCapture(event.pointerId);
      target.addEventListener('pointermove', go);
      const end = () => target.removeEventListener('pointermove', go);
      target.addEventListener('pointerup', end, { once: true });
      target.addEventListener('pointercancel', end, { once: true });
    }
    // never under the menu and never off the screen
    function keepInside() {
      const r = paper.getBoundingClientRect();
      dx += Math.max(0, 8 - r.left) - Math.max(0, r.right - innerWidth + 8);
      dy += Math.max(0, 60 - r.top) - Math.max(0, r.bottom - innerHeight + 8);
      put();
    }
    paper.addEventListener('pointerdown', event => {
      if (event.target.closest('textarea, button, a, .corner')) return;
      const start = [dx, dy];
      follow(event, (x, y) => {
        [dx, dy] = [start[0] + x, start[1] + y];
        put();
        keepInside();
      });
    });

    function corner(text) {
      const made = document.createElement('div');
      made.className = 'corner';
      made.setAttribute('aria-hidden', 'true');
      made.onpointerdown = event => {
        const box = paper.getBoundingClientRect(),
          start = { width: box.width, height: text.offsetHeight, dx, dy },
          most = { width: innerWidth - 8 - box.left, height: text.offsetHeight + innerHeight - 8 - box.bottom };
        follow(event, (x, y) => {
          const width = between(start.width + x, LEAST.width, most.width),
            height = between(start.height + y, LEAST.height, most.height);
          paper.style.width = width + 'px';
          text.style.height = height + 'px';
          // the sheet hangs from its middle, so half of the growth goes back
          dx = start.dx + (width - start.width) / 2;
          dy = start.dy + (height - start.height) / 2;
          put();
          redraw();
        });
      };
      return made;
    }
    function reset() {
      dx = dy = 0;
      paper.style.width = '';
      put();
    }
    addEventListener('resize', () => paper.hidden || keepInside());
    return { corner, reset };
  }
  return { create };
})();
