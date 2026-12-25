// paper.js, the sheet you write on. Its edge is torn by hand, it was folded once, sea things are printed at its foot.
window.Paper = (() => {
  'use strict';
  const { surface, patches, hash, dither, random, mix } = Pixel;
  const SIZE = 2; // one pixel of the drawing is two on the screen, like the sea
  const SHEET = ['#a9b8da', '#cbd6ec', '#e4ebf7', '#f3f7fc', '#ffffff'];

  function sheet(s, W, H) {
    const torn = (along, seed) => 1.5 + patches(along / 7, 1, seed) * 2.6 + hash(along, 1, seed) * 0.9;
    const fold = Math.round(H * 0.5);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const edge = Math.min(x - torn(y, 1), W - 1 - x - torn(y, 2), y - torn(x, 3), H - 1 - y - torn(x, 4));
        if (edge < 0) continue;
        let light = 3.3 + (patches(x / 26, y / 20, 5) - 0.5) * 0.9 - Math.max(0, 1 - edge / 13) * 1.1;
        if (y === fold) light -= 0.8;
        if (y === fold + 1) light += 0.7;
        if (edge < 1) light = 0.6;
        const color = SHEET[Math.max(0, Math.min(4, Math.round(light + (dither(x, y) - 0.5) * 0.5)))];
        s.dot(x, y, hash(x, y, 9) > 0.996 ? mix(color, '#8fa3cf', 0.45) : color);
      }
  }

  // ---------------------------------------------------------------- the things at its foot
  const RED = ['#c4574f', '#ea8068', '#ffb08e'],
    GREEN = ['#2f7f74', '#4fae93', '#93d6b0'],
    GOLD = ['#b98534', '#e8b85a', '#ffe09a'],
    ROSE = ['#b45c86', '#e08fae', '#ffc9d2'];
  function star(s, cx, cy, r) {
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const far = Math.hypot(x, y),
          turn = Math.abs((((((Math.atan2(y, x) + 1.571 + 0.25) / 1.2566) % 1) + 1.5) % 1) - 0.5) * 2,
          reach = r * (0.4 + 0.6 * (1 - turn) ** 1.4);
        if (far > reach) continue;
        const dots = turn < 0.16 && far > 2 && Math.round(far) % 3 === 0;
        s.dot(cx + x, cy + y, dots ? RED[2] : far > reach - 1.2 ? RED[0] : RED[1]);
      }
  }
  // a scallop, its ribs meet at the foot
  function shell(s, cx, foot, r) {
    for (let y = 0; y <= r * 1.5; y++)
      for (let x = -r; x <= r; x++) {
        const angle = Math.atan2(x, y + 2),
          far = Math.hypot(x, y + 2),
          rim = r * 1.42 + Math.cos(angle * 13) * 0.9;
        if (far > rim || Math.abs(angle) > 0.95) continue;
        const rib = Math.cos(angle * 13);
        s.dot(cx + x, foot - y, far > rim - 1.2 ? ROSE[0] : rib > 0.35 ? ROSE[2] : rib < -0.6 ? ROSE[0] : ROSE[1]);
      }
    s.dot(cx - 2, foot + 1, ROSE[0])
      .dot(cx - 1, foot + 1, ROSE[1])
      .dot(cx, foot + 1, ROSE[1]);
    s.dot(cx + 1, foot + 1, ROSE[1]).dot(cx + 2, foot + 1, ROSE[0]);
  }
  function weed(s, x, foot, tall, lean) {
    for (let i = 0; i < tall; i++) {
      const at = Math.round(x + Math.sin(i * 0.2 + lean) * 2 * (i / tall));
      s.dot(at, foot - i, GREEN[0]);
      if (i % 4 || i < 3) continue;
      const way = i % 8 ? 1 : -1;
      for (let n = 1; n < 5 - (i / tall) * 2; n++) s.dot(at + way * n, foot - i - (n >> 1), GREEN[n > 2 ? 2 : 1]);
    }
  }
  function coral(s, x, y, tall, angle, chance) {
    for (let i = 0; i < tall; i++) {
      const px = x + Math.cos(angle) * i,
        py = y + Math.sin(angle) * i;
      s.dot(px, py, GOLD[1]).dot(px + 1, py, GOLD[0]);
      if (i > tall - 2) s.dot(px, py, GOLD[2]);
    }
    if (tall < 4) return;
    for (const side of [-0.6, 0.55])
      coral(
        s,
        x + Math.cos(angle) * tall,
        y + Math.sin(angle) * tall,
        tall * chance.between(0.58, 0.76),
        angle + side,
        chance,
      );
  }
  function foot(s, W, H) {
    const ground = H - 9;
    // sand, more of it at both corners
    for (let x = 6; x < W - 6; x++) {
      const side = Math.abs(x / W - 0.5) * 2,
        high = Math.max(0, side - 0.42) * 7 + patches(x / 9, 1, 21) * 1.5 - 0.6;
      for (let y = 0; y < high; y++) s.dot(x, ground + 2 - y, y > high - 1.2 ? '#dfe7f5' : '#b9c7e3');
    }
    const chance = random(4);
    weed(s, 11, ground, 27, 0);
    weed(s, 18, ground, 17, 2);
    coral(s, 29, ground, 6, -1.55, chance);
    star(s, 44, ground - 2, 5);
    weed(s, W - 17, ground, 23, 1);
    shell(s, W - 30, ground, 6);
    coral(s, W - 44, ground, 4.5, -1.6, chance);
  }

  // one large sheet is painted once, every size is put together from its four quarters
  const large = {};
  function largeSheet(W, H, withFoot) {
    const kept = large[withFoot];
    if (kept && kept.width >= W && kept.height >= H) return kept;
    const s = surface(Math.max(W, 352), Math.max(H, 380));
    sheet(s, s.width, s.height);
    if (withFoot) foot(s, s.width, s.height);
    return (large[withFoot] = s.canvas());
  }
  function draw(canvas, width, height, withFoot) {
    const W = Math.round(width / SIZE),
      H = Math.round(height / SIZE),
      from = largeSheet(W, H, withFoot),
      ctx = canvas.getContext('2d'),
      left = W >> 1,
      high = H >> 1;
    canvas.width = W;
    canvas.height = H;
    for (const [x, wide] of [
      [0, left],
      [left, W - left],
    ])
      for (const [y, tall] of [
        [0, high],
        [high, H - high],
      ])
        ctx.drawImage(from, x && from.width - wide, y && from.height - tall, wide, tall, x, y, wide, tall);
  }
  return { draw };
})();
