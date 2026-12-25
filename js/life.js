// life.js, who lives in the sea: small and big fish, a turtle, jellyfish and a whale far away.
// Every animal is drawn in code, a few pictures for its movement, and looks to the right.
window.Life = (() => {
  'use strict';
  const { surface, clamp, mix } = Pixel;
  const STEPS = 6;

  const mirrored = canvas => {
    const copy = document.createElement('canvas'),
      ctx = copy.getContext('2d');
    copy.width = canvas.width;
    copy.height = canvas.height;
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, -canvas.width, 0);
    return copy;
  };
  // draw(step) becomes { right: [...], left: [...] }
  function film(draw) {
    const right = Array.from({ length: STEPS }, (_, i) => draw((i / STEPS) * Math.PI * 2).canvas());
    return { right, left: right.map(mirrored) };
  }

  // ---------------------------------------------------------------- fish
  // long and high in pixels, colours [back, side, belly, fin], band(u, v) may give another colour
  function fish({ long, high, colors, band, forked = true }) {
    const [back, side, belly, fin] = colors;
    return film(turn => {
      const w = long + 6,
        h = high + 8,
        s = surface(w, h),
        cy = h / 2,
        body = long * 0.76,
        nose = w - 2;
      const wag = far => Math.sin(turn - far * 2) * far * far * high * 0.16;
      const half = u => (high / 2) * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 0.72)), 0.8);
      const tail = long - body;
      for (let i = 0; i < tail + 2; i++) {
        const far = 1 + i / tail / 3,
          spread = 1 + (i / tail) * high * 0.42;
        for (let v = -spread; v <= spread; v++)
          if (!forked || Math.abs(v) > (i / tail - 0.45) * spread)
            s.dot(nose - body - i + 1, cy + v + wag(far), Math.abs(v) > spread - 1 ? mix(fin, '#ffffff', 0.25) : fin);
      }
      for (let i = 0; i < body * 0.4; i++)
        s.dot(nose - body * 0.34 - i, cy - half(0.34 + (i / body) * 0.9) - 1 + wag(0.4), fin).dot(
          nose - body * 0.34 - i,
          cy - half(0.34 + (i / body) * 0.9) + wag(0.4),
          fin,
        );
      for (let i = 0; i < body; i++) {
        const u = i / body,
          tall = half(u);
        for (let v = -tall; v <= tall; v++) {
          const place = v / (tall || 1),
            own = band?.(u, place);
          s.dot(nose - i, cy + v + wag(u), own || (place < -0.42 ? back : place > 0.45 ? belly : side));
        }
      }
      const flap = Math.sin(turn * 2) > 0 ? 1 : 0;
      if (high > 6)
        for (let i = 0; i < high * 0.3; i++)
          s.dot(nose - body * 0.42 - i, cy + high * 0.12 + i * (0.4 + flap * 0.4), fin).dot(
            nose - body * 0.42 - i,
            cy + high * 0.12 + 1 + i * (0.4 + flap * 0.4),
            fin,
          );
      if (high > 9)
        s.rect(nose - body * 0.2, cy - high * 0.16, 3, 3, '#fff6e2').rect(
          nose - body * 0.2 + 1,
          cy - high * 0.16,
          2,
          2,
          '#16142c',
        );
      else s.rect(nose - body * 0.18, cy - 1, high > 5 ? 2 : 1, high > 5 ? 2 : 1, '#16142c');
      return s;
    });
  }

  // ---------------------------------------------------------------- a turtle, it rows with its long front flippers
  const turtle = () =>
    film(turn => {
      const s = surface(58, 46),
        cx = 28,
        cy = 21,
        row = Math.sin(turn);
      const flipper = (x, y, long, angle, wide, light) => {
        for (let i = 0; i < long; i++)
          for (let w = -wide; w <= wide; w++) {
            const thin = wide * Math.sin(Math.min(1, i / long + 0.25) * 2.9);
            if (Math.abs(w) <= thin)
              s.dot(
                x + Math.cos(angle) * i - Math.sin(angle) * w,
                y + Math.sin(angle) * i + Math.cos(angle) * w,
                (i + Math.round(w * 2)) % 5 === 0 ? '#2d6a5a' : light ? '#7fb98a' : '#4f8d74',
              );
          }
      };
      flipper(cx + 8, cy + 3, 15, 1.9 + row * 0.55, 2.6, false);
      flipper(cx - 13, cy + 4, 9, 2.6 - row * 0.3, 2.2, false);
      s.ellipse(cx + 21, cy - 1, 6, 4.6, (x, y, nx, ny) =>
        (x + y * 2) % 5 === 0 ? '#3f7d68' : ny < -0.1 ? '#93c795' : '#6aa582',
      );
      s.rect(cx + 23, cy - 3, 2, 2, '#14142c').rect(cx + 24, cy + 1, 3, 1, '#3f7d68');
      s.ellipse(cx, cy + 4, 16, 5, () => '#e8d7a0');
      s.ellipse(cx, cy, 18, 10, (x, y, nx, ny) => {
        if (y > cy + 5) return null;
        const line = Math.abs(((x - cx + Math.round(ny * 3) + 60) % 9) - 4) > 3 || Math.abs(ny + 0.25) < 0.08;
        return line ? '#5a3f36' : nx * -0.4 - ny > 0.45 ? '#d39b5e' : nx * -0.4 - ny > 0 ? '#a87048' : '#80513e';
      });
      for (let i = -17; i < 18; i++) s.dot(cx + i, cy + 5, '#c9a06a');
      flipper(cx + 9, cy + 6, 20, 1.75 + row * 0.8, 3.4, true);
      flipper(cx - 14, cy + 6, 10, 2.7 - row * 0.4, 2.4, true);
      return s;
    });

  // ---------------------------------------------------------------- jellyfish, seen through
  const jelly = ([rim, bell, light], size) =>
    film(turn => {
      const pump = Math.sin(turn),
        wide = size * (0.5 + pump * 0.06),
        high = size * (0.42 - pump * 0.05),
        s = surface(size + 8, Math.round(size * 2.3)),
        cx = s.width / 2,
        cy = size * 0.55;
      for (let n = -3; n <= 3; n++) {
        const long = size * (1.45 - Math.abs(n) * 0.13);
        for (let i = 0; i < long; i++)
          s.dot(
            cx + n * wide * 0.27 + Math.sin(i * 0.28 - turn + n) * (0.6 + i * 0.05),
            cy + i,
            n % 2 ? rim : bell,
            Math.abs(n) < 2 ? 1 : 0.8,
          );
        if (Math.abs(n) < 2)
          for (let i = 0; i < long * 0.5; i++)
            s.dot(cx + n * wide * 0.27 + 1 + Math.sin(i * 0.4 - turn) * 1.3, cy + i, light);
      }
      s.ellipse(cx, cy, wide, high, (x, y, nx, ny) =>
        y > cy + 1
          ? null
          : y > cy - 1
            ? (x + 40) % 3
              ? rim
              : light
            : nx * 0.7 + ny < -0.72
              ? '#fff2f4'
              : Math.abs(nx) < 0.36 && ny > -0.5
                ? light
                : nx > 0.45
                  ? rim
                  : bell,
      );
      return s;
    });

  // ---------------------------------------------------------------- a whale, only its shape in the far blue
  const whale = (long, color, light) =>
    film(turn => {
      const s = surface(long + 6, Math.round(long * 0.42)),
        cy = s.height * 0.46;
      const middle = u => Math.sin(turn - u * 1.5) * u * u * long * 0.055;
      const nose = u => Math.sqrt(1 - (1 - Math.min(1, u / 0.12)) ** 2);
      const half = u =>
        nose(u) * long * 0.105 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u * 0.93 + 0.05, 0, 1), 0.55)), 0.75);
      for (let i = 0; i < long * 0.88; i++) {
        const u = i / (long * 0.88),
          tall = Math.max(u < 0.1 ? 0 : 1.4, half(u));
        for (let v = -tall; v < tall * 1.1; v++)
          s.dot(
            long + 2 - i,
            cy + v + middle(u),
            v > tall * 0.45 && u < 0.6 ? (Math.round(v + 40) % 2 ? light : color) : color,
          );
      }
      for (let i = 0; i < long * 0.13; i++)
        for (let w = -2 - i * 0.12; w < 2; w++)
          s.dot(long * 0.13 + 4 - i, cy + middle(1.08) + w + Math.sin(turn - 1.9) * i * 0.35 - i * 0.12, color);
      for (let i = 0; i < long * 0.17; i++)
        for (let w = 0; w < 4 - (i / long) * 18; w++)
          s.dot(long * 0.72 - i * 0.7 + w, cy + long * 0.07 + i * (0.6 + Math.sin(turn) * 0.12), light);
      s.rect(long * 0.86, cy + long * 0.012, 2, 1, '#0f193b');
      return s;
    });

  function make(phone) {
    return {
      small: fish({ long: 11, high: 4, colors: ['#3f7fa8', '#a8dfe0', '#e9fff4', '#7fc3cf'] }),
      orange: fish({
        long: 21,
        high: 11,
        colors: ['#e2662c', '#ff8c3c', '#ffb05c', '#f07a30'],
        forked: false,
        band: u =>
          Math.abs(u - 0.32) < 0.055 || Math.abs(u - 0.64) < 0.05
            ? '#fff4e4'
            : Math.abs(u - 0.32) < 0.09 || Math.abs(u - 0.64) < 0.085
              ? '#3a1c34'
              : null,
      }),
      yellow: fish({
        long: 24,
        high: 17,
        colors: ['#e6b02e', '#ffd84e', '#fff09a', '#f2c23c'],
        band: (u, v) => (Math.abs(u - 0.2 - v * 0.02) < 0.05 ? '#2b2a5a' : null),
      }),
      blue: fish({
        long: 34,
        high: 15,
        colors: ['#2a3f9a', '#4a78dc', '#9cc4f4', '#ffd060'],
        band: (u, v) => (v > -0.5 && v < -0.1 && u > 0.3 && u < 0.86 ? '#1c2460' : null),
      }),
      rose: fish({
        long: 28,
        high: 12,
        colors: ['#a83a68', '#ea7690', '#ffc2b4', '#d0547c'],
        band: (u, v) => (Math.sin(u * 34) > 0.6 && v < 0.35 ? '#c24f78' : null),
      }),
      turtle: turtle(),
      jelly: jelly(['#b0609c', '#e79ac0', '#ffd6de'], phone ? 17 : 22),
      moon: jelly(['#6f7fd0', '#a8b8f0', '#e2ecff'], phone ? 12 : 15),
      whale: whale(phone ? 104 : 176, '#1c4a7a', '#2a628f'),
    };
  }
  return { make, STEPS };
})();
