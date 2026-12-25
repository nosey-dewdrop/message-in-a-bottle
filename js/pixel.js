// pixel.js, the engine for walkable pixel worlds, taken from Sunflower. A plain script, all of it is window.Pixel.
//
//   const world = Pixel.scene(canvas, { width: 760, height: 350, paint, walkable, person, start });
//   world.add({ name: 'fener', verb: 'yak', x: 300, y: 200, sprite: lantern, touch(world, thing) { } });
//
// One unit is one art pixel. Light comes from the top left, shadows lean to plum, highlights to cream.
//
//   Pixel.room(canvas)      the size of a world that fills the screen and never slides, for options of the scene
//   world.walkTo(x, y, then), world.goTo(thing, then), world.sit(seat), world.show('wave', 1.4), world.hop()
//   world.setMood({ tint, dark }, seconds), world.effect(kind, x, y, options), world.find(id)
//   world.boxOf(thing)      its box on the screen, for a window that opens beside it
//   world.destroy()         takes listeners, names and the clock away, before the same canvas gets a new world
window.Pixel = (() => {
  'use strict';
  // for names, numbers and everything that is read. Pixelify Sans is for titles, there a C looks like a 0 and a G like
  // an 8. These fonts are on every computer and have the Turkish letters. A page takes another with :root { --read: }
  const READ = 'var(--read, "Avenir Next", "Segoe UI", system-ui, sans-serif)';

  // ------------------------------------------------------------ colours
  // every ramp goes from dark to light and changes its hue on the way
  const ramps = {
    ink: ['#1c1526', '#2b2036', '#3d2f49', '#554360'],
    wood: ['#2e1a16', '#4c2c20', '#6f432a', '#945f36', '#b97f48', '#d7a468', '#f0c993'],
    driftwood: ['#33292f', '#54454a', '#786667', '#9c8a84', '#bdad9f', '#d8cbb8', '#efe6d3'],
    stone: ['#2d2839', '#484258', '#686379', '#8b8798', '#b0acb5', '#d2cecf', '#efeae2'],
    sand: ['#6e4437', '#976349', '#be885e', '#dcae79', '#eecb94', '#f8e0b2', '#fff2d2'],
    soil: ['#2a1812', '#45291b', '#663f27', '#875733', '#a97343', '#c8955a', '#e3b97c'],
    grass: ['#1c3524', '#2b5129', '#41702d', '#5f8f33', '#82aa3c', '#a6c250', '#cedb78'],
    leaf: ['#15321f', '#214a29', '#316530', '#468237', '#64a042', '#8ebd52', '#bcd970'],
    forest: ['#0c1c22', '#12292b', '#1a3d33', '#25553a', '#376f40', '#538a47', '#7aa851'],
    sage: ['#23382f', '#375243', '#527054', '#749064', '#9db07a', '#c5cc96', '#e6e4bc'],
    water: ['#12304a', '#1b4a63', '#266678', '#37858c', '#58a89f', '#8fcbb4', '#d2ecd2'],
    glass: ['#24474b', '#3a6b68', '#5c9187', '#8bb8a6', '#bcdac4', '#e3f1dd', '#fbfff2'],
    cloth: ['#7f6c62', '#a8937f', '#cdb99d', '#e4d4b8', '#f3e8d0', '#fcf6e6'],
    rope: ['#4d3324', '#7a5637', '#a67e4f', '#cba36b', '#e6c88f', '#f6e4b8'],
    brass: ['#5a3a0c', '#8e6016', '#c08c26', '#e2b840', '#f6d872', '#fff0b0'],
    clay: ['#45191b', '#6a2723', '#90372b', '#b04c33', '#c9663e', '#de8650', '#efa96c'],
    red: ['#4f1216', '#821f23', '#b9352c', '#de583a', '#f2845a', '#ffb489'],
    rose: ['#5e1f33', '#97344f', '#c8526e', '#e57f92', '#f5aeb4', '#ffdcd8'],
    teal: ['#14292f', '#1f444a', '#2f6365', '#4a8581', '#74a89c', '#a8cbb9', '#dbeadb'],
    blue: ['#222464', '#353f99', '#4e5fc4', '#7287de', '#9fb3f0', '#d0dbfa'],
    violet: ['#33215a', '#523787', '#7556b0', '#9a7ed2', '#c3abec', '#e6dafa'],
    yellow: ['#5e360c', '#9c5e18', '#d39222', '#f0c03a', '#ffe070', '#fff3c0'],
    orange: ['#5e260c', '#9c4319', '#d46c26', '#f09640', '#ffc070', '#ffe2b4'],
    white: ['#7a6c7c', '#a898a8', '#cdbfc8', '#e8dde2', '#f7f0f0', '#fffdfb'],
  };

  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const rampOf = ramp => (typeof ramp === 'string' ? ramps[ramp] : ramp);
  // tone('sand', 3) is one step of a ramp, numbers outside the ramp stop at its ends
  const tone = (ramp, step) => {
    const list = rampOf(ramp);
    return list[clamp(Math.round(step), 0, list.length - 1)];
  };

  // 'sand3' or '#aabbcc' or [r, g, b] becomes [r, g, b]
  const known = new Map();
  function rgb(color) {
    if (typeof color !== 'string') return color;
    if (!known.has(color)) known.set(color, readColor(color));
    return known.get(color);
  }
  function readColor(color) {
    const named = /^([a-z]+)(\d)$/i.exec(color);
    const hex = color[0] === '#' ? color : tone(named[1], +named[2]);
    return [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
  }
  const mix = (a, b, part) => rgb(a).map((value, i) => Math.round(value + (rgb(b)[i] - value) * part));
  const css = (color, alpha = 1) => `rgba(${rgb(color).join(',')},${alpha})`;

  // a whole ramp from one colour, cool plum at the dark end, warm cream at the light end
  function rampFrom(base) {
    const darker = [0.72, 0.5, 0.25].map(part => mix(base, '#2a1c42', part));
    const lighter = [0.28, 0.52, 0.76].map(part => mix(base, '#fff3d6', part));
    return [...darker, rgb(base), ...lighter];
  }

  // ------------------------------------------------------------ chance
  // the same seed always gives the same drawing
  function random(seed) {
    let state =
      (typeof seed === 'string' ? [...seed].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) | 0, 7) : seed) >>> 0;
    const next = () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.between = (low, high) => low + next() * (high - low);
    next.whole = (low, high) => low + Math.floor(next() * (high - low + 1));
    next.pick = list => list[Math.floor(next() * list.length)];
    next.chance = part => next() < part;
    return next;
  }
  function hash(x, y, seed = 0) {
    let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y, seed = 0) {
    const left = Math.floor(x),
      top = Math.floor(y),
      fx = x - left,
      fy = y - top;
    const u = fx * fx * (3 - 2 * fx),
      v = fy * fy * (3 - 2 * fy);
    const a = hash(left, top, seed),
      b = hash(left + 1, top, seed);
    const c = hash(left, top + 1, seed),
      d = hash(left + 1, top + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // patches of different sizes together, for grass, sand, water, clouds
  const patches = (x, y, seed = 0) =>
    noise(x, y, seed) * 0.6 + noise(x * 2.1, y * 2.1, seed + 7) * 0.28 + noise(x * 4.3, y * 4.3, seed + 13) * 0.12;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const dither = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

  // ------------------------------------------------------------ surface, everything is drawn on one of these
  const SHADOW = [0.42, 0.34, 0.56];

  class Surface {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.image = new ImageData(width, height);
      this.data = this.image.data;
    }
    at(x, y) {
      return x < 0 || y < 0 || x >= this.width || y >= this.height ? -1 : (y * this.width + x) * 4;
    }
    solid(x, y) {
      const i = this.at(x, y);
      return i >= 0 && this.data[i + 3] > 60;
    }
    get(x, y) {
      const i = this.at(Math.round(x), Math.round(y));
      return i < 0 ? null : [this.data[i], this.data[i + 1], this.data[i + 2]];
    }
    dot(x, y, color, alpha = 1) {
      const i = this.at(Math.round(x), Math.round(y));
      if (i < 0 || !color) return this;
      const c = rgb(color),
        d = this.data,
        part = d[i + 3] ? alpha : 1;
      for (let k = 0; k < 3; k++) d[i + k] += (c[k] - d[i + k]) * part;
      d[i + 3] = Math.max(d[i + 3], Math.round(alpha * 255));
      return this;
    }
    erase(x, y, width = 1, height = 1) {
      for (let j = y; j < y + height; j++)
        for (let i = x; i < x + width; i++) {
          if (this.at(i, j) >= 0) this.data[this.at(i, j) + 3] = 0;
        }
      return this;
    }
    rect(x, y, width, height, color, alpha) {
      for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) this.dot(x + i, y + j, color, alpha);
      return this;
    }
    row(x, y, length, color, alpha) {
      return this.rect(x, y, length, 1, color, alpha);
    }
    column(x, y, length, color, alpha) {
      return this.rect(x, y, 1, length, color, alpha);
    }
    line(x0, y0, x1, y1, color, alpha) {
      const steps = Math.max(Math.abs(Math.round(x1 - x0)), Math.abs(Math.round(y1 - y0)), 1);
      for (let i = 0; i <= steps; i++)
        this.dot(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, color, alpha);
      return this;
    }
    // color may be a function (x, y, nx, ny, d) where nx and ny run from -1 to 1 and d is 1 at the rim
    ellipse(cx, cy, rx, ry, color, alpha) {
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
          const nx = (x + 0.5 - cx) / rx,
            ny = (y + 0.5 - cy) / ry,
            d = nx * nx + ny * ny;
          if (d <= 1) this.dot(x, y, typeof color === 'function' ? color(x, y, nx, ny, d) : color, alpha);
        }
      return this;
    }
    // any shape from corner points, [[x, y], [x, y], ...]
    shape(points, color, alpha) {
      const inside = within(points),
        xs = points.map(p => p[0]),
        ys = points.map(p => p[1]);
      for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
        for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
          if (inside(x, y)) this.dot(x, y, typeof color === 'function' ? color(x, y) : color, alpha);
        }
      }
      return this;
    }
    // small things drawn by hand, rows(['.ab.', 'abba'], { a: 'red2', b: '#ffffff' }, x, y)
    rows(rows, colors, x = 0, y = 0, flip = false) {
      rows.forEach((row, j) =>
        [...row].forEach((letter, i) => {
          if (colors[letter]) this.dot(x + (flip ? row.length - 1 - i : i), y + j, colors[letter]);
        }),
      );
      return this;
    }
    stamp(other, x, y, flip = false) {
      for (let j = 0; j < other.height; j++)
        for (let i = 0; i < other.width; i++) {
          const from = (j * other.width + (flip ? other.width - 1 - i : i)) * 4,
            d = other.data;
          if (d[from + 3]) this.dot(x + i, y + j, [d[from], d[from + 1], d[from + 2]], d[from + 3] / 255);
        }
      return this;
    }
    // darker towards plum, never towards black
    shade(x, y, amount) {
      const i = this.at(Math.round(x), Math.round(y));
      if (i >= 0) for (let k = 0; k < 3; k++) this.data[i + k] *= 1 - (1 - SHADOW[k]) * amount;
      return this;
    }
    fade(x, y, alpha) {
      const i = this.at(Math.round(x), Math.round(y));
      if (i >= 0) this.data[i + 3] = Math.round(alpha * 255);
      return this;
    }
    lighten(x, y, amount, color = '#ffeec4') {
      const i = this.at(Math.round(x), Math.round(y));
      if (i >= 0 && this.data[i + 3])
        for (let k = 0; k < 3; k++) this.data[i + k] += (rgb(color)[k] - this.data[i + k]) * amount;
      return this;
    }
    // the outline is a darker step of the material itself, strong below and right, weak on the lit side
    edge(amount = 0.5) {
      const rim = [];
      for (let y = 0; y < this.height; y++)
        for (let x = 0; x < this.width; x++) {
          if (!this.solid(x, y)) continue;
          if (!this.solid(x + 1, y) || !this.solid(x, y + 1)) rim.push([x, y, amount]);
          else if (!this.solid(x - 1, y) || !this.solid(x, y - 1)) rim.push([x, y, amount * 0.35]);
        }
      rim.forEach(([x, y, k]) => this.shade(x, y, k));
      return this;
    }
    canvas() {
      const canvas = document.createElement('canvas');
      canvas.width = this.width;
      canvas.height = this.height;
      canvas.getContext('2d').putImageData(this.image, 0, 0);
      return canvas;
    }
  }
  const surface = (width, height) => new Surface(Math.ceil(width), Math.ceil(height));

  function within(points) {
    return (x, y) => {
      const px = x + 0.5,
        py = y + 0.5;
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i],
          [xj, yj] = points[j];
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };
  }

  // ------------------------------------------------------------ materials
  const LIGHT_X = -0.55,
    LIGHT_Y = -0.83;
  // how bright a round thing is at (nx, ny), 0 in the shadow, 1 in the light
  function litRound(nx, ny, d) {
    const facing = Math.sqrt(Math.max(0, 1 - Math.min(1, d)));
    return clamp(0.42 + (nx * LIGHT_X + ny * LIGHT_Y) * 0.62 + facing * 0.32, 0, 1);
  }

  // a lit lump, the base of stones, bushes, clouds. lobes make it knobbly, low and high choose the ramp steps
  function lump(s, cx, cy, rx, ry, ramp, o = {}) {
    const list = rampOf(ramp),
      low = o.low ?? 0,
      high = o.high ?? list.length - 1,
      seed = o.seed ?? 1;
    const turn = (seed % 97) * 0.37,
      lobes = o.lobes ?? 0,
      size = o.lobeSize ?? 0.14;
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
      for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
        const nx = (x + 0.5 - cx) / rx,
          ny = (y + 0.5 - cy) / ry,
          angle = Math.atan2(ny, nx);
        let reach = 1 + (hash(x, y, seed) - 0.5) * (o.rough ?? 0.12);
        if (lobes)
          reach += Math.sin(angle * lobes + turn) * size + Math.sin(angle * (lobes * 2 + 1) + turn * 2) * size * 0.4;
        const d = (nx * nx + ny * ny) / (reach * reach);
        if (d > 1) continue;
        const light = litRound(nx, ny, d) + (hash(x, y, seed + 3) - 0.5) * (o.grain ?? 0.08);
        let step = low + Math.round(light * (high - low) + (dither(x, y) - 0.5) * 0.3);
        if (d > 0.78) step += nx * LIGHT_X + ny * LIGHT_Y > 0.35 ? 1 : -1;
        s.dot(x, y, list[clamp(step, Math.max(0, low - 1), high)]);
      }
    return s;
  }

  // a cluster of leaves, light ticks on the lit side and dark ticks in the shade
  function leaves(s, cx, cy, r, o = {}) {
    const ramp = rampOf(o.ramp || 'leaf'),
      high = o.high ?? ramp.length - 1,
      low = o.low ?? 1,
      seed = o.seed ?? 1;
    const ry = r * (o.flat ?? 0.86),
      chance = random(seed * 31 + 7);
    lump(s, cx, cy, r, ry, ramp, {
      low,
      high,
      seed,
      lobes: 5 + (seed % 3),
      lobeSize: 0.16,
      rough: 0.22,
      grain: 0.2,
    });
    for (let n = Math.round(r * r * (o.ticks ?? 0.3)); n > 0; n--) {
      const angle = chance() * 6.283,
        far = Math.sqrt(chance()) * 0.85,
        nx = Math.cos(angle) * far,
        ny = Math.sin(angle) * far;
      const x = Math.round(cx + nx * r),
        y = Math.round(cy + ny * ry),
        light = nx * LIGHT_X + ny * LIGHT_Y;
      if (light > 0.15) s.dot(x, y, ramp[high - chance.whole(0, 1)]).dot(x + 1, y, ramp[high - 1]);
      else if (light < -0.2) s.dot(x, y, ramp[Math.max(0, low - chance.whole(0, 1))]);
      else
        s.dot(x, y, ramp[Math.round((low + high) / 2) + 1]).dot(
          x,
          y + 1,
          ramp[Math.max(0, Math.round((low + high) / 2) - 1)],
        );
    }
    return s;
  }

  // the crown of a tree or a big bush, many clusters from back to front over a dark mass
  function crown(s, cx, cy, rx, ry, o = {}) {
    const chance = random(o.seed ?? 1),
      small = o.small ?? 6,
      big = o.big ?? 11,
      list = [];
    const ramp = rampOf(o.ramp || 'leaf'),
      high = o.high ?? ramp.length - 1;
    for (let n = o.count ?? Math.round((rx * ry) / 45); n > 0; n--) {
      const angle = chance() * 6.283,
        far = Math.sqrt(chance()) * 0.92,
        r = chance.between(small, big);
      const x = cx + Math.cos(angle) * far * (rx - r * 0.6),
        y = cy + Math.sin(angle) * far * (ry - r * 0.5);
      list.push({ x, y, r, seed: chance.whole(1, 99999) });
    }
    lump(s, cx, cy + ry * 0.06, rx * 0.95, ry * 0.9, ramp, {
      low: 0,
      high: 2,
      seed: o.seed,
      lobes: 9,
      lobeSize: 0.08,
      rough: 0.2,
    });
    list
      .sort((a, b) => a.y - b.y)
      .forEach(k => {
        const down = (k.y - cy + ry) / (2 * ry);
        leaves(s, k.x, k.y, k.r, {
          ramp,
          seed: k.seed,
          low: down < 0.3 ? 2 : 1,
          high: down > 0.72 ? high - 1 : high,
          ticks: o.ticks,
        });
      });
    return s;
  }

  // a fan of blades, for grass, reeds and stems
  function tuft(s, x, y, height, o = {}) {
    const ramp = rampOf(o.ramp || 'grass'),
      chance = random(o.seed ?? x * 7 + y),
      count = o.count ?? chance.whole(3, 5);
    const low = o.low ?? 2,
      high = o.high ?? 5;
    for (let blade = 0; blade < count; blade++) {
      const lean = (blade - (count - 1) / 2) * (o.spread ?? 0.5) + chance.between(-0.3, 0.3);
      const tall = height * chance.between(0.6, 1);
      for (let i = 0; i < tall; i++) {
        const up = i / tall;
        s.dot(x + lean * i * 0.7 + lean * up * up * 2, y - i, tone(ramp, low + up * (high - low)));
      }
    }
    return s;
  }

  // boards with grain, knots and dark gaps. across: true lies them flat like a floor or a pier
  function wood(s, x, y, width, height, o = {}) {
    const ramp = rampOf(o.ramp || 'wood'),
      size = o.board ?? 6,
      chance = random(o.seed ?? x * 31 + y),
      base = o.step ?? 3;
    const paint = (along, over, color) =>
      o.across ? s.dot(x + along, y + over, color) : s.dot(x + over, y + along, color);
    const length = o.across ? width : height,
      depth = o.across ? height : width;
    for (let start = 0; start < depth; start += size) {
      const step = base + chance.pick([-1, 0, 0, 0, 1]) * (o.vary ?? 1),
        grain = chance.whole(1, Math.max(1, size - 3)),
        turn = chance() * 6;
      const cut = chance.whole(10, Math.max(12, length - 10)),
        knot = chance.whole(4, Math.max(5, length - 4)),
        knotted = chance.chance(0.35);
      for (let a = 0; a < length; a++)
        for (let b = 0; b < size && start + b < depth; b++) {
          let k = step;
          if (b === size - 1) k = step - 2;
          else if (o.cuts && a === cut) k = step - 2;
          else if (b === 0 && hash(a >> 1, start, 5) < 0.7) k = step + 1;
          else if (Math.round(grain + Math.sin(a * 0.13 + turn) * 1.1) === b && (a + start * 5) % 11 > 2) k = step - 1;
          else if (knotted && size > 4 && b === grain + 1 && Math.abs(a - knot) < 2) k = step - 2;
          paint(a, start + b, tone(ramp, k));
        }
    }
    return s;
  }

  // one stone with a cool shadow side, a lit top and a few cracks
  function stone(s, cx, cy, rx, ry, o = {}) {
    const ramp = rampOf(o.ramp || 'stone'),
      seed = o.seed ?? Math.round(cx * 7 + cy * 13),
      chance = random(seed);
    lump(s, cx, cy, rx, ry, ramp, {
      low: o.low ?? 1,
      high: o.high ?? 5,
      seed,
      lobes: 3,
      lobeSize: 0.1,
      rough: 0.16,
      grain: 0.22,
    });
    for (let n = Math.floor(rx / 5); n > 0; n--) {
      let x = cx + chance.between(-rx, rx) * 0.5,
        y = cy + chance.between(-0.3, 0.3) * ry;
      for (let i = chance.whole(2, 5); i > 0; i--) s.dot((x += chance.whole(-1, 1)), ++y, tone(ramp, 2));
    }
    if (o.moss)
      for (let n = rx * 2; n > 0; n--) {
        const x = Math.round(cx + chance.between(-0.8, 0.8) * rx),
          y = Math.round(cy - ry * chance.between(0.1, 0.8));
        if (s.solid(x, y)) s.dot(x, y, tone(o.moss, chance.whole(2, 5)));
      }
    return s;
  }

  // hanging or lying cloth. inside(x, y) cuts the shape, stripe is a second ramp
  function cloth(s, x, y, width, height, o = {}) {
    const ramp = rampOf(o.ramp || 'cloth'),
      other = o.stripe && rampOf(o.stripe),
      folds = o.folds ?? 9,
      wide = o.stripeWidth ?? 4;
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        if (o.inside && !o.inside(x + i, y + j)) continue;
        const wave = Math.sin(((i + Math.sin(j * 0.12) * 1.5) / folds) * 6.283);
        const step =
          (o.step ?? 4) +
          (wave > 0.55 ? 1 : wave < -0.5 ? -1 : 0) -
          (j > height - 3 ? 1 : 0) -
          (hash(i, j, 3) < 0.05 ? 1 : 0);
        s.dot(x + i, y + j, tone(other && Math.floor(i / wide) % 2 ? other : ramp, step));
      }
    return s;
  }

  // a sagging rope with two twisted strands
  function rope(s, x0, y0, x1, y1, sag = 4, ramp = 'rope') {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) + sag;
    for (let i = 0; i <= steps; i++) {
      const part = i / steps,
        y = y0 + (y1 - y0) * part + Math.sin(part * Math.PI) * sag;
      s.dot(x0 + (x1 - x0) * part, y, tone(ramp, i % 3 ? 3 : 1));
    }
    return s;
  }

  // a window pane, lit: true for a lamp behind it
  function glass(s, x, y, width, height, o = {}) {
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        const stripe = (i + j) % 9,
          down = j / height;
        const step = o.lit ? 4 - down * 1.4 + (i > width - 3 ? -1 : 0) : 2 + down * 1.6 + (stripe < 2 ? 1.6 : 0);
        s.dot(x + i, y + j, tone(o.lit ? 'yellow' : 'glass', step));
      }
    return s;
  }

  // the bare ground, patches of light and dark with small marks. inside(x, y) returns how light it is or null
  function ground(s, inside, o = {}) {
    const ramp = rampOf(o.ramp || 'grass'),
      seed = o.seed ?? 3,
      wide = o.wide ?? 26,
      blades = o.blades ?? true;
    for (let y = 0; y < s.height; y++)
      for (let x = 0; x < s.width; x++) {
        const base = inside(x, y);
        if (base === null) continue;
        let step = base + (patches(x / wide, y / (wide * 0.7), seed) - 0.5) * (o.contrast ?? 3);
        step += (patches(x / 7, y / 6, seed + 4) - 0.5) * (o.grain ?? 1.4) + (dither(x, y) - 0.5) * 0.55;
        const mark = hash(blades ? x : x >> 1, blades ? y >> 1 : y, seed + 1);
        if (mark > 0.94) step += 1.1;
        else if (mark < 0.05) step -= 1.1;
        s.dot(x, y, tone(ramp, step));
      }
    return s;
  }

  // water that repeats after one turn of phase (0 to 1). depth(x, y) is a ramp step or null,
  // horizon is the row where the sea ends, waves get smaller towards it.
  // give every picture of one animation the same memory object, then only the first picture is slow
  function water(s, depth, o = {}) {
    const ramp = rampOf(o.ramp || 'water'),
      phase = o.phase ?? 0,
      seed = o.seed ?? 5,
      horizon = o.horizon ?? -1e4;
    const still = ((o.memory ?? {}).drift ??= new Float32Array(s.width * s.height));
    for (let y = 0; y < s.height; y++) {
      const away = Math.max(0.012, (y + (o.top ?? 0) - horizon) / 90), // 0 at the horizon, 1 is near
        row = Math.log(away),
        near = clamp(away, 0.12, 1),
        long = Math.max(3, Math.round(11 * near));
      for (let x = 0; x < s.width; x++) {
        const base = depth(x, y);
        if (base === null) continue;
        const drift = (still[y * s.width + x] ||= patches((x - s.width / 2) / (44 * near), row * 11 + 90, seed));
        const swell = Math.sin(6.283 * (row * 5 - phase) + drift * 7 + x * 0.012);
        const spark = (hash(Math.floor((x + y * 5) / long), y, seed + 2) + phase) % 1;
        let step =
          base + (drift - 0.5) * 1.7 + (swell > 0.72 ? 0.7 : swell < -0.8 ? -0.5 : 0) + (dither(x, y) - 0.5) * 0.45;
        if (spark < 0.035) step += 1.6;
        s.dot(x, y, tone(ramp, step));
      }
    }
    return s;
  }

  // ------------------------------------------------------------ shadows that are painted into the ground
  function groundShadow(s, cx, cy, rx, ry, amount = 0.45) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
        if (d < 0.55 || (d < 1 && dither(x, y) < (1 - d) * 2)) s.shade(x, y, d < 0.55 ? amount : amount * 0.7);
      }
    return s;
  }

  // ------------------------------------------------------------ sprites, drawn once and kept
  const sprites = new Map();
  // footX and footY are the point that stands on the ground
  function sprite(key, width, height, footX, footY, draw) {
    if (!sprites.has(key)) {
      const s = surface(width, height);
      draw(s);
      sprites.set(key, toSprite(s, footX, footY));
    }
    return sprites.get(key);
  }
  const toSprite = (s, footX, footY) => ({
    canvas: s.canvas(),
    width: s.width,
    height: s.height,
    footX,
    footY,
    solid: (x, y) => s.solid(x, y),
    ...standing(s),
  });
  // where the drawing touches the ground, for the contact shadow, and its highest pixel, for the name
  function standing(s) {
    let left = s.width,
      right = 0,
      bottom = 0,
      top = s.height;
    const box = { left: s.width, right: 0 };
    for (let y = s.height - 1; y >= 0; y--)
      for (let x = 0; x < s.width; x++) {
        if (!s.solid(x, y)) continue;
        bottom = Math.max(bottom, y);
        top = Math.min(top, y);
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x + 1);
        if (y > bottom - 3) {
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
      }
    return { left, right: right + 1, top, box: { ...box, top, bottom: bottom + 1 } };
  }
  // the hover sign, a line of one pixel round the shape of the thing itself, never a rectangle
  function rimOf(sprite) {
    if (sprite.rim) return sprite.rim;
    const s = surface(sprite.width + 2, sprite.height + 2);
    for (let y = -1; y <= sprite.height; y++)
      for (let x = -1; x <= sprite.width; x++) {
        const near = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([i, j]) => sprite.solid(x + i, y + j));
        if (!sprite.solid(x, y) && near) s.dot(x + 1, y + 1, '#fff4c8');
      }
    return (sprite.rim = s.canvas());
  }
  // an animation that repeats, every picture is drawn the first time it is needed
  function loop(count, width, height, paint) {
    const pictures = [];
    return position => {
      const n = ((Math.floor(position) % count) + count) % count;
      if (!pictures[n]) {
        const s = surface(width, height);
        paint(s, n / count, n);
        pictures[n] = s.canvas();
      }
      return pictures[n];
    };
  }

  // ------------------------------------------------------------ one clock for everything, it stops when the page is hidden
  const quiet = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const clock = (() => {
    const listeners = new Set();
    let request = 0,
      last = 0;
    function tick(now) {
      request = requestAnimationFrame(tick);
      // the first picture can carry an earlier time than the start, time never runs backwards
      const seconds = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      listeners.forEach(listener => listener(seconds));
    }
    function start() {
      if (request || document.hidden || !listeners.size) return;
      last = performance.now();
      request = requestAnimationFrame(tick);
    }
    function stop() {
      cancelAnimationFrame(request);
      request = 0;
    }
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    return {
      add(listener) {
        listeners.add(listener);
        start();
        return () => listeners.delete(listener);
      },
      get running() {
        return !!request;
      },
    };
  })();

  // ------------------------------------------------------------ effects, short and small. age runs from 0 to 1
  const block = (ctx, x, y, width, height, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), width, height);
  };
  const effects = {
    sparkle(ctx, e, age) {
      const y = e.y - age * 10;
      block(ctx, e.x, y, 1, 1, e.color);
      if (age < 0.5) {
        block(ctx, e.x - 1, y, 3, 1, e.color);
        block(ctx, e.x, y - 1, 1, 3, e.color);
      }
    },
    ripple(ctx, e, age) {
      const r = (e.size || 9) * (0.3 + age);
      for (let i = 0; i < 22; i++)
        block(ctx, e.x + Math.cos(i / 3.5) * r, e.y + Math.sin(i / 3.5) * r * 0.4, 1, 1, e.color);
    },
    dust(ctx, e, age) {
      for (let i = 0; i < 6; i++)
        block(ctx, e.x + Math.cos(i) * (3 + age * 9), e.y + Math.sin(i) * 3 - age * 4, 2, 1, e.color);
    },
    drop(ctx, e, age) {
      const jump = Math.sin(age * Math.PI) * (e.size || 10);
      block(ctx, e.x + (e.toX || 0) * age, e.y - jump + (e.toY || 0) * age, 1, 2, e.color);
    },
    butterfly(ctx, e, age) {
      const x = e.x + age * (e.toX || 34) + Math.sin(age * 12) * 4,
        y = e.y - age * 34 + Math.sin(age * 19) * 2;
      const open = Math.floor(age * 40) % 2;
      for (const side of [-2, 1]) block(ctx, x + side, y - open, 2, 1 + open, e.color);
      block(ctx, x, y - 1, 1, 3, '#2b2036');
    },
    mark(ctx, e, age) {
      const r = 3 + age * 5;
      for (const side of [-1, 1]) block(ctx, e.x + side * r - 1, e.y, 2, 1, e.color);
      block(ctx, e.x, e.y - r * 0.5, 1, 1, e.color);
      block(ctx, e.x, e.y + r * 0.5, 1, 1, e.color);
    },
  };

  // ------------------------------------------------------------ finding a way, on squares of 4 pixels
  const CELL = 4;
  class Ways {
    constructor(width, height, free) {
      this.columns = Math.ceil(width / CELL);
      this.lines = Math.ceil(height / CELL);
      this.open = new Uint8Array(this.columns * this.lines);
      for (let i = 0; i < this.open.length; i++) this.open[i] = free(...this.middle(i)) ? 1 : 0;
    }
    middle(i) {
      return [(i % this.columns) * CELL + 2, Math.floor(i / this.columns) * CELL + 2];
    }
    index(x, y) {
      const column = Math.floor(x / CELL),
        line = Math.floor(y / CELL);
      return column < 0 || line < 0 || column >= this.columns || line >= this.lines ? -1 : line * this.columns + column;
    }
    free(x, y) {
      return this.open[this.index(x, y)] === 1;
    }
    // everything that can be reached is measured from the start, then the way is read back from the nearest point
    find(from, to) {
      const start = this.index(from.x, from.y),
        came = new Int32Array(this.open.length).fill(-1);
      const cost = new Float32Array(this.open.length).fill(Infinity);
      const queue = [start];
      cost[start] = 0;
      let best = start,
        bestGap = Infinity;
      for (let head = 0; head < queue.length; head++) {
        const here = queue[head],
          [x, y] = this.middle(here),
          gap = Math.hypot(x - to.x, y - to.y);
        if (gap < bestGap - 0.01) {
          best = here;
          bestGap = gap;
        }
        for (const [next, step] of this.around(here)) {
          if (cost[here] + step >= cost[next] - 0.01) continue;
          cost[next] = cost[here] + step;
          came[next] = here;
          queue.push(next);
        }
      }
      const way = [];
      for (let i = best; i !== start; i = came[i]) way.unshift({ x: this.middle(i)[0], y: this.middle(i)[1] });
      if (bestGap < CELL && this.free(to.x, to.y)) way.push({ x: to.x, y: to.y });
      return this.straighten(from, way);
    }
    around(i) {
      const list = [],
        c = this.columns,
        column = i % c;
      const left = column > 0 && this.open[i - 1],
        right = column < c - 1 && this.open[i + 1];
      const up = this.open[i - c],
        down = this.open[i + c];
      if (left) list.push([i - 1, 1]);
      if (right) list.push([i + 1, 1]);
      if (up) list.push([i - c, 1]);
      if (down) list.push([i + c, 1]);
      if (left && up && this.open[i - c - 1]) list.push([i - c - 1, 1.41]);
      if (right && up && this.open[i - c + 1]) list.push([i - c + 1, 1.41]);
      if (left && down && this.open[i + c - 1]) list.push([i + c - 1, 1.41]);
      if (right && down && this.open[i + c + 1]) list.push([i + c + 1, 1.41]);
      return list;
    }
    clear(a, b) {
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
      for (let i = 1; i < steps; i++)
        if (!this.free(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) return false;
      return true;
    }
    straighten(from, way) {
      const short = [];
      let here = from;
      way.forEach((point, i) => {
        if (i === way.length - 1 || !this.clear(here, way[i + 1])) {
          short.push(point);
          here = point;
        }
      });
      return short;
    }
  }

  // ------------------------------------------------------------ a world as large as the screen
  // Pixel.room(canvas) gives { width, height, phone, fixed: true }, put it into the options of the scene. Nothing slides
  // then and the zoom stays. sizes are the art pixels that should be seen across and down. A phone sees about 150
  // across, so it needs a plan of its own, not a piece of the big one
  const pixelRatio = () => Math.min(3, window.devicePixelRatio || 1);
  function room(canvas, { phone = [150, 312], desk = [480, 290] } = {}) {
    const box = canvas.getBoundingClientRect(),
      width = Math.round(box.width * pixelRatio()),
      height = Math.round(box.height * pixelRatio()),
      tall = height > width;
    let zoom = tall
      ? Math.min(Math.round(width / phone[0]), Math.floor(height / phone[1]))
      : Math.min(Math.floor(width / desk[0]), Math.round(height / desk[1]));
    if (height / zoom < 250) zoom--;
    zoom = Math.max(1, zoom);
    return {
      width: Math.ceil(width / zoom),
      height: Math.ceil(height / zoom),
      phone: tall,
      fixed: true,
      sizes: { phone, desk },
    };
  }

  // ------------------------------------------------------------ the scene
  // the options are { width, height, paint, walkable, person, start } and may have
  //   paintLast(ctx, world, view)     drawn over everything, also over the night
  //   tapGround(world, x, y)          true when the page answers a touch on the ground itself
  //   fixed    true for a world as large as the screen, see Pixel.room
  //   turned   (world) called when the screen of a fixed world got another size, destroy it and build it again
  //   keys     'all' walks with arrows and w a s d, 'arrows' leaves the letters to the page, 'none' leaves all
  //   avoid    () => list of elements or boxes, names never lie on them, for signs and scores
  //   share    height of the person on the screen, 0.1 of it, sharePhone 0.088
  //   longest  seconds the person needs at most to a thing that was touched, 1
  //   glow     how much of the night is taken away round the person, 0 to 1
  //
  // a thing is { id, name, verb, x, y, sprite, touch(world, thing) } and may have
  //   press    (world, thing) instead of touch, for tools and instruments. It answers when the finger goes down, a
  //            finger that slides over the next one plays that too, and the person comes after
  //   arrive   (world, thing) when the person has come to a thing with press
  //   sprite   from Pixel.sprite, or a function (time, thing) that returns one, for things that move
  //   stand    { x, y } where the person goes, or 'here' when they stay where they are
  //   block    { width, height } the ground nobody walks through, or a list of { x, y, width, height } from the foot
  //   flat     true when it lies on the ground, it is always under the person
  //   order    pixels, sorts it more in front (+) or more behind (-)
  //   secret   true for a surprise, it answers but nothing announces it
  //   lamp     { x, y, radius, on } light, x and y counted from the foot
  //   bright   a sprite that the night does not darken, a flame or a lit window
  //   shadow   false for no contact shadow
  //   up       pixels above the ground, for a bird on a post or a cup on a table
  //   sway     pixels the top moves in the wind, bob pixels it moves up and down on water
  //   bounce   pixels it jumps when touched, 0 for walls and rocks
  const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const KEYS = { all: { ...ARROWS, w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }, arrows: ARROWS, none: {} };
  const LONG_PRESS = 420;
  const FACE = 17; // the upper rows of a person, head and chin
  const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

  // a round pool of light seen from the side, its rim is loosened with dither so that no ring shows
  const pools = {};
  function lightPool(radius) {
    if (pools[radius]) return pools[radius];
    const width = Math.ceil(radius) * 2,
      height = Math.ceil(radius * 0.62) * 2;
    const canvas = Object.assign(document.createElement('canvas'), { width, height }),
      ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ff9c40';
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const away = Math.hypot((x / width) * 2 - 1, (y / height) * 2 - 1),
          light = Math.max(0, 1 - away) ** 0.8 * 7;
        ctx.globalAlpha = Math.min(1, Math.floor(light + dither(x, y)) / 6);
        if (ctx.globalAlpha > 0) ctx.fillRect(x, y, 1, 1);
      }
    return (pools[radius] = canvas);
  }

  const DEFAULTS = {
    speed: 74,
    longest: 1,
    personHeight: 29,
    share: 0.1,
    sharePhone: 0.088,
    lookUp: 30,
    keys: 'all',
    glow: 0.85,
  };
  class Scene {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      if (options.fixed && !options.width) options = { ...room(canvas), ...options };
      this.options = { ...DEFAULTS, ...options };
      this.width = options.width;
      this.height = options.height;
      this.steps = KEYS[this.options.keys];
      this.players = new Map();
      this.ended = new AbortController();
      this.time = 0;
      this.things = [];
      this.running = [];
      this.hover = null;
      this.keys = new Set();
      this.mood = { tint: [255, 255, 255], dark: 0 };
      this.camera = { x: 0, y: 0, zoom: 0, wanted: 0 };
      this.person = {
        x: options.start.x,
        y: options.start.y,
        facing: 'down',
        moving: false,
        walked: 0,
        idle: 0,
        way: [],
        then: null,
        hopAt: -9,
        blinkAt: 2,
        seat: null,
        pose: null,
        look: options.person,
      };
      this.makeHelpers();
      this.fit();
      this.centre();
      this.listen();
      this.stop = clock.add(seconds => this.frame(seconds));
    }
    // nothing of it stays, the canvas can carry a new world
    destroy() {
      this.stop();
      this.ended.abort();
      clearTimeout(this.pressTimer);
      clearTimeout(this.turnTimer);
      this.list.remove();
      this.tag.remove();
      this.canvas.style.cursor = '';
    }

    // ---- things
    add(thing) {
      thing.shadow ??= !thing.flat;
      this.things.push(thing);
      this.ways = null;
      if ((thing.touch || thing.press) && !thing.secret && thing.name) this.addToList(thing);
      return thing;
    }
    remove(thing) {
      this.things = this.things.filter(other => other !== thing);
      thing.button?.remove();
      this.ways = null;
    }
    find(id) {
      return this.things.find(thing => thing.id === id);
    }
    spriteOf(thing) {
      return typeof thing.sprite === 'function' ? thing.sprite(this.time, thing) : thing.sprite;
    }
    free(x, y) {
      if (!this.ways)
        this.ways = new Ways(
          this.width,
          this.height,
          (px, py) => this.options.walkable(px, py) && !this.blocked(px, py),
        );
      return this.ways.free(x, y);
    }
    blocked(x, y) {
      return this.things.some(({ block, x: footX, y: footY }) => {
        if (!block) return false;
        const parts = Array.isArray(block) ? block : [{ x: -block.width / 2, y: -block.height, ...block }];
        return parts.some(
          p =>
            x > footX + p.x - 2 &&
            x < footX + p.x + p.width + 2 &&
            y > footY + p.y - 1 &&
            y < footY + p.y + p.height + 2,
        );
      });
    }

    // ---- view, whole pixels only
    fit() {
      const box = this.canvas.getBoundingClientRect(),
        ratio = pixelRatio(),
        c = this.camera,
        o = this.options;
      this.ratio = ratio;
      this.canvas.width = Math.max(1, Math.round(box.width * ratio));
      this.canvas.height = Math.max(1, Math.round(box.height * ratio));
      const { width, height } = this.canvas,
        size = part => Math.round((part * height) / o.personHeight);
      const start = size(width < height ? o.sharePhone : o.share),
        filled = Math.max(1, Math.ceil(Math.max(width / this.width, height / this.height)));
      c.least = o.fixed ? filled : Math.max(filled, size(0.045));
      c.most = o.fixed ? filled : Math.max(c.least + 1, start + 1, size(0.12));
      c.wanted = clamp(c.wanted || start, c.least, c.most);
      c.zoom = c.wanted;
    }
    zoomBy(steps) {
      this.camera.wanted = clamp(this.camera.wanted + steps, this.camera.least, this.camera.most);
    }
    centre() {
      Object.assign(this.camera, this.aim());
    }
    aim() {
      const { zoom } = this.camera,
        halfX = this.canvas.width / zoom / 2,
        halfY = this.canvas.height / zoom / 2,
        p = this.person;
      if (this.options.fixed) return { x: halfX, y: halfY };
      const keep = (value, half, size) => (half * 2 >= size ? size / 2 : clamp(value, half, size - half));
      return { x: keep(p.x, halfX, this.width), y: keep(p.y - 14 - this.options.lookUp, halfY, this.height) };
    }
    view() {
      const { x, y, zoom } = this.camera,
        { width, height } = this.canvas;
      return {
        zoom,
        left: Math.round(width / 2 - x * zoom),
        top: Math.round(height / 2 - y * zoom),
        x: Math.floor(x - width / zoom / 2) - 1,
        y: Math.floor(y - height / zoom / 2) - 1,
        width: Math.ceil(width / zoom) + 2,
        height: Math.ceil(height / zoom) + 2,
      };
    }
    toWorld(clientX, clientY) {
      const box = this.canvas.getBoundingClientRect(),
        v = this.view();
      return {
        x: ((clientX - box.left) * this.ratio - v.left) / v.zoom,
        y: ((clientY - box.top) * this.ratio - v.top) / v.zoom,
      };
    }
    toScreen(x, y) {
      const box = this.canvas.getBoundingClientRect(),
        v = this.view();
      return {
        x: (x * v.zoom + v.left) / this.ratio + box.left,
        y: (y * v.zoom + v.top) / this.ratio + box.top,
      };
    }
    // the box of a thing on the screen, in it the face of the person, a window or a name covers neither
    boxOf(thing) {
      return { ...this.cornersOf(thing, this.spriteOf(thing), this.liftOf(thing)), face: this.faceBox() };
    }
    faceBox() {
      const p = this.person;
      return this.cornersOf(p.seat || p, this.personSprite(), p.seat?.lift?.() ?? 0, FACE);
    }
    cornersOf({ x, y }, { footX, footY, box }, lift, tall = box.bottom - box.top) {
      const from = this.toScreen(x - footX + box.left, y - footY + box.top + lift),
        to = this.toScreen(x - footX + box.right, y - footY + box.top + tall + lift);
      return { left: from.x, top: from.y, right: to.x, bottom: to.y };
    }

    // ---- touching
    // the thing in front wins, near misses count so that small things can be hit with a finger
    hit(x, y, slack = 2) {
      for (const near of [0, slack]) {
        const found = [...(this.drawn || [])]
          .reverse()
          .find(thing => (thing.touch || thing.press) && !thing.hidden && this.covers(thing, x, y, near));
        if (found) return found;
      }
      return null;
    }
    covers(thing, x, y, near) {
      const s = this.spriteOf(thing),
        left = Math.floor(x - thing.x + s.footX),
        top = Math.floor(y - thing.y + s.footY - this.liftOf(thing));
      if (left < -near || top < -near || left >= s.width + near || top >= s.height + near) return false;
      for (let j = -near; j <= near; j++)
        for (let i = -near; i <= near; i++) if (s.solid(left + i, top + j)) return true;
      return false;
    }
    // the person goes there and then it answers, a tool or an instrument answers and the person comes after
    reach(thing) {
      if (thing.press) return this.strike(thing);
      if (thing.stand === 'here') return this.answer(thing);
      this.goTo(thing, () => this.answer(thing));
    }
    strike(thing) {
      this.hover = null;
      this.bounce(thing);
      thing.press(this, thing);
      if (thing.stand !== 'here') this.goTo(thing, () => thing.arrive?.(this, thing));
    }
    goTo(thing, then = null) {
      const stand = typeof thing.stand === 'function' ? thing.stand(this, thing) : thing.stand;
      const side = this.person.x < thing.x ? -1 : 1,
        half = (thing.block?.width ?? 10) / 2;
      const to = stand || { x: thing.x + side * (half + 9), y: thing.y + 2 };
      const arrived = () => {
        this.person.facing = thing.x < this.person.x ? 'left' : 'right';
        then?.();
      };
      this.walkTo(to.x, to.y, arrived, this.options.longest);
    }
    // the name goes away after a touch, so that it never lies over the person or a window
    answer(thing) {
      this.hover = null;
      this.bounce(thing);
      thing.touch(this, thing);
    }
    bounce(thing, size = thing.bounce ?? 3) {
      Object.assign(thing, { bounceAt: this.time, bounceSize: size });
    }
    liftOf(thing) {
      const age = (this.time - (thing.bounceAt ?? -9)) / 0.5,
        jump = age < 1 ? Math.abs(Math.sin(age * 6.283)) * (1 - age) * thing.bounceSize : 0;
      const bob = thing.bob && !quiet.matches ? Math.sin(this.time * 1.5 + thing.x) * thing.bob : 0;
      return -Math.round(jump + bob + (thing.up || 0));
    }

    // ---- the person
    // longest is the time it may take in seconds, on a long way the person runs
    walkTo(x, y, then = null, longest = Infinity) {
      const p = this.person,
        to = { x, y };
      this.standUp();
      const direct = this.free(x, y) && this.ways.clear(p, to),
        way = direct ? [to] : this.ways.find(p, to);
      let far = 0,
        from = p;
      for (const point of way) {
        far += Math.hypot(point.x - from.x, point.y - from.y);
        from = point;
      }
      Object.assign(p, { way, then, pace: Math.max(this.options.speed, far / longest) });
      if (!way.length) this.arrive();
    }
    arrive() {
      const then = this.person.then;
      Object.assign(this.person, { moving: false, idle: 0, then: null });
      then?.();
    }
    // seat is { x, y, pose, order, bob } where the person sits until they walk again
    sit(seat) {
      Object.assign(this.person, {
        seat: { from: { x: this.person.x, y: this.person.y }, ...seat },
        facing: 'down',
      });
    }
    standUp() {
      const p = this.person;
      if (p.seat) Object.assign(p, p.seat.from, { seat: null });
      p.pose = null;
    }
    hop() {
      this.person.hopAt = this.time;
    }
    greet() {
      this.hop();
      this.show('wave', 1.4);
    }
    // a short pose, 'happy' or 'wave', then back to normal
    show(pose, seconds = 1) {
      this.person.pose = { name: pose, until: this.time + seconds };
    }

    step(seconds) {
      const p = this.person,
        { speed } = this.options;
      let dx = 0,
        dy = 0;
      this.keys.forEach(key => {
        dx += this.steps[key][0];
        dy += this.steps[key][1];
      });
      const byKeys = dx || dy;
      if (byKeys) this.stepByKeys(dx, dy, speed * seconds);
      else if (p.way.length) this.stepAlongWay(p.pace * seconds);
      else p.moving = false;
      if (p.moving) {
        p.walked += seconds * (byKeys ? 1 : clamp(p.pace / speed, 1, 1.8));
        p.idle = 0;
        return;
      }
      p.idle += seconds;
      if (p.idle > 0.45) p.facing = 'down';
    }
    stepByKeys(dx, dy, reach) {
      const p = this.person,
        long = Math.hypot(dx, dy);
      if (p.seat) this.standUp();
      p.way = [];
      p.then = null;
      if (this.free(p.x + (dx / long) * reach, p.y)) p.x += (dx / long) * reach;
      if (this.free(p.x, p.y + (dy / long) * reach)) p.y += (dy / long) * reach;
      this.turn(dx, dy);
    }
    stepAlongWay(reach) {
      const p = this.person,
        goal = p.way[0],
        dx = goal.x - p.x,
        dy = goal.y - p.y,
        far = Math.hypot(dx, dy);
      this.turn(dx, dy);
      if (far > reach) {
        p.x += (dx / far) * reach;
        p.y += (dy / far) * reach;
        return;
      }
      Object.assign(p, { x: goal.x, y: goal.y });
      p.way.shift();
      if (!p.way.length) this.arrive();
    }
    turn(dx, dy) {
      this.person.moving = true;
      if (Math.abs(dx) + Math.abs(dy) < 0.5) return;
      this.person.facing = Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    }
    personSprite() {
      const p = this.person,
        look = p.look;
      if (p.seat) return look[p.seat.pose || 'sit'];
      if (p.pose && p.pose.until > this.time) {
        const pose = look[p.pose.name];
        return Array.isArray(pose) ? pose[quiet.matches ? 0 : Math.floor(this.time * 5) % pose.length] : pose;
      }
      if (p.moving) return look[p.facing][1 + (Math.floor(p.walked * 8) % 4)];
      if (this.time > p.blinkAt + 0.14) p.blinkAt = this.time + 2.5 + Math.random() * 3;
      return this.time > p.blinkAt ? look.blink[p.facing] : look[p.facing][0];
    }

    // ---- light. mood is { tint: '#ffe2c0', dark: 0.2 }, it changes slowly
    setMood(mood, seconds = 0) {
      const from = { ...this.mood },
        to = { tint: rgb(mood.tint || '#ffffff'), dark: mood.dark ?? 0 };
      this.moodChange = { from, to, start: this.time, seconds };
      if (!seconds) this.mood = to;
    }
    updateMood() {
      const change = this.moodChange;
      if (!change) return;
      const part = change.seconds ? clamp((this.time - change.start) / change.seconds, 0, 1) : 1;
      this.mood = {
        tint: mix(change.from.tint, change.to.tint, part),
        dark: change.from.dark + (change.to.dark - change.from.dark) * part,
      };
      if (part === 1) this.moodChange = null;
    }

    // ---- effects
    // world.effect('sparkle', x, y, { color: 'yellow4', count: 8, spread: 12, seconds: 0.8 })
    effect(kind, x, y, o = {}) {
      for (let i = 0; i < (o.count || 1); i++) {
        const away = o.spread ? [(Math.random() - 0.5) * o.spread, (Math.random() - 0.5) * o.spread * 0.6] : [0, 0];
        const toX = o.toX ?? (o.fling ? (Math.random() - 0.5) * o.fling : 0);
        this.running.push({
          kind,
          x: x + away[0],
          y: y + away[1],
          size: o.size,
          toX,
          toY: o.toY,
          seconds: o.seconds || 0.8,
          age: -(o.delay || 0) - (o.spread ? Math.random() * 0.15 : 0),
          color: css(o.color || '#fff4c8'),
        });
      }
    }

    // ---- one picture
    frame(seconds) {
      this.time += seconds;
      this.step(seconds);
      this.things.forEach(thing => thing.update?.(this, thing, seconds));
      this.running.forEach(e => {
        e.age += seconds;
      });
      this.running = this.running.filter(e => e.age < e.seconds);
      this.updateMood();
      this.moveCamera(seconds);
      this.draw();
    }
    moveCamera(seconds) {
      const c = this.camera,
        aim = this.aim(),
        follow = Math.min(1, seconds * 5);
      c.zoom = Math.abs(c.wanted - c.zoom) < 0.03 ? c.wanted : c.zoom + (c.wanted - c.zoom) * Math.min(1, seconds * 9);
      c.x = Math.abs(aim.x - c.x) < 0.2 ? aim.x : c.x + (aim.x - c.x) * follow;
      c.y = Math.abs(aim.y - c.y) < 0.2 ? aim.y : c.y + (aim.y - c.y) * follow;
    }
    draw() {
      const ctx = this.ctx,
        v = this.view();
      ctx.setTransform(v.zoom, 0, 0, v.zoom, v.left, v.top);
      ctx.imageSmoothingEnabled = false;
      this.options.paint(ctx, this, v);
      this.drawThings();
      for (const e of this.running) if (e.age >= 0) this.drawEffect(e);
      this.drawLight(v);
      this.drawBright();
      this.options.paintLast?.(ctx, this, v);
      this.placeTag();
    }
    drawThings() {
      const p = this.person,
        seen = this.things.filter(thing => !thing.hidden);
      const flat = seen.filter(thing => thing.flat),
        standing = seen.filter(thing => !thing.flat);
      const depth = thing => (thing === p ? (p.seat ? (p.seat.order ?? p.seat.y) : p.y) : thing.y + (thing.order || 0));
      this.drawn = [...flat, ...[...standing, p].sort((a, b) => depth(a) - depth(b))];
      this.drawn.forEach(thing => (thing === p ? this.drawPerson() : this.drawThing(thing)));
    }
    drawThing(thing) {
      const ctx = this.ctx,
        s = this.spriteOf(thing),
        lift = this.liftOf(thing);
      const x = Math.round(thing.x) - s.footX,
        y = Math.round(thing.y) - s.footY;
      if (thing.shadow && !thing.up) this.drawContact(x + s.left, Math.round(thing.y), s.right - s.left);
      if (this.hover === thing) ctx.drawImage(rimOf(s), x - 1, y + lift - 1);
      if (thing.sway && this.hover !== thing && !quiet.matches) this.drawSwaying(thing, s, x, y + lift);
      else ctx.drawImage(s.canvas, x, y + lift);
      thing.extra?.(ctx, this, thing, lift);
    }
    drawContact(x, y, width) {
      this.ctx.fillStyle = 'rgba(38,24,58,.28)';
      this.ctx.fillRect(x, y - 2, width, 3);
      this.ctx.fillRect(x + 1, y - 1, width + 1, 3);
    }
    // the foot stays, the top moves, always by whole pixels
    drawSwaying(thing, s, x, y) {
      const wind = Math.sin(this.time * 1.5 + thing.x * 0.045) * 0.7 + Math.sin(this.time * 0.63 + thing.y * 0.1) * 0.5;
      for (let top = 0; top < s.height; top += 4) {
        const up = clamp(1 - (top + 2) / s.footY, 0, 1),
          move = Math.round(wind * thing.sway * up * up),
          tall = Math.min(4, s.height - top);
        this.ctx.drawImage(s.canvas, 0, top, s.width, tall, x + move, y + top, s.width, tall);
      }
    }
    drawPerson() {
      const p = this.person,
        s = this.personSprite(),
        at = p.seat || p,
        age = (this.time - p.hopAt) / 0.4;
      const lift = p.seat ? Math.round(p.seat.lift?.() ?? 0) : age < 1 ? -Math.round(Math.sin(age * Math.PI) * 5) : 0;
      if (!p.seat) this.drawContact(Math.round(p.x) - 5, Math.round(p.y), 10);
      this.ctx.drawImage(s.canvas, Math.round(at.x) - s.footX, Math.round(at.y) - s.footY + lift);
    }
    drawEffect(e) {
      const age = e.age / e.seconds;
      this.ctx.globalAlpha = clamp((1 - age) * 2.2, 0, 1);
      effects[e.kind](this.ctx, e, age);
      this.ctx.globalAlpha = 1;
    }

    // the night is a dark sheet, every lamp cuts its pool out of it and lays a little warmth back
    drawLight(v) {
      const ctx = this.ctx,
        { tint, dark } = this.mood;
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = css(tint);
      ctx.fillRect(v.x, v.y, v.width, v.height);
      ctx.globalCompositeOperation = 'source-over';
      if (dark < 0.01) return;
      const lamps = this.things.filter(thing => thing.lamp?.on && !thing.hidden);
      const night = this.sheet('night', v),
        warm = this.sheet('warm', v);
      night.fillStyle = `rgba(12,14,44,${dark})`;
      night.fillRect(0, 0, v.width, v.height);
      night.globalCompositeOperation = 'destination-out';
      lamps.forEach(thing => this.cutPool(night, warm, thing, v));
      this.showPerson(night, warm, v);
      ctx.drawImage(night.canvas, v.x, v.y);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(warm.canvas, v.x, v.y);
      ctx.globalCompositeOperation = 'source-over';
    }
    sheet(name, v) {
      const canvas = (this[name] ||= document.createElement('canvas'));
      canvas.width = v.width;
      canvas.height = v.height;
      return canvas.getContext('2d');
    }
    cutPool(night, warm, thing, v) {
      const { lamp } = thing,
        pool = lightPool(lamp.radius);
      const x = Math.round(thing.x + lamp.x - v.x - pool.width / 2),
        y = Math.round(thing.y + lamp.y - v.y - pool.height / 2);
      const flicker = quiet.matches ? 1 : 0.97 + Math.sin(this.time * 7 + thing.x) * 0.03;
      night.globalAlpha = 0.96 * flicker;
      warm.globalAlpha = (0.06 + this.mood.dark * 0.4) * flicker;
      for (const sheet of [night, warm]) sheet.drawImage(pool, x, y);
    }
    // a small light with little warmth, so that the person is found at once in the dark
    showPerson(night, warm, v) {
      const at = this.person.seat || this.person,
        pool = lightPool(34),
        x = Math.round(at.x - v.x - pool.width / 2),
        y = Math.round(at.y - 13 - v.y - pool.height / 2);
      night.globalAlpha = this.options.glow;
      warm.globalAlpha = this.options.glow * this.mood.dark * 0.3;
      for (const sheet of [night, warm]) sheet.drawImage(pool, x, y);
    }
    drawBright() {
      for (const thing of this.drawn) {
        if (!thing.bright || (thing.lamp && !thing.lamp.on)) continue;
        const s = typeof thing.bright === 'function' ? thing.bright(this.time, thing) : thing.bright;
        this.ctx.drawImage(s.canvas, Math.round(thing.x) - s.footX, Math.round(thing.y) - s.footY + this.liftOf(thing));
      }
    }

    // ---- the name over a thing, and the same things as a list for the keyboard and screen readers
    makeHelpers() {
      this.tag = Object.assign(document.createElement('div'), { className: 'pixel-tag', hidden: true });
      this.list = Object.assign(document.createElement('div'), { className: 'pixel-list' });
      this.canvas.after(this.list, this.tag);
      if (document.querySelector('#pixel-style')) return;
      const style = Object.assign(document.createElement('style'), { id: 'pixel-style' });
      style.textContent = `
        .pixel-tag { position: fixed; left: 0; top: 0; z-index: 5; padding: 3px 9px 5px;
          pointer-events: none; white-space: nowrap;
          font: 600 16px/1.3 ${READ}; color: #2c1810; background: #fbf1d9; box-shadow: 0 0 0 2px #2c1810; }
        .pixel-tag[hidden] { display: none }
        .pixel-tag span { margin-left: 7px; font-weight: 500; opacity: .72 }
        .pixel-list { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }`;
      document.head.append(style);
    }
    addToList(thing) {
      const button = Object.assign(document.createElement('button'), {
        type: 'button',
        textContent: `${thing.name} ${thing.verb || ''}`,
      });
      button.onclick = () => this.reach(thing);
      button.onfocus = () => {
        this.hover = thing;
      };
      button.onblur = () => {
        this.hover = null;
      };
      thing.button = button;
      this.list.append(button);
    }
    placeTag() {
      const thing = this.hover,
        tag = this.tag;
      tag.hidden = !thing?.name || thing.secret || thing.hidden;
      if (tag.hidden) return;
      const words = `${thing.name} ${thing.verb || ''}`;
      if (tag.dataset.words !== words) {
        tag.replaceChildren(thing.name);
        if (thing.verb) tag.append(Object.assign(document.createElement('span'), { textContent: thing.verb }));
        tag.dataset.words = words;
      }
      const wide = tag.offsetWidth,
        tall = tag.offsetHeight,
        [left, top] = this.freePlace(this.boxOf(thing), wide, tall);
      tag.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    }
    // above the thing, or under it, or beside it, the first place that covers no person and nothing of options.avoid
    freePlace(box, wide, tall) {
      const x = clamp((box.left + box.right - wide) / 2, 8, innerWidth - wide - 8),
        y = clamp((box.top + box.bottom - tall) / 2, 8, innerHeight - tall - 8);
      const taken = [this.cornersOf(this.person.seat || this.person, this.personSprite(), 0)];
      for (const other of this.options.avoid?.() || [])
        taken.push(other.getBoundingClientRect ? other.getBoundingClientRect() : other);
      const isFree = ([left, top]) => {
        const place = { left, top, right: left + wide, bottom: top + tall };
        const inside = left >= 8 && top >= 8 && place.right <= innerWidth - 8 && place.bottom <= innerHeight - 8;
        return inside && !taken.some(other => overlap(place, other));
      };
      const above = [x, box.top - tall - 5],
        under = box.bottom + 7;
      const places = [above, [x, under], [box.right + 8, y], [box.left - wide - 8, y]];
      for (let more = 1; more < 5; more++) places.push([x, under + more * tall], [x, above[1] - more * tall]);
      return places.find(isFree) || [x, Math.max(8, above[1])];
    }

    // ---- mouse, finger, keyboard
    listen() {
      const c = this.canvas,
        fingers = new Map();
      const on = (target, type, act) =>
        target.addEventListener(type, act, { signal: this.ended.signal, passive: false });
      c.style.touchAction = 'none';
      on(c, 'pointerdown', e => {
        if (this.play(e)) return;
        fingers.set(e.pointerId, e);
        this.press(e, fingers);
      });
      on(c, 'pointermove', e => {
        if (this.players.has(e.pointerId)) return this.playOn(e);
        if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e);
        this.move(e, fingers);
      });
      on(c, 'pointerup', e => {
        if (this.playEnds(e)) return;
        this.release(e, fingers.size);
        fingers.delete(e.pointerId);
      });
      on(c, 'pointercancel', e => {
        if (this.playEnds(e)) return;
        fingers.delete(e.pointerId);
        this.pressed = null;
      });
      on(c, 'pointerleave', e => {
        if (e.pointerType === 'mouse') this.hover = null;
      });
      on(c, 'wheel', e => {
        e.preventDefault();
        this.wheel(e.deltaY);
      });
      on(c, 'contextmenu', e => e.preventDefault());
      on(window, 'resize', () => this.resize());
      on(window, 'blur', () => this.keys.clear());
      on(window, 'keydown', e => {
        if (this.steps[e.key] && !e.metaKey && !e.ctrlKey && this.hasKeyboard()) this.keys.add(e.key);
      });
      on(window, 'keyup', e => this.keys.delete(e.key));
    }
    // a fixed world does not fit any more after the phone was turned, the page hears of it when the screen is calm
    resize() {
      this.fit();
      this.centre();
      const { fixed, turned, sizes } = this.options;
      if (!fixed || !turned) return;
      clearTimeout(this.turnTimer);
      this.turnTimer = setTimeout(() => {
        const now = room(this.canvas, sizes);
        if (now.width !== this.width || Math.abs(now.height - this.height) > this.height * 0.1) turned(this);
      }, 350);
    }

    // ---- fingers on things with press. They play and slide, they never zoom and never walk
    instrumentAt(e) {
      const at = this.toWorld(e.clientX, e.clientY),
        thing = this.hit(at.x, at.y, e.pointerType === 'mouse' ? 2 : 5);
      return thing?.press ? thing : null;
    }
    play(e) {
      const thing = e.button ? null : this.instrumentAt(e);
      if (!thing) return false;
      this.players.set(e.pointerId, thing);
      this.strike(thing);
      if (e.pointerType !== 'mouse') this.nameLater(thing);
      return true;
    }
    playOn(e) {
      const thing = this.instrumentAt(e),
        before = this.players.get(e.pointerId);
      if (thing === before) return;
      clearTimeout(this.pressTimer);
      this.players.set(e.pointerId, thing);
      if (thing) this.strike(thing);
    }
    playEnds(e) {
      if (!this.players.delete(e.pointerId)) return false;
      clearTimeout(this.pressTimer);
      if (this.hover && e.pointerType !== 'mouse') this.nameGoes();
      return true;
    }
    // a finger has no hover, so holding it down shows the name
    nameLater(thing) {
      clearTimeout(this.pressTimer);
      this.pressTimer = setTimeout(() => {
        if (!thing.secret) this.hover = thing;
      }, LONG_PRESS);
    }
    nameGoes() {
      this.pressTimer = setTimeout(() => {
        this.hover = null;
      }, 1400);
    }
    hasKeyboard() {
      return !document.querySelector('.skin-window') && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName);
    }
    press(e, fingers) {
      clearTimeout(this.pressTimer);
      if (fingers.size === 2) {
        this.pinch = { gap: gapOf(fingers), zoom: this.camera.wanted };
        this.pressed = null;
        return;
      }
      const press = (this.pressed = { x: e.clientX, y: e.clientY, long: false });
      if (e.pointerType !== 'mouse') this.pressTimer = setTimeout(() => this.longPress(press), LONG_PRESS);
    }
    // on all other things a long press shows the name and does nothing else
    longPress(press) {
      const at = this.toWorld(press.x, press.y),
        thing = this.hit(at.x, at.y, 5);
      if (this.pressed !== press || !thing || thing.secret) return;
      press.long = true;
      this.hover = thing;
    }
    move(e, fingers) {
      if (fingers.size === 2 && this.pinch) {
        this.camera.wanted = clamp(
          Math.round((this.pinch.zoom * gapOf(fingers)) / this.pinch.gap),
          this.camera.least,
          this.camera.most,
        );
        return;
      }
      if (this.pressed && Math.hypot(e.clientX - this.pressed.x, e.clientY - this.pressed.y) > 12)
        clearTimeout(this.pressTimer);
      if (e.pointerType !== 'mouse') return;
      const at = this.toWorld(e.clientX, e.clientY),
        thing = this.hit(at.x, at.y),
        shown = thing && !thing.secret ? thing : null;
      if (shown && shown !== this.hover) this.bounce(shown, Math.min(2, shown.bounce ?? 2));
      this.hover = shown;
      this.canvas.style.cursor = shown ? 'pointer' : 'default';
    }
    release(e, count) {
      const press = this.pressed;
      clearTimeout(this.pressTimer);
      this.pressed = null;
      if (count === 2) this.pinch = null;
      if (!press || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) return;
      if (press.long) return this.nameGoes();
      this.tap(this.toWorld(e.clientX, e.clientY), e.pointerType === 'mouse' ? 2 : 5);
    }
    tap(at, slack = 2) {
      const thing = this.hit(at.x, at.y, slack),
        p = this.person;
      if (thing) return this.reach(thing);
      if (!p.seat && Math.abs(at.x - p.x) < 8 && at.y < p.y && at.y > p.y - 30) return this.greet();
      if (this.options.tapGround?.(this, at.x, at.y)) return;
      this.effect('mark', at.x, at.y, { seconds: 0.45 });
      this.walkTo(at.x, at.y);
    }
    wheel(amount) {
      this.rolled = (this.rolled || 0) + amount;
      if (Math.abs(this.rolled) < 60) return;
      this.zoomBy(this.rolled < 0 ? 1 : -1);
      this.rolled = 0;
    }
  }

  const gapOf = fingers => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  return {
    ramps,
    tone,
    rgb,
    mix,
    css,
    rampFrom,
    clamp,
    random,
    hash,
    noise,
    patches,
    dither,
    surface,
    within,
    lump,
    leaves,
    crown,
    tuft,
    wood,
    stone,
    cloth,
    rope,
    glass,
    ground,
    water,
    groundShadow,
    sprite,
    toSprite,
    rimOf,
    loop,
    clock,
    room,
    READ,
    effects,
    block,
    Surface,
    Scene,
    scene: (canvas, options) => new Scene(canvas, options),
    get calm() {
      return quiet.matches;
    },
  };
})();
