// pixel.js, colours, chance and a surface to draw on, one unit is one art pixel. All of it is window.Pixel.
window.Pixel = (() => {
  'use strict';
  // ------------------------------------------------------------ colours
  // every ramp goes from dark to light and changes its hue on the way
  const ramps = {
    cloth: ['#7f6c62', '#a8937f', '#cdb99d', '#e4d4b8', '#f3e8d0', '#fcf6e6'],
    rope: ['#4d3324', '#7a5637', '#a67e4f', '#cba36b', '#e6c88f', '#f6e4b8'],
    red: ['#4f1216', '#821f23', '#b9352c', '#de583a', '#f2845a', '#ffb489'],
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
    rect(x, y, width, height, color, alpha) {
      for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) this.dot(x + i, y + j, color, alpha);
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
    canvas() {
      const canvas = document.createElement('canvas');
      canvas.width = this.width;
      canvas.height = this.height;
      canvas.getContext('2d').putImageData(this.image, 0, 0);
      return canvas;
    }
  }
  const surface = (width, height) => new Surface(Math.ceil(width), Math.ceil(height));

  return { clamp, tone, mix, random, hash, patches, dither, surface };
})();
