// bottle.js, the bottle with its rolled letter. It is drawn again for every size and every angle, never turned.
window.Bottle = (() => {
  'use strict';
  const { surface, tone, hash, dither, clamp } = Pixel;

  // calls paint(u, v, x, y) for every pixel, u along the thing and v across it
  function turned(size, angle, paint) {
    const s = surface(size, size),
      half = size / 2,
      cos = Math.cos(angle),
      sin = Math.sin(angle);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const dx = x + 0.5 - half,
          dy = y + 0.5 - half,
          color = paint(dx * cos + dy * sin, -dx * sin + dy * cos, x, y);
        if (color) s.dot(x, y, color);
      }
    return s;
  }
  function memo(make) {
    const kept = new Map();
    return (...key) => {
      const name = key.join();
      if (!kept.has(name)) kept.set(name, make(...key));
      return kept.get(name);
    };
  }

  // ---------------------------------------------------------------- the bottle
  const GLASSES = [
    ['#123f3c', '#1f5d55', '#2f7d6d', '#4b9f86', '#7dc4a3', '#b7e4c4', '#f2fff0'], // green
    ['#4a230f', '#74391a', '#a3572a', '#cb7f3c', '#e8aa5c', '#f8d594', '#fff8e4'], // amber
    ['#142a63', '#1f4488', '#3166ae', '#5290d0', '#86b9e6', '#bfe0f5', '#f4fcff'], // blue
    ['#3f6675', '#5f8d9a', '#86b3b9', '#abd0d1', '#cbe5e2', '#e4f5ef', '#ffffff'], // clear
    ['#57233f', '#85395d', '#b5577d', '#d8809c', '#efabba', '#fbd3d6', '#fff6f4'], // rose
  ];
  const neck = (u, thin) => (u < 25 ? thin : u < 28 ? thin + 1.3 : 0);
  const round = (u, foot, wide) => (u < foot + 5 ? wide * Math.sqrt(Math.max(0, 1 - ((foot + 5 - u) / 6) ** 2)) : wide);
  // how wide each bottle is at u, from its foot to its mouth
  const SHAPES = [
    {
      foot: -27,
      wide: u => (u < 8 ? round(u, -27, 10.5) : u < 17 ? 10.5 - 6.6 * Math.sin(((u - 8) / 9) * 1.571) : neck(u, 3.9)),
    },
    {
      foot: -27,
      wide: u => (u < 2.5 ? Math.sqrt(Math.max(0, 256 - (u + 12) ** 2)) : u < 6 ? 6.6 - (u - 2.5) * 0.7 : neck(u, 4.2)),
    },
    { foot: -22, wide: u => (u < 6 ? round(u, -22, 13) : u < 11 ? 13 - (u - 6) * 1.7 : neck(u, 4.6)) },
    { foot: -28, wide: u => (u < 4 ? round(u, -28, 7.6) : u < 19 ? 7.6 - (u - 4) * 0.29 : neck(u, 3.3)) },
    { foot: -26, wide: u => (u < 15 ? Math.min(round(u, -26, 14), 14 - (u + 21) * 0.27) : neck(u, 4.1)) },
  ];
  // size 1 is the bottle at your feet, a smaller one is far away and drawn again
  const bottle = memo((angle, full, cork, size = 1, kind = 0) => {
    // the shape and the glass go round at different speeds, so neighbours are never twins
    const { foot, wide: width } = SHAPES[kind % 5],
      GLASS = GLASSES[(kind + Math.floor(kind / 5) * 2) % 5];
    const lightAcross = -Math.sin(angle) * -0.55 + Math.cos(angle) * -0.83;
    return turned(Math.ceil(76 * size), angle, (far, off, x, y) => {
      const u = far / size,
        v = off / size;
      const wide = width(u);
      if (cork && u >= 26 && u < 33 && Math.abs(v) < 3.4)
        return tone('rope', 3.2 + (v / 3.4) * lightAcross * 1.6 - (hash(x, y, 3) < 0.2 ? 1 : 0));
      if (Math.abs(v) > wide || !wide) return null;
      const side = v / wide,
        light = side * lightAcross;
      if (Math.abs(side) > 1 - 1.3 / size / wide || u < foot + 1.2) return GLASS[light > 0.3 ? 3 : 1];
      if (u > 25) return GLASS[light > 0.2 ? 5 : 3];
      // the rolled letter with its ribbon
      if (full && u > -19 && u < 6 && Math.abs(v) < Math.min(5.6, wide - 1.8)) {
        if (Math.abs(u + 6.5) < 1.6) return tone('red', 3 + light * 2.2);
        if (u > 4.4) return tone('cloth', Math.abs(Math.hypot(v, 0) - 3) < 0.8 ? 1 : 3);
        return tone('cloth', 3.7 + (v / 5.6) * lightAcross * 1.5 - (Math.abs(v - 1.4) < 0.5 ? 1 : 0));
      }
      // two streaks of light on the glass
      if (light > 0.42 && light < 0.6 && u > -20 && u < 9 && (u < 0 || u > 3)) return GLASS[6];
      if (light < -0.5 && light > -0.66 && u > -14 && u < -2) return GLASS[4];
      return GLASS[clamp(Math.round(2.5 + light * 1.7 + (dither(x, y) - 0.5) * 0.5), 1, 5)];
    }).canvas();
  });

  // a one pixel outline of the thing itself, for the hand that is over it
  const outlines = new WeakMap();
  function outline(canvas) {
    if (outlines.has(canvas)) return outlines.get(canvas);
    const w = canvas.width,
      h = canvas.height,
      from = canvas.getContext('2d').getImageData(0, 0, w, h).data,
      s = surface(w, h);
    const full = (x, y) => x >= 0 && y >= 0 && x < w && y < h && from[(y * w + x) * 4 + 3] > 60;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (!full(x, y) && (full(x + 1, y) || full(x - 1, y) || full(x, y + 1) || full(x, y - 1)))
          s.dot(x, y, '#fffaf0');
    const made = s.canvas();
    outlines.set(canvas, made);
    return made;
  }
  return { draw: bottle, outline };
})();
