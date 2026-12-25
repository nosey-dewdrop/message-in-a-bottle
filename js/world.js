// world.js, the sea on the screen. Above the line waves and bottles, below it the water you look into.
window.World = (() => {
  'use strict';
  const { hash, clamp } = Pixel;
  const PICTURES_A_SECOND = 20;
  const SIZES = [0.15, 0.22, 0.34, 0.5, 0.68]; // a bottle on every wave, from far to near
  const FALL = 15; // seconds until a letter is gone

  function create({ canvas, calm, onAway, onLanded }) {
    const ctx = canvas.getContext('2d');
    let p,
      scale,
      life,
      glints,
      animals,
      weeds,
      letter = null,
      bubbles = [],
      rings = [],
      time = 8,
      last = 0;

    function build() {
      const phone = innerWidth <= 760;
      scale = Math.max(2, Math.round(Math.min(innerWidth / 700, innerHeight / 370)));
      canvas.width = Math.ceil(innerWidth / scale);
      canvas.height = Math.ceil(innerHeight / scale);
      p = Sea.make(canvas.width, canvas.height, phone, Hours.now());
      life = Life.make(phone);
      glints = findGlints();
      animals = settle();
      weeds = Array.from({ length: phone ? 9 : 26 }, (_, i) => {
        const side = i % 2,
          x = (hash(i, 1, 4) ** 1.5 * 0.3 + 0.01) * p.W;
        return {
          x: side ? p.W - x : x,
          tall: (24 + hash(i, 2, 4) * 42) * (phone ? 0.7 : 1),
          turn: hash(i, 3, 4) * 6,
          color: [
            ['#145048', '#1f7a62', '#58b98a'],
            ['#17465a', '#236a74', '#4fa39a'],
            ['#2a5a34', '#4a8a44', '#9cc766'],
          ][i % 3],
        };
      });
    }

    // ---------------------------------------------------------------- where the water is right now
    const slide = wave => (((time * wave.speed) % wave.long) + wave.long) % wave.long;
    const lift = i => Math.sin(time * 0.8 + i * 1.7) * (0.7 + i * 0.5);
    const waveAt = (i, x) => p.waves[i].y + lift(i) + p.waves[i].ridge(x + slide(p.waves[i]));
    const lineAt = x => p.front.y + lift(4) + p.front.ridge(x + slide(p.front));

    function drawWave(wave, i) {
      const left = -Math.round(slide(wave)),
        top = Math.round(wave.y - wave.top + lift(i));
      ctx.drawImage(wave.picture, left, top);
      if (left + wave.long < p.W) ctx.drawImage(wave.picture, left + wave.long, top);
    }
    // everything under the line, cut along whole pixels
    function openWater() {
      ctx.beginPath();
      ctx.moveTo(0, p.H);
      for (let x = 0; x < p.W; x++) {
        const y = Math.round(lineAt(x));
        ctx.lineTo(x, y);
        ctx.lineTo(x + 1, y);
      }
      ctx.lineTo(p.W, p.H);
      ctx.closePath();
      ctx.clip();
    }
    function drawLine() {
      for (let x = 0; x < p.W; x++) {
        const y = Math.round(lineAt(x)),
          foam = Pixel.patches((x + slide(p.front)) / 13, 1, 8);
        ctx.fillStyle = p.colors.fish ? 'rgba(120,180,200,.3)' : 'rgba(214,250,232,.38)';
        ctx.fillRect(x, y + 1, 1, 2 + Math.round(foam * 4));
        ctx.fillStyle = foam > 0.5 ? p.colors.foam[0] : p.colors.crest[1];
        ctx.fillRect(x, y - (foam > 0.58 ? 2 : foam > 0.48 ? 1 : 0), 1, foam > 0.58 ? 4 : foam > 0.48 ? 2 : 1);
        if (foam > 0.6 && hash(x, Math.floor(time * 3), 4) > 0.8) ctx.fillRect(x, y - 4, 1, 1);
      }
    }
    function drawRays() {
      const part = 0.5 + Math.sin(time * 0.5) * 0.5;
      p.rays.forEach((picture, i) => {
        ctx.globalAlpha = i ? part : 1 - part;
        ctx.drawImage(picture, 0, p.top);
      });
      ctx.globalAlpha = 1;
    }
    // small living dust, it is what makes water deep
    function drawDust() {
      ctx.fillStyle = p.colors.fish ? '#8ff5e6' : '#bfeee0';
      for (let i = 0; i < (p.phone ? 34 : 90); i++) {
        const x = (hash(i, 1, 6) * p.W + time * (1 + hash(i, 2, 6) * 2)) % p.W,
          y = p.front.y + 14 + ((hash(i, 3, 6) * 1.2 * p.H * 0.36 + Math.sin(time * 0.3 + i) * 5) % (p.H * 0.33));
        ctx.globalAlpha = 0.16 + hash(i, 4, 6) * 0.4;
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    // ---------------------------------------------------------------- the low sun on the water
    function findGlints() {
      const list = [];
      for (let y = p.horizon + 1; y < p.waves[3].y + 10; y++) {
        const near = (y - p.horizon) / (p.H * 0.2),
          half = 8 + near * 40;
        for (let n = 0; n < 4 + near * 5; n++) {
          const seed = hash(n, y, 8),
            x = Math.round(p.sun + (seed + hash(n, y, 9) - 1) * half);
          list.push({ x, y, wide: 1 + Math.round(near * 5 * hash(n, y, 2)), seed });
        }
      }
      return list;
    }
    function drawGlints(from, to) {
      for (const g of glints) {
        const shine = (g.seed * 7 + time * 0.3) % 1;
        if (shine > 0.5 || g.y < from || g.y >= to) continue;
        ctx.globalAlpha = shine < 0.2 ? 0.9 : 0.5;
        ctx.fillStyle = shine < 0.2 ? p.colors.glint[0] : p.colors.glint[1];
        ctx.fillRect(g.x, g.y, g.wide, 1);
      }
      ctx.globalAlpha = 1;
    }

    // ---------------------------------------------------------------- bottles of others, they only float by
    // out is how much of it stands above the water, near is how far down the face of its wave it is
    function floating() {
      const rows = p.phone ? [3, 3, 3, 2] : [6, 6, 5, 4],
        room = p.W + 90;
      return rows.flatMap((count, wave) =>
        Array.from({ length: count }, (_, i) => {
          const own = n => hash(i * 3 + 1, wave * 5 + n, 11),
            near = own(1),
            from = ((i + own(2) * 0.85) / count) * room,
            flat = own(3) < 0.4;
          return {
            wave,
            near,
            x: ((((from + time * [-0.4, 0.6, -1, 1.5][wave]) % room) + room) % room) - 45,
            size: (SIZES[wave] + (SIZES[wave + 1] - SIZES[wave]) * near) * (0.75 + own(4) * 0.55),
            angle: flat ? (own(5) < 0.5 ? -0.22 : -2.92) + own(6) * 0.2 : -0.7 - own(5) * 1.75,
            out: flat ? 0.62 : 0.5 + own(6) * 0.22,
            turn: own(7) * 6.3,
            kind: Math.floor(own(8) * 25),
          };
        }),
      );
    }
    const steps = angle => Math.round((angle % (Math.PI * 2)) * 16) / 16;
    function drawFloating(wave) {
      const next = wave < 3 ? p.waves[wave + 1].y : p.front.y;
      for (const b of floating()) {
        if (b.wave !== wave) continue;
        const tilt = waveAt(wave, b.x + 8) - waveAt(wave, b.x - 8),
          angle = steps(b.angle + tilt * 0.04 + Math.sin(time * 0.9 + b.turn) * 0.09),
          sprite = Bottle.draw(angle, true, true, Math.round(b.size * 50) / 50, b.kind),
          half = 30 * b.size * Math.abs(Math.sin(angle)) + 9 * b.size,
          water = Math.round(waveAt(wave, b.x) + 1 + b.near * (next - p.waves[wave].y) * 0.55),
          top = Math.round(water - half * 2 * b.out - (sprite.height / 2 - half) + Math.sin(time * 0.9 + b.turn)),
          seen = Math.min(sprite.height, water - top),
          left = Math.round(b.x - sprite.width / 2);
        if (seen < 1) continue;
        ctx.drawImage(sprite, 0, 0, sprite.width, seen, left, top, sprite.width, seen);
        // what is under the water can still be seen a little
        ctx.globalAlpha = 0.22;
        ctx.drawImage(
          sprite,
          0,
          seen,
          sprite.width,
          sprite.height - seen,
          left,
          water,
          sprite.width,
          sprite.height - seen,
        );
        ctx.globalAlpha = 1;
        drawCollar(b, water, angle);
      }
    }
    // the water breaks white around the glass
    function drawCollar(b, water, angle) {
      const wide = Math.max(2, Math.round((8 + Math.abs(Math.cos(angle)) * 18) * b.size));
      ctx.fillStyle = p.colors.foam[0];
      for (let x = -wide; x <= wide; x++)
        if (hash(x, b.kind, Math.floor(time * 2)) > 0.35) ctx.fillRect(Math.round(b.x) + x, water, 1, 1);
    }
    // old ones went down long ago, some still sink and some lie in the sand
    function drawSunken() {
      const list = p.phone
        ? [
            [0.3, 1, -2.8, 0.42, 3],
            [0.7, 0.42, -0.9, 0.36, 11],
          ]
        : [
            [0.36, 1, -2.85, 0.5, 3],
            [0.68, 1, -0.35, 0.4, 9],
            [0.44, 0.5, -1.2, 0.34, 11],
            [0.73, 0.7, -2.3, 0.44, 22],
          ];
      for (const [at, down, angle, size, kind] of list) {
        const lies = down === 1,
          x = at * p.W + (lies ? 0 : Math.sin(time * 0.25 + kind) * 7),
          sprite = Bottle.draw(lies ? angle : steps(angle + Math.sin(time * 0.4 + kind) * 0.2), true, true, size, kind),
          y = lies ? p.ground(x) - 7 * size : p.front.y + (p.H - p.front.y) * down + Math.sin(time * 0.3 + kind) * 4;
        ctx.globalAlpha = lies ? 0.9 : 0.72;
        ctx.drawImage(sprite, Math.round(x - sprite.width / 2), Math.round(y - sprite.height / 2));
        ctx.globalAlpha = 1;
      }
    }

    // ---------------------------------------------------------------- animals
    const low = () => p.H - (p.phone ? 34 : 30),
      high = () => p.front.y + 22;
    function settle() {
      const list = [],
        put = (kind, count, speed, more = {}) => {
          for (let i = 0; i < count; i++) {
            const seed = list.length + 1;
            list.push({
              kind,
              speed,
              x: hash(seed, 1, 3) * p.W,
              y: high() + hash(seed, 2, 3) * (low() - high()),
              way: hash(seed, 3, 3) > 0.5 ? 1 : -1,
              turn: hash(seed, 4, 3) * 6,
              own: seed,
              vx: 0,
              vy: 0,
              ...more,
            });
          }
        };
      put('moon', p.phone ? 2 : 4, 1.5, { floats: true });
      put('jelly', p.phone ? 1 : 2, 2, { floats: true });
      put('rose', p.phone ? 1 : 3, 8);
      put('blue', p.phone ? 1 : 2, 9);
      put('yellow', p.phone ? 1 : 3, 6);
      put('orange', p.phone ? 2 : 4, 7);
      put('turtle', 1, 6, { x: p.W * (p.phone ? 0.3 : 0.24), y: high() + (p.phone ? 34 : 40), way: 1 });
      return list;
    }
    // a school follows one point that nobody sees
    const school = { x: 0, y: 0, way: 1 };
    function moveSchool() {
      const long = p.W + 200,
        run = (time * 13) % (long * 2);
      school.way = run < long ? 1 : -1;
      school.x = (run < long ? run : long * 2 - run) - 100;
      school.y = high() + (low() - high()) * (0.42 + Math.sin(time * 0.17) * 0.3);
    }
    function drawSchool() {
      for (let i = 0; i < (p.phone ? 16 : 34); i++) {
        const back = hash(i, 1, 9),
          x = school.x - school.way * back * 74 + Math.sin(time * 0.9 + i) * 3,
          y = school.y + (hash(i, 2, 9) - 0.5) * 40 * Math.sin(0.5 + back * 2.4) + Math.sin(time * 1.3 + i * 2) * 2;
        show('small', x, y, school.way, time * 9 + i);
      }
    }
    function show(kind, x, y, way, turn, alpha = 1) {
      const film = life[kind][way > 0 ? 'right' : 'left'],
        sprite = film[((Math.floor(turn) % Life.STEPS) + Life.STEPS) % Life.STEPS];
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, Math.round(x - sprite.width / 2), Math.round(y - sprite.height / 2));
      ctx.globalAlpha = 1;
    }
    function moveAnimal(a, seconds) {
      if (a.floats) {
        a.x += Math.sin(time * 0.2 + a.turn) * seconds * 3;
        a.y += Math.sin(time * 0.33 + a.turn * 2) * seconds * 4;
      } else swim(a, seconds);
      a.y = clamp(a.y, high() + (a.kind === 'turtle' ? 8 : 0), low() + 14);
    }
    // it goes its way, and comes when there is something to eat
    function swim(a, seconds) {
      const crumb = Food.closest(a.x, a.y, a.own),
        slow = a.kind === 'turtle' ? 0.45 : 1,
        mouth = a.kind === 'turtle' ? 20 : 11;
      a.hungry = !!crumb;
      let vx = a.way * a.speed,
        vy = a.y > low() ? -5 : Math.sin(time * 0.5 + a.turn) * 2.4;
      if (crumb) {
        const side = crumb.x - a.x;
        if (Math.abs(side) > 5) a.way = Math.sign(side);
        const x = crumb.x - a.way * mouth - a.x,
          y = crumb.y - a.y,
          far = Math.hypot(x, y) || 1,
          speed = Math.min(64, 18 + far * 0.8) * slow;
        [vx, vy] = [(x / far) * speed, (y / far) * speed];
        if (far < 5) eat(a, crumb);
      }
      const [awayX, awayY] = makeRoom(a);
      vx += awayX;
      vy += awayY;
      // a fish needs a moment to get faster and to stop
      const quick = Math.min(1, seconds * 3.4);
      a.vx += (vx - a.vx) * quick;
      a.vy += (vy - a.vy) * quick;
      a.x += a.vx * seconds;
      a.y += a.vy * seconds;
      if (a.x > p.W + 44) a.way = -1;
      if (a.x < -44) a.way = 1;
    }
    // two fish never lie on each other for long, they push apart
    const ROOM = 30;
    function makeRoom(a) {
      let x = 0,
        y = 0;
      for (const b of animals) {
        const far = Math.hypot(a.x - b.x, (a.y - b.y) * 1.6);
        if (b === a || b.floats || far > ROOM) continue;
        const push = (1 - far / ROOM) * 34;
        x += Math.sign(a.x - b.x || a.own - b.own) * push * 0.6;
        y += Math.sign(a.y - b.y || a.own - b.own) * push;
      }
      return [x, y];
    }
    function eat(a, crumb) {
      crumb.eaten = true;
      if (Math.random() < 0.6) bubbles.push({ x: crumb.x, y: crumb.y - 3, turn: a.turn });
    }
    function drawWeeds() {
      for (const w of weeds) {
        const root = p.ground(w.x) + 3;
        for (let i = 0; i < w.tall; i++) {
          const x = Math.round(w.x + Math.sin(i * 0.09 + w.turn - time * 0.8) * (i / w.tall) * 6),
            y = Math.round(root - i);
          ctx.fillStyle = w.color[0];
          ctx.fillRect(x, y, i < w.tall * 0.5 ? 2 : 1, 1);
          if (i % 5 || i < 4) continue;
          const way = i % 10 ? 1 : -1,
            long = 3 + Math.round((1 - i / w.tall) * 4);
          for (let n = 1; n <= long; n++) {
            ctx.fillStyle = n < long * 0.6 ? w.color[1] : w.color[2];
            ctx.fillRect(x + way * n, y - Math.round(n * 0.55), 1, n === 1 || n === long ? 1 : 2);
          }
        }
      }
    }
    function drawWhale() {
      const run = ((time * 5.5) % (p.W + 420)) - 210;
      show('whale', run, high() + (p.phone ? 34 : 38) + Math.sin(time * 0.2) * 4, 1, time * 1.1, 0.62);
    }

    // ---------------------------------------------------------------- the visitor's letter: a splash, a moment on the water, then down
    const GRAVITY = 420;
    function drawLetter(seconds) {
      if (letter.born) return drawSinking();
      letter.speed += GRAVITY * seconds;
      letter.y += letter.speed * seconds;
      letter.angle += seconds * 1.6;
      if (letter.y > lineAt(letter.x)) {
        Object.assign(letter, { born: time, from: letter.angle });
        rings.push({ x: letter.x, born: time });
        return onLanded();
      }
      const sprite = Bottle.draw(steps(letter.angle), true, true, 0.8, letter.kind);
      ctx.drawImage(sprite, Math.round(letter.x - sprite.width / 2), Math.round(letter.y - sprite.height / 2));
    }
    function drawSinking() {
      const age = time - letter.born,
        x = letter.x + Math.sin(age * 0.8) * (3 + age),
        down = Math.max(0, age - 2.1) / (FALL - 2.6),
        dip = Math.sin(Math.min(1, age / 0.9) * Math.PI) * 13,
        y = lineAt(x) + dip - 6 + down * (p.H - p.front.y + 6);
      if (Math.random() < 0.2) bubbles.push({ x: x + Math.random() * 10 - 5, y: y + 4, turn: Math.random() * 6 });
      // it turns from the angle it fell with to the one it floats with
      const rest = -1 + Math.sin(age * 0.7) * 0.3 + down * 1.7,
        still = Math.min(1, age / 1.2),
        turns = Math.round((letter.from - rest) / (Math.PI * 2)) * Math.PI * 2,
        sprite = Bottle.draw(steps((letter.from - turns) * (1 - still) + rest * still), true, true, 0.75, letter.kind);
      ctx.globalAlpha = clamp((1 - down) * 4, 0, 1);
      ctx.drawImage(sprite, Math.round(x - sprite.width / 2), Math.round(y - sprite.height / 2));
      ctx.globalAlpha = 1;
      if (down >= 1) letter = null;
    }
    function drawSplash() {
      rings = rings.filter(r => time - r.born < 1.1);
      ctx.fillStyle = '#fff6e6';
      for (const r of rings)
        for (let i = 0; i < 18; i++) {
          const age = time - r.born,
            side = (hash(i, 1, 2) - 0.5) * 64,
            up = 26 + hash(i, 2, 2) * 46;
          ctx.fillRect(Math.round(r.x + side * age), Math.round(lineAt(r.x) - up * age + 62 * age * age), 2, 2);
        }
    }
    function drawBubbles(seconds) {
      bubbles = bubbles.filter(b => (b.y -= seconds * 16) > lineAt(b.x) + 3);
      ctx.fillStyle = '#c8f4ea';
      for (const b of bubbles) ctx.fillRect(Math.round(b.x + Math.sin(time * 3 + b.turn) * 1.5), Math.round(b.y), 2, 2);
    }

    // ---------------------------------------------------------------- the night
    const drawAnimal = a =>
      show(a.kind, a.x, a.y, a.way, time * (a.floats ? 3 : a.kind === 'turtle' ? 3.4 : a.hungry ? 13 : 7) + a.turn);
    // at night the water is dark, only the jellyfish and the dust shine
    function darken() {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = p.colors.fish;
      ctx.fillRect(0, p.top, p.W, p.H);
      ctx.globalCompositeOperation = 'source-over';
      animals.filter(a => a.floats).forEach(drawGlow);
    }
    // their own light, painted once for each colour and scattered so that no ring can be seen
    const glows = { moon: paintGlow('#8fb4ff'), jelly: paintGlow('#ff9ad2') };
    function paintGlow(color) {
      const size = 64,
        s = Pixel.surface(size, size);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const near = Math.max(0, 1 - Math.hypot(x - 32, y - 32) / 32),
            step = Math.floor(near * near * 9 + Pixel.dither(x, y));
          if (step > 0) s.dot(x, y, color).fade(x, y, step * 0.05);
        }
      return s.canvas();
    }
    function drawGlow(a) {
      ctx.globalAlpha = 0.8 + Math.sin(time * 1.1 + a.turn) * 0.2;
      ctx.drawImage(glows[a.kind], Math.round(a.x) - 32, Math.round(a.y) - 38);
      ctx.globalAlpha = 1;
    }

    // ---------------------------------------------------------------- the picture
    function draw(seconds) {
      ctx.drawImage(p.picture, 0, 0);
      drawGlints(0, p.waves[0].y - 2);
      p.waves.forEach((wave, i) => {
        drawWave(wave, i);
        drawFloating(i);
        drawGlints(wave.y + 4, i < 3 ? p.waves[i + 1].y - 2 : p.H);
      });
      ctx.save();
      openWater();
      ctx.drawImage(p.deep, 0, p.top);
      drawWhale();
      drawRays();
      drawSunken();
      drawWeeds();
      drawSchool();
      animals.filter(a => !a.floats).forEach(drawAnimal);
      if (p.colors.fish) darken();
      animals.filter(a => a.floats).forEach(drawAnimal);
      drawDust();
      drawBubbles(seconds);
      ctx.restore();
      Food.draw(ctx);
      if (letter) drawLetter(seconds);
      drawLine();
      drawSplash();
    }
    function frame(now) {
      requestAnimationFrame(frame);
      // a bottle that falls needs more pictures
      const quick = letter && !letter.born;
      if (now - last < (quick ? 14 : 1000 / PICTURES_A_SECOND) || document.hidden) return;
      const seconds = Math.min(0.15, (now - last) / 1000),
        still = calm && !letter && !Food.count();
      last = now;
      if (!still) {
        time += seconds;
        moveSchool();
        Food.move(seconds, lineAt, p.ground);
        animals.forEach(a => moveAnimal(a, seconds));
      }
      draw(still ? 0 : seconds);
    }

    // the hour turns while the page is open
    setInterval(() => p.hour !== Hours.now() && build(), 30000);
    addEventListener('hashchange', build);
    let resize;
    addEventListener('resize', () => {
      clearTimeout(resize);
      resize = setTimeout(build, 180);
    });
    // a touch feeds the fish, a finger that stays down goes on
    let fed = 0;
    const feed = event => {
      fed = performance.now();
      Food.drop(event.clientX / scale, event.clientY / scale);
    };
    canvas.onpointerdown = event => {
      onAway();
      feed(event);
    };
    canvas.onpointermove = event => event.buttons && performance.now() - fed > 140 && feed(event);
    // a bottle falls from a place of the screen
    function drop(atX, atY) {
      const x = clamp(atX / scale, 20, p.W - 20),
        y = Math.min(atY / scale, lineAt(x) - 30);
      letter = { x, y, speed: 0, angle: -1, kind: Math.floor(Math.random() * 25) };
    }
    build();
    requestAnimationFrame(frame);
    return { drop };
  }
  return { create };
})();
