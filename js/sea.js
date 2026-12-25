// sea.js, everything that is painted once: evening sky, far water and the big waves close to you.
// Every big wave is a long picture that repeats, world.js only slides it. One art pixel is two screen pixels.
window.Sea = (() => {
  'use strict';
  const { surface, patches, hash, dither, random, clamp, mix, tone } = Pixel;
  let C, SKY, DEEP; // the colours of this hour

  // from the bright edge of a wave down into the deep

  // ---------------------------------------------------------------- sky
  // many close steps instead of a few, so the evening flows and does not flicker
  function blend(colors, count) {
    return Array.from({ length: count }, (_, n) => {
      const at = (n / (count - 1)) * (colors.length - 1),
        i = Math.min(colors.length - 2, Math.floor(at));
      return mix(colors[i], colors[i + 1], at - i);
    });
  }
  const evening = (p, x, y) => {
    const part = y / p.horizon,
      away = Math.hypot((x - p.sun) / (p.W * (p.phone ? 0.75 : 0.44)), (y - p.horizon) / (p.horizon * 0.85));
    const glow = Math.max(0, 1 - away);
    return Math.pow(part, p.phone ? 2.5 : 1.9) * 25 + (C.sun ? glow * glow * 9 : 0);
  };
  function paintSky(s, p) {
    for (let y = 0; y <= p.horizon; y++)
      for (let x = 0; x < p.W; x++) {
        const angle = Math.atan2(p.horizon + 6 - y, x - p.sun),
          far = Math.hypot(x - p.sun, y - p.horizon) / p.W;
        // the sun stands behind clouds, its rays go up through the haze
        const ray =
          Math.max(0, patches(angle * 5.5 + 30, 2, 51) - 0.5) * 13 * Math.max(0, 1 - far * 2.1) * Math.min(1, far * 9);
        s.dot(x, y, tone(SKY, evening(p, x, y) + ray + (dither(x, y) - 0.5) * 0.75));
      }
    paintStars(s, p);
    paintMoon(s, p);
    paintFeathers(s, p);
    const { W, horizon: h } = p,
      k = p.phone ? 0.52 : 1;
    // from far to near: a low bank along the whole horizon, then the towers at both sides
    for (let n = 0; n < (p.phone ? 5 : 9); n++)
      cloud(s, p, {
        x: (W * (n + 0.2)) / (p.phone ? 4 : 8),
        base: h - 3 - (n % 3) * 2,
        wide: 74 * k + 20,
        high: 15 * k + (n % 2) * 5,
        seed: 200 + n,
        haze: 0.5,
      });
    cloud(s, p, { x: W * 0.27, base: h - 7, wide: 120 * k, high: 34 * k, seed: 61, haze: 0.26 });
    cloud(s, p, { x: W * 0.8, base: h - 6, wide: 130 * k, high: 38 * k, seed: 74, haze: 0.24 });
    cloud(s, p, { x: W * 0.07, base: h - 5, wide: 210 * k, high: 84 * k, seed: 12, haze: 0 });
    cloud(s, p, { x: W * 0.96, base: h - 4, wide: 230 * k, high: 92 * k, seed: 28, haze: 0 });
    paintSun(s, p);
  }
  // stars get fewer towards the words, there is no line where they stop
  const nearWords = (p, x, y, luck) => y > 42 && Math.abs(x / p.W - 0.5) < (p.phone ? 0.5 : 0.22 + luck * 0.2);
  function paintStars(s, p) {
    if (!C.stars) return;
    const chance = random(5),
      colors = ['#fff6e0', '#d9dcff', '#ffd9c4'];
    // a pale band of very small ones goes across
    for (let n = 0; n < p.W * 2.4 * C.stars; n++) {
      const x = chance.whole(0, p.W - 1),
        y = 38 + (p.W - x) * (p.phone ? 0.2 : 0.075) + (chance() + chance() + chance() - 1.5) * 26;
      if (y > 2 && y < p.horizon * 0.62 && !nearWords(p, x, y, chance()))
        s.dot(x, y, '#b9b6ea', chance.between(0.12, 0.5));
    }
    for (let n = 0; n < ((p.W * p.horizon) / 620) * C.stars; n++) {
      const x = chance.whole(2, p.W - 3),
        y = 34 + Math.floor(Math.pow(chance(), 1.3) * p.horizon * 0.46),
        color = chance.pick(colors);
      if (nearWords(p, x, y, chance())) continue;
      s.dot(x, y, color, chance.between(0.5, 1));
      if (!chance.chance(0.09)) continue;
      for (const [dx, dy, a] of [
        [1, 0, 0.75],
        [-1, 0, 0.75],
        [0, 1, 0.75],
        [0, -1, 0.75],
        [2, 0, 0.3],
        [-2, 0, 0.3],
        [0, 2, 0.3],
        [0, -2, 0.3],
      ])
        s.dot(x + dx, y + dy, color, a);
    }
  }
  function paintMoon(s, p) {
    if (!C.moon) return;
    const full = C.moon === 'full',
      x = full ? p.sun : Math.round(p.W * (p.phone ? 0.89 : 0.81)),
      y = full ? p.moonY : p.phone ? 47 : 58,
      r = full ? (p.phone ? 9 : 19) : p.phone ? 6 : 10;
    if (full)
      for (let py = 0; py < p.horizon; py++)
        for (let px = Math.max(0, x - 90); px < Math.min(p.W, x + 90); px++) {
          const ring = Math.floor((1 - Math.hypot(px - x, py - y) / 84) * 5 + (dither(px, py) - 0.5) * 0.7);
          if (ring > 0) s.lighten(px, py, ring * 0.035, '#9fb6e6');
        }
    s.ellipse(x, y, r, r, (px, py, nx, ny) => {
      if (full) {
        const sea = patches(px / 8 + 3, py / 7, 8);
        return sea > 0.6 ? '#c3cde0' : sea > 0.52 ? '#dbe3ee' : nx * 0.5 + ny * 0.6 > 0.52 ? '#d3dcea' : '#f6f8f8';
      }
      const lit = Math.hypot(nx + 0.42, ny + 0.3) > 0.93;
      return lit ? '#fff6e2' : mix(tone(SKY, evening(p, px, py)), '#ffffff', 0.07);
    });
  }
  function paintSun(s, p) {
    if (!C.sun) return;
    const y = p.horizon + 1 - Math.round(p.horizon * C.sunHigh),
      r = p.phone ? 9 : 14;
    if (C.sunHigh < 0.5)
      s.ellipse(p.sun, y, r, r, (px, py, nx, ny, d) => (py > p.horizon ? null : d > 0.8 ? C.sun[0] : C.sun[1]));
  }
  // thin high clouds, combed by the wind, they catch the red light first
  function paintFeathers(s, p) {
    for (let y = Math.round(p.horizon * 0.3); y < p.horizon * 0.86; y++)
      for (let x = 0; x < p.W; x++) {
        const bend = y + Math.sin(x / 95 + 1) * 7 - x * 0.05,
          room = Math.sin(((y / p.horizon - 0.3) / 0.56) * 3.14);
        const thick = patches(x / 85, bend / 9, 91) * 0.62 + patches(x / 24, bend / 2.1, 92) * 0.38 - 0.55,
          words = y > p.horizon * 0.66 ? 1 : clamp((Math.abs(x / p.W - 0.5) - 0.2) * 9, 0.25, 1);
        if (thick * room > 0.012)
          s.dot(
            x,
            y,
            y < p.horizon * 0.5 ? C.feather[0] : C.feather[1],
            Math.min(0.6, Math.ceil(thick * room * 26) * 0.16) * words,
          );
      }
  }

  // domes give the outline of a cloud, hundreds of small heads fill it from the back to the front
  function cloud(s, p, { x: cx, base, wide, high, seed, haze }) {
    const chance = random(seed),
      domes = [],
      heads = [];
    for (let n = 0; n < 9; n++) {
      const part = -0.86 + (n / 8) * 1.72 + chance.between(-0.08, 0.08),
        tall = (1 - Math.abs(part) ** 1.8) * chance.between(0.5, 1) + 0.12;
      domes.push({ x: cx + (part * wide) / 2, r: wide * chance.between(0.09, 0.15), tall: tall * high });
    }
    const topAt = x => {
      let top = 0;
      for (const d of domes) {
        const off = (x - d.x) / d.r;
        if (Math.abs(off) < 1) top = Math.max(top, d.tall * Math.sqrt(1 - off * off) ** 0.7);
      }
      // both ends come down to the horizon softly
      return top * clamp((1 - Math.abs(x - cx) / (wide * 0.56)) * 2.6, 0, 1) ** 0.8;
    };
    const small = clamp(high * 0.085, 1.7, 7);
    for (let n = 0; n < (wide * high) / (small * small * 0.62); n++) {
      const x = cx + (chance.between(-1, 1) * wide) / 2,
        top = topAt(x),
        up = chance() ** 0.8;
      if (top < 2) continue;
      heads.push({
        x,
        y: base - up * top,
        r: small * chance.between(0.65, 1.5) * (1.15 - up * 0.3),
        up: (up * top) / high,
        edge: up,
      });
    }
    heads.sort((a, b) => a.y - a.r * 0.4 - b.y + b.r * 0.4);
    const side = clamp((p.sun - cx) / (p.W * 0.2), -1, 1),
      over = C.sunHigh > 0.5 || C.moon === 'full' ? 0.75 : 0.25;
    for (const head of heads) {
      const slope = (topAt(head.x - side * 9) - topAt(head.x + side * 9)) / high,
        open = clamp(0.5 + slope * 1.3, 0, 1);
      const whole = 1.1 + head.up * 3.4 + open * 1.9 + head.edge ** 3 * 0.9;
      s.ellipse(head.x, head.y, head.r * 1.15, head.r, (x, y, nx, ny) => {
        if (y > base + Math.sin(x / 11 + seed) * 1.2 || x < 0 || x >= p.W) return null;
        const step = whole + (nx * side * (1 - over * 0.5) - ny * over) * 1.35 + (dither(x, y) - 0.5) * 0.3,
          color = tone(C.cloud, step);
        return haze ? mix(color, tone(SKY, evening(p, x, y)), haze) : color;
      });
    }
  }

  // ---------------------------------------------------------------- the far water, small waves that get longer towards you
  function paintFar(s, p) {
    const end = p.waves[1].y + 8,
      depth = end - p.horizon;
    for (let y = p.horizon + 1; y < end; y++)
      for (let x = 0; x < p.W; x++) {
        const down = y - p.horizon,
          part = down / depth,
          far = 900 / (down + 5),
          X = (x - p.W / 2) * far;
        const swell = patches(X / 420 + 40, far * 0.55, 4),
          small = patches(X / 95 + 90, far * 2.3 + (y / 3) * part, 9);
        const facet = (swell - 0.5) * 1.3 + (small - 0.5) * (0.8 + part) + (dither(x, y) - 0.5) * 0.12;
        let i = 1;
        while (i < C.far.length - 1 && C.far[i][0] < part) i++;
        let color = mix(
          C.far[i - 1][1],
          C.far[i][1],
          clamp((part - C.far[i - 1][0]) / (C.far[i][0] - C.far[i - 1][0]), 0, 1),
        );
        if (facet > 0.2) color = mix(color, C.light, 0.16 + Math.min(0.22, facet * 0.3));
        else if (facet > 0.06) color = mix(color, mix(C.light, C.dark, 0.3), 0.13);
        else if (facet < -0.2) color = mix(color, C.dark, 0.32);
        else if (facet < -0.07) color = mix(color, C.dark, 0.16);
        s.dot(x, y, color);
      }
  }

  // ---------------------------------------------------------------- one big wave
  // the ridge repeats after `long` pixels, so the picture can slide for ever
  function ridgeOf(wave, seed) {
    const turn = (Math.PI * 2) / wave.long,
      chance = random(seed),
      parts = wave.sums.map(n => [n, chance.between(0, 6.28), chance.between(0.7, 1)]);
    return x =>
      parts.reduce(
        (sum, [n, from, size]) => sum + Math.sin(x * turn * n + from) * size * wave.high * (wave.sums[0] / n) ** 0.85,
        0,
      );
  }
  // a pattern that ends where it begins
  const looped = (long, draw) => (x, y) => {
    const over = 90,
      a = draw(x, y);
    if (x < long - over) return a;
    const part = (x - long + over) / over;
    return a * (1 - part) + draw(x - long, y) * part;
  };
  function paintWave(wave, i, p) {
    const long = wave.long,
      near = (i + 1.4) / 5.4,
      top = Math.ceil(wave.high * 2.6) + 6,
      s = surface(long, top + wave.deep);
    const ridge = ridgeOf(wave, 40 + i * 7),
      size = 0.35 + near * 1.05;
    const body = looped(long, (x, y) => patches(x / (46 * size), y / (6.5 * size), 60 + i)),
      fine = looped(long, (x, y) => patches(x / (15 * size), y / (2.6 * size), 80 + i));
    const lace = looped(long, (x, y) => patches(x / (7 * size), y / (3.4 * size), 90 + i));
    for (let x = 0; x < long; x++) {
      const edge = top + ridge(x),
        slope = ridge(x + 2) - ridge(x - 2),
        high = clamp(0.5 - ridge(x) / (wave.high * 2.4), 0, 1);
      for (let y = Math.floor(edge); y < s.height; y++) {
        const down = Math.max(0, y - edge) / size,
          along = y - edge * 0.72;
        // thin water at the top lets the low sun through, most of all where the wave is high
        let step = 1.1 + Math.pow(down / 52, 0.62) * 6.4 - high * 1.5 * Math.max(0, 1 - down / 26) - slope * 0.1;
        step += (body(x, along) - 0.5) * 3.1 + (fine(x, along) - 0.5) * 1.7 + (1 - near) * 0.5;
        let color = tone(C.wave, clamp(step + (dither(x, y) - 0.5) * 0.3, 0, 7));
        const mirror = fine(x + 5, along * 1.3) - 0.56 - down / 260;
        if (mirror > 0.05 && down > 2) color = mix(color, C.light, Math.min(0.34, mirror * 1.7) * (1.15 - near * 0.45));
        color = mix(color, C.far[2][1], (1 - near) * 0.4);
        // only the highest places catch the sun, there the wave breaks and leaves a net of foam behind it
        if (down < 1.1) color = high > 0.62 ? C.crest[0] : high > 0.4 ? C.crest[1] : C.crest[2];
        const net = Math.abs(lace(x, along) - 0.5),
          open = Math.max(0, high - 0.3) * (1 - down / (30 + near * 30));
        if (near > 0.3 && down > 1 && net < 0.035 * open * 2.2) color = mix(color, C.foam[1], 0.62);
        const foam = lace(x + 40, along * 0.8) - 0.64 + (high - 0.66) * 0.75 - down / (16 + high * 20);
        if (foam > 0 && near > 0.25) color = foam > 0.06 ? C.foam[0] : foam > 0.025 ? C.foam[1] : C.foam[2];
        s.dot(x, y, color);
      }
    }
    return { picture: s.canvas(), ridge, top };
  }

  // ---------------------------------------------------------------- under the surface
  const GROUND = ['#0f2147', '#18335f', '#234b78', '#336890', '#4d8aa2', '#7db3b0', '#b4d8c2'];
  const ROCK = ['#101c40', '#1a2a57', '#29396d', '#3d4c82', '#586a96', '#7f93ab'];
  function paintDeep(p) {
    const H = p.H - p.top,
      s = surface(p.W, H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < p.W; x++) {
        const part = y / H,
          sunny = Math.max(0, 1 - Math.hypot((x - p.sun) / (p.W * 0.42), part * 0.95));
        s.dot(
          x,
          y,
          tone(
            DEEP,
            0.6 +
              Math.pow(part, 0.78) * 28 -
              sunny * 7 +
              (patches(x / 70, y / 16, 74) - 0.5) * 3 +
              (dither(x, y) - 0.5) * 0.8,
          ),
        );
      }
    paintBed(s, p, H);
    p.rays = [71, 83].map(seed => paintRays(p, H, seed));
    return s.canvas();
  }
  // the last sun falls in long slanting rays. there are two pictures of them, world.js lets one fade into the other
  function paintRays(p, H, seed) {
    const s = surface(p.W, H);
    for (let y = 0; y < H * 0.92; y++)
      for (let x = 0; x < p.W; x++) {
        const across = x + (y * (x - p.sun)) / -230,
          ray = patches(across / 15, 3, seed) * 0.72 + patches(across / 5, 5, seed + 1) * 0.28;
        const light =
          (ray - 0.52) *
          3.4 *
          Math.pow(1 - y / (H * 0.92), 1.2) *
          (0.5 + Math.max(0, 1 - Math.abs(x - p.sun) / (p.W * 0.45)));
        const step = Math.floor(light * 6 + dither(x, y) * 0.6);
        if (step > 0) s.dot(x, y, '#b6f3da').fade(x, y, Math.min(0.5, step * 0.095 * C.rays));
      }
    return s.canvas();
  }
  // far rocks in the blue, then the ground. at both sides it climbs into a reef
  function paintBed(s, p, H) {
    const chance = random(33),
      k = p.phone ? 0.72 : 1,
      side = x => Math.abs(x / p.W - 0.5) * 2;
    for (const [seed, high, color, rim] of [
      [4, 74, mix(C.deep[4], C.deep[5], 0.3), mix(C.deep[3], C.deep[4], 0.5)],
      [9, 52, mix(C.deep[5], C.deep[6], 0.3), mix(C.deep[4], C.deep[5], 0.2)],
    ])
      for (let x = 0; x < p.W; x++) {
        const top = H - (8 + side(x) ** 2.2 * high + Math.max(0, patches(x / 19, 1, seed) - 0.3) * 46) * k;
        for (let y = Math.floor(top); y < H; y++)
          s.dot(x, y, y - top < 1.2 ? rim : mix(color, C.deep[8], clamp((y - top) / 70, 0, 0.7)));
      }
    const reef = x => Math.max(0, side(x) - 0.55) / 0.45,
      ground = x =>
        H -
        (9 +
          patches(x / 38, 2, 15) * 9 +
          reef(x) ** 1.4 * 44 +
          (reef(x) > 0 ? (patches(x / 9, 4, 16) - 0.4) * 22 * Math.min(1, reef(x) * 3) : 0)) *
          k;
    for (let x = 0; x < p.W; x++)
      for (let y = Math.floor(ground(x)); y < H; y++) {
        const down = y - ground(x),
          rocky = reef(x) > 0.06 && y < H - (8 + patches(x / 14, 3, 18) * 9) * k;
        let color;
        if (rocky) {
          // broken stone, every piece has a light upper edge
          const piece = patches(x / 6.5, y / 5, 19),
            above = patches(x / 6.5, (y - 1.6) / 5, 19),
            slope = (piece - above) * 9;
          color = tone(ROCK, 1.9 + slope + (piece - 0.5) * 2.4 + (down < 2 ? 2 : 0) - down * 0.022);
        } else {
          const net = Math.abs(patches(x / 11, y / 3.4, 44) - 0.5);
          color = tone(
            GROUND,
            3.6 - down * 0.16 + (patches(x / 9, y / 2.2, 17) - 0.5) * 2 + (net < 0.03 ? 1.5 : 0) + (down < 1.2 ? 1 : 0),
          );
        }
        s.dot(x, y, hourly(color, 0.34));
      }
    p.ground = x => p.top + ground(clamp(x, 0, p.W - 1));
    for (let x = 3; x < p.W; x += chance.whole(4, 15)) {
      const rich = reef(x);
      // the name of the maker stands in the middle
      if (Math.abs(x - p.W / 2) < 52) continue;
      if (chance() > 0.16 + rich * 1.6) continue;
      coral(s, x, ground(x) + 3, chance.between(9, 16 + rich * 16) * k, chance);
      if (rich > 0.2 && chance.chance(0.7))
        coral(
          s,
          x + chance.whole(-5, 5),
          Math.min(H - 3, ground(x) + chance.between(14, 34) * k),
          chance.between(7, 14) * k,
          chance,
        );
    }
  }
  // things in the deep are tinted by the water between them and you
  const hourly = (color, part) => (p => mix(color, C.deep[C.fish ? 6 : 4], p))(C.fish ? part + 0.26 : part);
  function coral(s, x, y, tall, chance) {
    const picked = chance.pick([
      ['#7d2c55', '#d2587a', '#ff9fa0'],
      ['#8a3d2c', '#e07a4a', '#ffc27e'],
      ['#4a3488', '#8a68c8', '#c9aef2'],
      ['#7e6220', '#d8a83e', '#ffe08a'],
      ['#1f6a63', '#42a894', '#a4ecc8'],
    ]);
    const [dark, plain, light] = picked.map(color => hourly(color, 0.08));
    const kind = chance.whole(0, 2);
    if (kind === 0) return branch(s, x, y, tall, -1.57, Math.max(1, tall / 9), [dark, plain, light], chance);
    if (kind === 1) {
      // a brain coral, a ball with winding lines
      const r = tall * 0.42;
      return s.ellipse(x, y - r * 0.55, r * 1.3, r, (px, py, nx, ny) =>
        py > y
          ? null
          : Math.sin(px * 1.1 + Math.sin(py * 0.9) * 2.2) > 0.35
            ? dark
            : nx * 0.5 + ny > -0.15
              ? plain
              : light,
      );
    }
    // a fan with holes
    for (let i = 0; i < tall; i++) {
      const half = Math.sin(Math.min(1, i / tall + 0.12) * 2.75) * tall * 0.52;
      for (let w = -half; w <= half; w++)
        if (i < 3 ? Math.abs(w) < 1.5 : hash(Math.round(x + w) >> 1, i >> 1, 5) > 0.24)
          s.dot(
            x + w,
            y - i,
            Math.abs(w) > half - 1.5 || i > tall - 2 ? light : (Math.round(w) + i) % 4 ? plain : dark,
          );
    }
  }
  function branch(s, x, y, tall, angle, thick, colors, chance) {
    if (tall < 3) return s.dot(x, y, colors[2]).dot(x + 1, y, colors[2]);
    const long = tall * 0.46;
    for (let i = 0; i < long; i++)
      for (let w = -thick; w <= thick; w++)
        s.dot(
          x + Math.cos(angle) * i + w,
          y + Math.sin(angle) * i,
          w < -thick * 0.2 ? colors[2] : w > thick * 0.5 ? colors[0] : colors[1],
        );
    for (const turn of [-0.6, 0.05, 0.62])
      if (turn || chance.chance(0.6))
        branch(
          s,
          x + Math.cos(angle) * long,
          y + Math.sin(angle) * long,
          tall * chance.between(0.5, 0.66),
          angle + turn * chance.between(0.7, 1.2),
          thick * 0.7,
          colors,
          chance,
        );
  }

  function plan(W, H, phone) {
    const horizon = Math.round(H * 0.42),
      rows = [0.462, 0.494, 0.533, 0.58],
      line = 0.637,
      long = Math.max(W + 40, 420);
    const waves = rows.map((y, i) => ({
      y: Math.round(H * y),
      long,
      sums: [
        [9, 14, 23],
        [6, 11, 19],
        [5, 8, 15],
        [3, 7, 12],
      ][i],
      high: [1.2, 2.2, 3.4, 5][i],
      deep: Math.round(H * 0.13),
      speed: [2, -3, 4.4, -6][i],
    }));
    const front = { y: Math.round(H * line), long, sums: [3, 5, 9], high: 4.6, speed: 8 };
    return {
      W,
      H,
      phone,
      horizon,
      waves,
      front,
      top: Math.round(H * line) - 16,
      sun: Math.round(W * (phone ? (C.moon === 'full' ? 0.89 : 0.62) : C.moon === 'full' ? 0.835 : 0.64)),
      moonY: phone ? 43 : Math.round(horizon * 0.5),
    };
  }
  function make(W, H, phone, hour) {
    C = Hours.list[hour];
    SKY = blend(C.sky, 34);
    DEEP = blend(C.deep, 30);
    const p = Object.assign(plan(W, H, phone), { colors: C, hour }),
      s = surface(W, H);
    paintSky(s, p);
    paintFar(s, p);
    p.picture = s.canvas();
    p.waves.forEach((wave, i) => Object.assign(wave, paintWave(wave, i, p)));
    p.front.ridge = ridgeOf(p.front, 77);
    p.deep = paintDeep(p);
    return p;
  }
  return { make };
})();
