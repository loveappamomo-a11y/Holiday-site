/* PocketStaffs glow scenes: a 3D network of glowing points and filaments, the same look as the homepage voice orb,
   built into a shape for each demo page. Use: <canvas data-glow="bubble|signal|terrain"></canvas> inside a dark box.
   It turns slowly, leans toward the pointer, and pulses when you press it. Pure canvas 2D, no library. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  // a page can ask the scenes to hold still (the phone demo does during a voice call): class ps-calm on <html>
  // plus a ps:calm event on document. The last frame stays on screen.
  const calm = () => document.documentElement.classList.contains('ps-calm');

  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  const fib = (i, n) => { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; };

  // link each point to its k nearest neighbours in the same group
  function knn(P, k, maxD) {
    const L = [];
    for (let i = 0; i < P.length; i++) {
      const d = [];
      for (let j = 0; j < P.length; j++) if (j !== i && P[j].g === P[i].g) d.push([(P[i].x - P[j].x) ** 2 + (P[i].y - P[j].y) ** 2 + (P[i].z - P[j].z) ** 2, j]);
      d.sort((a, b) => a[0] - b[0]);
      for (let m = 0; m < k && m < d.length; m++) if (d[m][1] > i && d[m][0] < maxD * maxD) L.push([i, d[m][1]]);
    }
    return L;
  }

  /* ---------- the shapes ---------- */
  const SCENES = {
    // a speech bubble, its tail, and three typing dots that bounce in turn
    bubble(rnd) {
      const P = [], L = [], A = 1.25, B = .78, T = .2;
      const se = th => [A * Math.sign(Math.cos(th)) * Math.sqrt(Math.abs(Math.cos(th))), B * Math.sign(Math.sin(th)) * Math.sqrt(Math.abs(Math.sin(th)))];
      const tailAt = th => th > Math.PI * .62 && th < Math.PI * .72;      // where the tail leaves the outline (bottom left)
      for (const [face, z] of [[0, -T], [1, T]]) {               // two outlines: the bubble has thickness
        const n = 120, s0 = P.length;
        for (let i = 0; i < n; i++) { const [x, y] = se(i / n * TAU); P.push({ x, y, z, g: 0 }); L.push([s0 + i, s0 + (i + 1) % n]); }
        if (face) for (let i = 0; i < n; i += 6) L.push([s0 + i, s0 - n + i]);   // struts between front and back
      }
      const cols = 15, rows = 9, grid = [];                      // a clean mesh across the front face
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = (c / (cols - 1) * 2 - 1) * .9, y = (r / (rows - 1) * 2 - 1) * .86, k = (x ** 4) + (y ** 4);
        if (k > .55) { grid.push(-1); continue; }
        grid.push(P.length); P.push({ x: x * A, y: y * B, z: T, g: 0, mesh: 1 });
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = grid[r * cols + c]; if (i < 0) continue;
        if (c < cols - 1 && grid[r * cols + c + 1] >= 0) L.push([i, grid[r * cols + c + 1]]);
        if (r < rows - 1 && grid[(r + 1) * cols + c] >= 0) L.push([i, grid[(r + 1) * cols + c]]); }
      const tip = P.length; P.push({ x: -1.05, y: 1.32, z: 0, g: 0 });   // the tail: two edges meeting in a point
      [[se(Math.PI * .6), -T], [se(Math.PI * .6), T], [se(Math.PI * .74), -T], [se(Math.PI * .74), T]].forEach(([[x, y], z]) => {
        const s0 = P.length; for (let k = 1; k < 8; k++) { const u = k / 8; P.push({ x: x + (-1.05 - x) * u, y: y + (1.32 - y) * u, z: z * (1 - u), g: 0 }); L.push([k === 1 ? s0 : s0 + k - 2, s0 + k - 1]); }
        L.push([s0 + 6, tip]);
      });
      for (let k = 0; k < 3; k++) { const s0 = P.length; for (let i = 0; i < 40; i++) { const p = fib(i, 40); P.push({ x: (k - 1) * .44 + p[0] * .13, y: p[1] * .13, z: T + .05 + p[2] * .13, g: 1 + k, hot: 1, dot: k }); }
        L.push(...knn(P.slice(s0), 3, .2).map(([a, b]) => [a + s0, b + s0])); }
      return { P, L, size: .28, lift: .07, spin: .4, sway: .7, tilt: -.06,
        move(p, t) { if (p.dot === undefined) return; const b = Math.max(0, Math.sin(t * 4.2 - p.dot * 1.1)); p.dy = -b * .18; p.glow = b; } };
    },
    // a voice at the centre with call rings orbiting it, signals running round the rings
    signal(rnd) {
      const P = [], L = [];
      for (let i = 0; i < 120; i++) { const p = fib(i, 120); P.push({ x: p[0] * .42, y: p[1] * .42, z: p[2] * .42, g: 0, core: 1 }); }
      const rings = [[1, .3, .2, 1], [1.38, -.5, .9, -.7], [1.76, .9, -.4, .5]];
      rings.forEach(([r, ax, az, sp], k) => {
        const n = 90 + k * 26, start = P.length;
        for (let i = 0; i < n; i++) P.push({ a: i / n * TAU, r, ax, az, sp, g: 1 + k, ring: k });
        for (let i = 0; i < n; i++) L.push([start + i, start + (i + 1) % n]);
        for (let s = 0; s < 5; s++) { const j = start + (rnd() * n | 0); L.push([j, rnd() * 120 | 0]); }   // a few threads back to the voice
      });
      return { P, L: L.concat(knn(P.slice(0, 120), 3, .5)), size: .19, spin: .35, sway: 1, tilt: .35,
        move(p, t, e) {
          if (p.core) { const w = 1 + .1 * Math.sin(p.x * 9 + t * 3) * Math.sin(p.y * 8 - t * 2.4) + e * .12; p.dx = p.x * (w - 1); p.dy = p.y * (w - 1); p.dz = p.z * (w - 1); p.glow = .3 + e; return; }
          const a = p.a + t * .22 * p.sp, x = Math.cos(a) * p.r, z = Math.sin(a) * p.r;
          const y1 = -z * Math.sin(p.ax), z1 = z * Math.cos(p.ax), x2 = x * Math.cos(p.az) - y1 * Math.sin(p.az), y2 = x * Math.sin(p.az) + y1 * Math.cos(p.az);
          p.x = x2; p.y = y2; p.z = z1; p.dx = p.dy = p.dz = 0;
          const run = ((p.a - t * (1.1 + p.ring * .25)) % TAU + TAU) % TAU; p.glow = run < .35 ? 1 - run / .35 : 0; p.hot = p.glow > .2 ? 1 : 0;
        } };
    },
    // weeks of sales as a glowing landscape; the forecast weeks ahead are lit, with the busy peak brightest
    terrain() {
      const P = [], L = [], C = 34, R = 13;
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const x = (c / (C - 1) - .5) * 3.6, z = (r / (R - 1) - .5) * 1.5;
        P.push({ bx: x, bz: z, c, r, g: 0, fut: c >= C * .62 });
        const i = r * C + c; if (c < C - 1) L.push([i, i + 1]); if (r < R - 1) L.push([i, i + C]);
      }
      return { P, L, size: .235, spin: 0, sway: .3, tilt: .62,
        move(p, t, e) {
          const x = p.bx, z = p.bz;
          let h = .16 * Math.sin(x * 4.4 + z * 1.1 - t * .9) + .09 * Math.sin(x * 9.5 + z * 3 + t * .6) + .1 * Math.cos(z * 3.2 + t * .4);
          h += .62 * Math.exp(-((x - 1.15) ** 2) / .045 - (z * z) / .5) * (1 + .08 * Math.sin(t * 1.6));      // the busy week
          h += .2 * Math.exp(-((x + .9) ** 2) / .03 - (z * z) / .6);                                       // last year's
          p.x = x; p.z = z; p.y = .35 - h * (1 + e * .25); p.dx = p.dy = p.dz = 0;
          p.hot = p.fut ? 1 : 0; p.glow = p.fut ? Math.min(1, h * 1.3) : 0;
        } };
    }
  };

  function mount(cv) {
    const kind = cv.dataset.glow, make = SCENES[kind]; if (!make) return;
    const sc = make(rng(7)), P = sc.P, N = P.length, ctx = cv.getContext('2d'), host = cv.parentElement;
    P.forEach((p, i) => { p.ph = (i * 2.399) % TAU; p.sp = .6 + ((i * .618) % 1) * .9; p.big = (i * 7919) % 23 === 0; p.dx = p.dy = p.dz = 0; p.glow = p.glow || 0; });
    let W = 0, H = 0, seen = false, ot = 0, px = 0, py = 0, tpx = 0, tpy = 0, e = 0, rot = 0;
    const S = new Float32Array(N * 3);
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; if (cv.width === Math.round(W * d) && cv.height === Math.round(H * d)) return; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    host.addEventListener('pointermove', ev => { const b = cv.getBoundingClientRect(); tpx = Math.max(-1, Math.min(1, (ev.clientX - b.left) / b.width * 2 - 1)); tpy = Math.max(-1, Math.min(1, (ev.clientY - b.top) / b.height * 2 - 1)); }, { passive: true });
    host.addEventListener('pointerleave', () => { tpx = tpy = 0; });
    host.addEventListener('pointerdown', ev => { if (!ev.target.closest('a,button,input')) e = 1; });

    let raf = 0;
    const go = () => { if (!raf && seen && !still && !calm()) { raf = requestAnimationFrame(draw); } };
    function draw(now) {
      raf = 0;
      const dt = Math.min(50, now - (ot || now)); ot = now;
      const t = still ? 2.4 : now * .001;
      px += (tpx - px) * .06; py += (tpy - py) * .06; e *= .965;
      rot += dt * .001 * sc.spin * (.25 + e);
      const ry = rot + Math.sin(t * .21) * sc.sway * .35 + px * .55, rx = sc.tilt + Math.sin(t * .17) * .06 + py * .3;
      const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
      const R = Math.min(W, H * 1.25) * sc.size * (1 + e * .05), ox = W / 2, oy = H * (.5 - (sc.lift || 0));
      for (let i = 0; i < N; i++) {
        const p = P[i]; sc.move && sc.move(p, t, e);
        const x = p.x + p.dx, y = p.y + p.dy, z = p.z + p.dz;
        const x1 = x * cy - z * sy, z1 = x * sy + z * cy, y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx, pr = 3.2 / (3.2 + z2);
        S[i * 3] = ox + x1 * R * pr; S[i * 3 + 1] = oy + y2 * R * pr; S[i * 3 + 2] = z2;
      }
      ctx.clearRect(0, 0, W, H);
      const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, Math.max(W, H) * .55);
      g.addColorStop(0, `rgba(232,101,31,${.2 + e * .3})`); g.addColorStop(.5, `rgba(232,101,31,${.06 + e * .08})`); g.addColorStop(1, 'rgba(232,101,31,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const bright = .7 + e * .6;
      for (const [a, b] of sc.L) {
        const A = a * 3, B = b * 3, depth = Math.max(0, Math.min(1, (2.4 - S[A + 2] - S[B + 2]) / 4.8)), hot = (P[a].hot || P[b].hot), gl = Math.max(P[a].glow, P[b].glow);
        ctx.lineWidth = .6 + depth * .7 + gl * .8;
        ctx.strokeStyle = hot ? `rgba(255,${110 + depth * 60 | 0},${40 + depth * 30 | 0},${(.12 + depth * .5 + gl * .4) * bright})` : `rgba(255,${200 + depth * 30 | 0},${170 + depth * 40 | 0},${(.05 + depth * .28) * bright})`;
        ctx.beginPath(); ctx.moveTo(S[A], S[A + 1]); ctx.lineTo(S[B], S[B + 1]); ctx.stroke();
      }
      for (let i = 0; i < N; i++) {
        const p = P[i], depth = Math.max(0, Math.min(1, (1.2 - S[i * 3 + 2]) / 2.4)), tw = .6 + .4 * Math.sin(t * 3 * p.sp + p.ph);
        const a = Math.min(1, (.15 + depth * .7) * tw * bright + p.glow * .6), r = (p.big ? 1.6 : .95) * (.6 + depth * .8) * (1 + p.glow * .9);
        ctx.fillStyle = p.hot ? `rgba(255,${150 + depth * 70 | 0},${80 + depth * 60 | 0},${a})` : `rgba(255,${225 + depth * 25 | 0},${205 + depth * 40 | 0},${a * .85})`;
        ctx.beginPath(); ctx.arc(S[i * 3], S[i * 3 + 1], r, 0, TAU); ctx.fill();
        if ((p.big || p.glow > .5) && depth > .4) { ctx.fillStyle = `rgba(255,130,50,${.09 * bright + p.glow * .12})`; ctx.beginPath(); ctx.arc(S[i * 3], S[i * 3 + 1], r * 3.4, 0, TAU); ctx.fill(); }
      }
      ctx.globalCompositeOperation = 'source-over';
      go();
    }
    size(); addEventListener('resize', () => { size(); if (still || (calm() && seen)) requestAnimationFrame(draw); });
    new IntersectionObserver(([en]) => { const was = seen; seen = en.isIntersecting; if (seen && !was) { ot = 0; go(); } }).observe(cv);
    document.addEventListener('ps:calm', () => { ot = 0; go(); });
    if (still) requestAnimationFrame(draw);
  }
  const run = () => document.querySelectorAll('canvas[data-glow]').forEach(mount);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', run) : run();
})();
