/* PocketStaffs 3D background: one field of dots that holds a shape for each section and flows into the
   next as you scroll. Scroll position drives the morph and the camera, so the field moves with the page.
   Use: <canvas id="orbit" aria-hidden="true" data-plan='...'></canvas> and <script src="/js/orbit.js" defer></script>.
   Pure canvas 2D, no library. */
(() => {
  const cv = document.getElementById('orbit'); if (!cv || !cv.getContext) return;
  const cx = cv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2, D = 3;
  let W = 0, H = 0, dpr = 1, small = false, N = 0, R = null, visible = true;
  let ss = scrollY, mx = 0, tmx = 0, my = 0, tmy = 0;

  /* ---------- shapes: each writes point i into out (x, y, z, orange 0..1); y points down ---------- */
  const fib = (i, n) => { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  /* the question mark, drawn like a type glyph (y down, centred on 0): one stroke of cubic curves (a round bowl, a neck
     sweeping back in, a short stem) whose weight swells a little round the bowl and ends in soft round terminals,
     then a round dot a stroke's width below. QP holds QM samples spaced by ink area (so dots spread evenly
     however thick the stroke is): x, y, the unit normal, the half width and how far along the stroke (0..1) */
  const QM = 1024, QP = new Float32Array(QM * 6), QDY = 1.07, QDR = .162, QDP = 1.14;   // dot centre, radius, place on the sweep
  (() => {
    const off = .14, segs = [
      [[-.56, -.6], [-.56, -1.04], [-.3, -1.25], [0, -1.25]],
      [[0, -1.25], [.33, -1.25], [.58, -1.02], [.58, -.7]],
      [[.58, -.7], [.58, -.45], [.45, -.33], [.27, -.21]],
      [[.27, -.21], [.1, -.1], [0, -.02], [0, .19]],
      [[0, .19], [0, .28], [0, .38], [0, .47]]];
    const pts = [];
    segs.forEach((g, si) => { for (let k = si ? 1 : 0; k <= 200; k++) { const u = k / 200, v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
      pts.push([a * g[0][0] + b * g[1][0] + c * g[2][0] + d * g[3][0], a * g[0][1] + b * g[1][1] + c * g[2][1] + d * g[3][1] + off]); } });
    const L = [0]; for (let k = 1; k < pts.length; k++) L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const T = L[L.length - 1], KW = [[0, .11], [.28, .128], [.5, .158], [.76, .14], [1, .144]];
    const wid = d => { const p = d / T; let i = 1; while (i < KW.length - 1 && KW[i][0] < p) i++;
      const f = (p - KW[i - 1][0]) / (KW[i][0] - KW[i - 1][0]), e = (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, f)))) / 2, w = KW[i - 1][1] + (KW[i][1] - KW[i - 1][1]) * e;
      const end = Math.min(d, T - d); return end < w ? w * Math.sqrt(1 - (1 - end / w) ** 2) : w; };   // round caps at both ends
    const Ar = [0]; for (let k = 1; k < pts.length; k++) Ar.push(Ar[k - 1] + (wid(L[k]) + wid(L[k - 1])) * (L[k] - L[k - 1]));
    for (let q = 0, k = 1; q < QM; q++) {
      const A = (q + .5) / QM * Ar[Ar.length - 1]; while (k < pts.length - 1 && Ar[k] < A) k++;
      const a = pts[k - 1], b = pts[k], f = (A - Ar[k - 1]) / (Ar[k] - Ar[k - 1] || 1), dx = b[0] - a[0], dy = b[1] - a[1], h = Math.hypot(dx, dy) || 1, d = L[k - 1] + (L[k] - L[k - 1]) * f;
      QP.set([a[0] + dx * f, a[1] + dy * f, -dy / h, dx / h, wid(d), d / T], q * 6);
    }
  })();
  const SHAPES = {
    horizon: { cx: .5, cy: .62, s: 1, spin: 0, tilt: 0, f(i, t, o) {
      const nS = Math.floor(N * .15), nR = Math.floor(N * .03);
      const SZ = 9, SR = .85, GY = 1;                         // sun distance, sun radius, ground height
      if (i < nS) {                                           // the sun: a half disc on the horizon, like the mark
        const r = SR * Math.sqrt((i + .5) / nS), a = Math.PI * (.03 + .94 * ((i * .381966) % 1));   // a sunflower spiral, so the disc reads crisp
        o[0] = Math.cos(a) * r; o[1] = GY - Math.sin(a) * r; o[2] = SZ; o[3] = 1; return; }
      if (i < nS + nR) {                                      // five rays ending in nodes
        const j = i - nS, ray = j % 5, u = Math.floor(j / 5) / Math.floor(nR / 5), deg = [162, 126, 90, 54, 18][ray] * Math.PI / 180;
        const L = (ray % 2 ? 1.46 : 1.58), rr = u < .7 ? SR * (1.18 + (L - 1.18) * u / .7) : SR * (L + .16) + (R[i * 4] - .5) * .09;
        const pulse = 1 + .04 * Math.sin(t * 1.4);
        o[0] = Math.cos(deg) * rr * pulse; o[1] = GY - Math.sin(deg) * rr * pulse; o[2] = SZ; o[3] = 1; return; }
      const j = i - nS - nR, n = N - nS - nR, cols = small ? 44 : 64, rows = Math.ceil(n / cols);
      const c = j % cols, r = Math.floor(j / cols), span = 10.5;
      let z = (r / rows) * span - ((t * .35) % (span / rows)) ;  // rows roll toward you and wrap
      z = z - .6; const x = (c / (cols - 1) - .5) * (small ? 9 : 14);
      o[0] = x; o[2] = z;
      o[1] = GY + .16 * Math.sin(x * .55 + t * .5) * Math.cos(z * .38 - t * .35) * Math.min(1, (SZ - z) / 3);
      o[3] = R[i * 4 + 2] < .012 ? .6 + .4 * Math.sin(t * 2 + R[i * 4] * 20) : 0; } },
    wave: { cx: .5, cy: .6, s: .95, spin: .25, tilt: .5, f(i, t, o) {
      const cols = small ? 46 : 70, rows = Math.ceil(N / cols), c = i % cols, r = Math.floor(i / cols);
      const x = (c / (cols - 1) - .5) * 5.2, z = (r / (rows - 1) - .5) * 3;
      const y = .3 * Math.sin(1.3 * x + t * .8) * Math.cos(1.1 * z - t * .5) + .12 * Math.sin(2.1 * z + x + t * .6);
      o[0] = x; o[1] = y; o[2] = z; o[3] = y < -.27 ? 1 : 0; } },
    globe: { cx: .27, cy: .66, s: .55, spin: 1, tilt: .32, f(i, t, o) {
      const nR = Math.floor(N * .12);
      if (i < nR) { const a = i / nR * TAU + t * .25; o[0] = Math.cos(a) * 1.5; o[1] = Math.sin(a) * .22; o[2] = Math.sin(a) * 1.5; o[3] = 1; return; }
      const p = fib(i - nR, N - nR), b = 1 + .02 * Math.sin(t * 1.2 + p[1] * 4);
      o[0] = p[0] * b; o[1] = p[1] * b; o[2] = p[2] * b; o[3] = R[i * 4 + 2] < .04 ? 1 : 0; } },
    columns: { cx: .5, cy: .74, s: .46, spin: .35, tilt: .28, f(i, t, o) {
      const k = i % 3, j = Math.floor(i / 3), n = Math.ceil(N / 3), h = [1.1, 1.7, 2.4][k];
      const u = j / n, a = u * TAU * 31, y = .9 - u * h, rr = .34;
      const rise = .9 - Math.min(1, (t * .35 + k * .2) % 1.6) * h;   // a light climbs each column
      o[0] = (k - 1) * 1.45 + Math.cos(a) * rr; o[1] = y; o[2] = Math.sin(a) * rr;
      o[3] = u > .94 || Math.abs(y - rise) < .06 ? 1 : 0; } },
    helix: { cx: .27, cy: .7, s: .5, spin: 1, tilt: .18, f(i, t, o) {
      const nP = Math.floor(N * .2);
      if (i < nP) {                                         // four platforms, one per step
        const k = i % 4, u = Math.floor(i / 4) / (nP / 4), a = u * TAU, y = 1.25 - k * .83;
        o[0] = Math.cos(a) * 1.05; o[1] = y; o[2] = Math.sin(a) * 1.05; o[3] = 1; return; }
      const j = i - nP, n = N - nP, s = j % 2, u = Math.floor(j / 2) / (n / 2), a = u * TAU * 3.2 + s * Math.PI;
      const rr = .78 + (R[i * 4] - .5) * .08;
      o[0] = Math.cos(a) * rr; o[1] = 1.3 - u * 2.6; o[2] = Math.sin(a) * rr; o[3] = 0; } },
    ring: { cx: .5, cy: .6, s: .68, spin: .12, tilt: 1.32, f(i, t, o) {
      const u = R[i * 4], v = R[i * 4 + 1], a = u * TAU + t * .15, b = v * TAU, rr = .14 * (1 + .25 * Math.sin(a * 6 - t * 2));
      o[0] = (1.55 + rr * Math.cos(b)) * Math.cos(a); o[2] = (1.55 + rr * Math.cos(b)) * Math.sin(a); o[1] = rr * Math.sin(b);
      o[3] = Math.sin(a * 3 - t * 1.5) > .92 ? 1 : 0; } },
    lattice: { cx: .5, cy: .58, s: .52, spin: 1, tilt: .55, f(i, t, o) {
      const n = Math.max(2, Math.round(Math.cbrt(N))), x = i % n, y = Math.floor(i / n) % n, z = Math.floor(i / (n * n)) % n;
      const g = v => (v / (n - 1) - .5) * 2, w = .05 * Math.sin(t + x * .7 + y * .5);
      o[0] = g(x) + w; o[1] = g(y); o[2] = g(z) - w; o[3] = (x + y * 3 + z * 7) % 41 === 0 ? 1 : 0; } },
    // free assessment: three calm rings stacked like the three steps, a soft light rising through them
    steps: { cx: .27, cy: .64, s: .5, spin: .35, tilt: .42, f(i, t, o) {
      const nL = Math.floor(N * .045);
      if (i < nL) {                                         // the light: a soft cloud of particles gliding up and down through the rings
        const p = fib(i, nL), e = .5 - .5 * Math.cos(t * .55), y = .78 - e * 1.56, r = .05 + .07 * R[i * 4] * R[i * 4];
        o[0] = p[0] * r; o[1] = y + p[1] * r; o[2] = p[2] * r; o[3] = R[i * 4 + 1] < .6 ? 1 : 0; return; }
      // three rings of particles in a soft thin band, evenly spaced round each ring so there are no clumps or gaps,
      // each ring's particles slowly flowing round it, neighbours turning opposite ways
      const j = i - nL, k = j % 3, m = Math.floor(j / 3), per = Math.ceil((N - nL) / 3);
      const a = (m + R[i * 4]) / per * TAU + t * .06 * (k === 1 ? -1 : 1);       // evenly round the ring, each particle nudged a little
      const rr = [1, .82, .64][k] + (R[i * 4 + 1] + R[i * 4 + 2] - 1) * .045;      // a soft band, densest along its middle
      o[0] = Math.cos(a) * rr; o[2] = Math.sin(a) * rr; o[1] = .6 - k * .6 + (R[i * 4 + 3] + R[i * 4 + 1] - 1) * .035;
      o[3] = m % 61 === 0 ? 1 : 0; } },
    ribbons: { cx: .3, cy: .62, s: .78, spin: .18, tilt: .25, f(i, t, o) {   // ribbons of dots streaming past, like a message on its way
      const K = 5, k = i % K, u = (Math.floor(i / K) / Math.ceil(N / K) + t * .035 + k * .13) % 1, x = u * 4.4 - 2.2;
      const ph = k * .55 + t * .9;
      o[0] = x; o[1] = .32 * Math.sin(1.25 * x + ph) + (k - 2) * .15 + .05 * Math.sin(3 * x - t * 1.3);
      o[2] = .45 * Math.cos(.9 * x + ph * .6) + (R[i * 4] - .5) * .05;
      o[3] = (Math.floor(i / K) % 47 === 0) ? 1 : 0; } },
    qmark: { cx: .23, cy: .66, mcy: .66, s: .45, ms: .56, keep: 1.3, keepUp: 1.32, spin: 1, tilt: .9, f(i, t, o) {   // a question mark set like a glyph, with a light sweeping along it
      const nD = Math.floor(N * .13), lx = .5, ly = .8;     // dots in the dot; which way the shade falls (down and right)
      const back = R[i * 4 + 1] < .18;                      // most dots sit on the front of the stroke, a few behind give it body
      let x, y, z, p, k;
      if (i < nD) {                                          // the dot: a sunflower disc bulging toward you, denser on its shaded side
        const r = Math.min(1, Math.sqrt((i + .5 + (R[i * 4] - .5) * 1.2) / nD)), a = i * 2.39996 + (R[i * 4 + 3] - .5) * .25, b = QDR * (1 + .025 * Math.sin(t * 1.6));
        let ux = Math.cos(a) * r, uy = Math.sin(a) * r; const pull = .08 * (1 - r * r); ux += lx * pull; uy += ly * pull;
        x = ux * b; y = QDY + uy * b; z = (back ? 1 : -1) * Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy)) * b * .6; p = QDP;
      } else {                                               // the stroke: evenly spread by ink, across it a little denser on the shaded side
        const j = i - nD, n = N - nD, u = Math.min(QM - 1.001, Math.max(0, ((j + .5) / n + (R[i * 4] - .5) * .9 / n) * QM - .5)), q = u | 0, f = u - q;
        k = q * 6; const m = k + 6, Lp = (c) => QP[k + c] + (QP[m + c] - QP[k + c]) * f;
        const cx0 = Lp(0), cy0 = Lp(1), nx = Lp(2), ny = Lp(3), w = Lp(4); p = Lp(5);
        const sh = .5 * (nx * lx + ny * ly), U = (j * .618034 + R[i * 4 + 3] * .08) % 1;
        const sv = Math.abs(sh) < 1e-3 ? 2 * U - 1 : (-1 + Math.sqrt(Math.max(0, 1 - 2 * sh * (1 - sh / 2 - 2 * U)))) / sh;
        const se = sv * (1.12 - .12 * sv * sv);                // a touch more ink toward the edges, so they read crisp
        x = cx0 + nx * se * w; y = cy0 + ny * se * w; z = (back ? 1 : -1) * Math.sqrt(Math.max(0, 1 - sv * sv)) * w * .6;
      }
      // the light: a comet of orange that runs from the top terminal, round the bowl, down the stem and into the dot, then rests
      const c = (t * .19) % 2 - .3, d = p - c, g = d > 0 ? Math.exp(-((d / .045) ** 2)) : Math.exp(-((d / .16) ** 2));
      o[3] = !back && R[i * 4 + 2] < .92 * g ? 1 : 0;
      // the field turns with the scroll; undo that here (keeping a gentle sway) so the "?" always faces you
      const sw0 = .45 * Math.sin(t * .35 + ss * .0006), cw = Math.cos(sw0), sw = Math.sin(sw0);
      const X = x * cw - z * sw, Z = x * sw + z * cw;
      const ry = ss * .0012 + t * .07, ct = Math.cos(.9), st = Math.sin(.9), cr = Math.cos(ry), sr = Math.sin(ry);
      const Y1 = y * ct + Z * st, Z1 = -y * st + Z * ct;
      o[0] = X * cr + Z1 * sr; o[1] = Y1; o[2] = -X * sr + Z1 * cr; } },
    /* ---------- demo pages: their own shapes ---------- */
    // chat: a speech bubble with three typing dots
    bubble: { cx: .7, cy: .5, s: .5, spin: .45, tilt: .2, f(i, t, o) {
      const nT = Math.floor(N * .12), nL = Math.floor(N * .1);
      if (i < nT) { const k = i % 3, p = fib(Math.floor(i / 3), Math.ceil(nT / 3)), b = Math.max(0, Math.sin(t * 4 - k * .9)) * .14;
        o[0] = (k - 1) * .46 + p[0] * .12; o[1] = p[1] * .12 - b; o[2] = p[2] * .12; o[3] = 1; return; }
      if (i < nT + nL) { let a = R[i * 4], b = R[i * 4 + 1]; if (a + b > 1) { a = 1 - a; b = 1 - b; }   // the tail
        o[0] = -.75 + a * -.4 + b * .45; o[1] = .8 + a * .55; o[2] = (R[i * 4 + 2] - .5) * .3; o[3] = 0; return; }
      const th = R[i * 4] * TAU, c = Math.cos(th), s = Math.sin(th);
      o[0] = 1.45 * Math.sign(c) * Math.sqrt(Math.abs(c)); o[1] = .85 * Math.sign(s) * Math.sqrt(Math.abs(s)); o[2] = (R[i * 4 + 2] - .5) * .34; o[3] = 0; } },
    // chat: little bubbles drifting about
    chatter: { cx: .5, cy: .55, s: .62, spin: .3, tilt: .3, f(i, t, o) {
      const C = [[-1.5, .2, 0, .42], [-.6, -.45, .4, .3], [.25, .3, -.3, .5], [1.15, -.35, .2, .34], [1.75, .4, -.2, .22], [-.2, -.95, -.4, .18]];
      const k = i % C.length, c = C[k], p = fib(Math.floor(i / C.length), Math.ceil(N / C.length)), bob = .12 * Math.sin(t * .8 + k * 1.7);
      o[0] = c[0] + p[0] * c[3]; o[1] = c[1] + bob + p[1] * c[3]; o[2] = c[2] + p[2] * c[3]; o[3] = R[i * 4 + 2] < (k === 5 ? .3 : .025) ? 1 : 0; } },
    // chat: a thread of messages rolling upward, left and right
    thread: { cx: .5, cy: .55, s: .62, spin: .15, tilt: .15, f(i, t, o) {
      const K = 7, k = i % K, side = k % 2 ? 1 : -1, y = ((k * .5 - t * .18) % 3.5 + 3.5) % 3.5 - 1.75;
      const th = R[i * 4] * TAU, c = Math.cos(th), s = Math.sin(th), w = [1.1, .8, 1.3, .7, 1, .9, 1.2][k] * .6;
      o[0] = side * .45 + w * Math.sign(c) * Math.sqrt(Math.abs(c)); o[1] = y + .17 * Math.sign(s) * Math.sqrt(Math.abs(s)); o[2] = (R[i * 4 + 2] - .5) * .12; o[3] = side > 0 && R[i * 4 + 1] < .25 ? 1 : 0; } },
    // document search: a stack of pages, the front one with lines of text and a scanning beam sweeping down it.
    // Every few seconds a page slides out of the back of the stack and rises clear above it with its answer lit,
    // then settles back. The stack is solid: back pages show only the edges that peek out past the pages in front.
    // spin 0: it never turns with the scroll (only a gentle sway of its own), so it always reads as pages
    drift: { cx: .5, cy: .5, s: .9, spin: .06, tilt: .1, f(i, t, o) {   // loose particles floating in the air, no shape
      const u = R[i * 4], v = R[i * 4 + 1], w = R[i * 4 + 2], ph = R[i * 4 + 3] * TAU;
      o[0] = (u - .5) * 4.4 + Math.cos(t * .23 + ph) * .1;
      o[1] = (v - .5) * 2.6 + Math.sin(t * .31 + ph * 1.7) * .12;
      o[2] = (w - .5) * 3 + Math.sin(t * .19 + ph * 2.3) * .1;
      o[3] = R[i * 4 + 3] < .035 ? 1 : 0; } },
    docs: { cx: .76, cy: .74, s: .24, spin: 0, tilt: .22, f(i, t, o) {
      const P = 4, k = i % P, r0 = R[i * 4], r1 = R[i * 4 + 1], r2 = R[i * 4 + 2], r3 = R[i * 4 + 3];
      const hs = q => { const v = Math.sin(q * 12.9898 + 7.3) * 43758.5453; return v - Math.floor(v); };
      const hw = .6, hh = .78, DX = .2, DY = .17;              // page half size; how far each page sits up and right of the one in front
      const cyc = t / 5.5, who = 1 + Math.floor(cyc) % (P - 1), ph = cyc - Math.floor(cyc);   // a back page each cycle
      const L = k === who ? Math.sin(Math.PI * Math.min(1, Math.max(0, (ph - .06) / .8))) ** 2 : 0;   // rises, holds, settles
      const shows = k === 0 || L > .15;                        // which pages show their text
      let x, y, c = 0, line = -1;
      const edge = q => { let d = q * 2 * (2 * hw + 2 * hh), f = .16;
        if (d < 2 * hw) { x = -hw + d; y = -hh; } else if ((d -= 2 * hw) < 2 * hh) { x = hw; y = -hh + d; } else if ((d -= 2 * hh) < 2 * hw) { x = hw - d; y = hh; } else { d -= 2 * hw; x = -hw; y = hh - d; }
        if (x > hw - f && y < -hh + f) { const a = (x - (hw - f)) / f; x = hw - f + a * f; y = -hh + f * (1 - a); } };   // folded corner
      if (r0 < .38 || !shows) edge(r1);
      else {                                                  // lines of text: a heading, then lines of uneven length
        line = Math.floor(r1 * 8); const len = line === 0 ? .55 : .45 + .5 * hs(k * 31 + line), x0 = -hw + .14;
        x = x0 + r2 * (2 * hw - .28) * len; y = -hh + .22 + line * .16 + (line > 0 ? .07 : 0) + (r3 - .5) * (line === 0 ? .05 : .025);
      }
      // a back page's edge hidden behind a page in front moves to its exposed top or right edge
      if (k > 0 && L < .05) for (let m = 0; m < k; m++) {
        if (m === who && ph > .06 && ph < .86) continue;
        if (Math.abs(x + (k - m) * DX) < hw && Math.abs(y - (k - m) * DY) < hh) {
          if (r3 < .55) { x = -hw + r2 * (2 * hw - .16); y = -hh; } else { x = hw; y = -hh + .16 + r2 * (2 * hh - .16); }
          break;
        }
      }
      let X = x + k * DX, Y = y - k * DY, Z = k * .18;
      X += L * (-k * DX + .15); Y += L * (k * DY - 1.5); Z += L * (-k * .18 - .5);   // the lifted page rises above the stack, toward you
      const beam = ((t * .28) % 1) * 2.1 - 1.05;              // the scanning beam on the front page
      if (k === 0 && line >= 0 && Math.abs(y - beam) < .05) c = 1;
      if (line >= 2 && line <= 3 && L > .45) c = 1;           // the answer, lit while the page is up
      X -= .1; Y += .38;                                      // centre the whole thing
      const sw = .22 * Math.sin(t * .35), cs = Math.cos(sw), sn = Math.sin(sw);   // a gentle sway of its own
      o[0] = X * cs - Z * sn; o[1] = Y + .03 * Math.sin(t * .8); o[2] = X * sn + Z * cs; o[3] = c; } },
    // an AI chip on a circuit board, seen from above at an angle: the die with a grid of compute cells lighting up,
    // pins on all four sides, and traces running out across the board with orange pulses travelling along them
    chip: { cx: .73, cy: .62, s: .3, spin: .22, tilt: .95, f(i, t, o) {
      const u = i / N, r0 = R[i * 4], r1 = R[i * 4 + 1], r2 = R[i * 4 + 2];
      const hs = k => { const v = Math.sin(k * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
      let x = 0, y = 0, z = 0, c = 0;
      if (u < .13) {                                         // the die: a slab, top and bottom outline
        const e = r0 * 4, sd = Math.floor(e), p = (e - sd) * 1.1 - .55, top = r1 < .65;
        x = [p, .55, -p, -.55][sd]; z = [-.55, p, .55, -p][sd]; y = top ? -.14 : 0;
        if (r2 < .12) { x = (sd & 1 ? 1 : -1) * .55; z = (sd & 2 ? 1 : -1) * .55; y = -r1 * .14; }   // the corners' edges
      } else if (u < .36) {                                  // compute cells on the die, a few lit at a time
        const G = 8, cxl = Math.floor(r0 * G), czl = Math.floor(r1 * G), cell = cxl * G + czl;
        x = -.44 + (cxl + .5) * .11 + (r2 - .5) * .07; z = -.44 + (czl + .5) * .11 + (R[i * 4 + 3] - .5) * .07; y = -.15;
        c = hs(cell + Math.floor(t * 1.6) * 7) < .16 ? 1 : 0;
      } else if (u < .44) {                                  // pins: ten a side
        const sd = Math.floor(r0 * 4), j = Math.floor(r1 * 10), lat = (j - 4.5) * .1, dist = .58 + r2 * .14;
        const dx = [1, 0, -1, 0][sd], dz = [0, 1, 0, -1][sd];
        x = dx * dist - dz * lat; z = dz * dist + dx * lat; y = -.02;
      } else if (u < .9) {                                   // traces: out from each pin, one bend, a via at the end, a pulse running out
        const tr = Math.floor(r0 * 40), sd = tr % 4, j = Math.floor(tr / 4), lat0 = (j - 4.5) * .1;
        const dx = [1, 0, -1, 0][sd], dz = [0, 1, 0, -1][sd];
        const l1 = .82 + hs(tr) * .35, bend = (lat0 >= 0 ? 1 : -1) * (.1 + hs(tr + 50) * .35), l2 = 1.35 + hs(tr + 90) * .4;
        const a = l1 - .72, b = Math.abs(bend) * 1.41, cL = l2 - l1 - Math.abs(bend), tot = a + b + cL;
        let s = r1 * tot, dist, lat;
        if (s < a) { dist = .72 + s; lat = lat0; }
        else if (s < a + b) { const f = (s - a) / b; dist = l1 + f * Math.abs(bend); lat = lat0 + f * bend; }
        else { dist = l1 + Math.abs(bend) + (s - a - b); lat = lat0 + bend; }
        if (r2 < .1) { const an = r1 * TAU; dist = l2 + Math.cos(an) * .045; lat = lat0 + bend + Math.sin(an) * .045; s = tot; }   // the via
        x = dx * dist - dz * lat; z = dz * dist + dx * lat; y = 0;
        const ph = (t * .32 + hs(tr + 7)) % 1;
        c = Math.abs(s / tot - ph) < .055 ? 1 : 0;
      } else {                                               // the board, faint, so the chip sits on something
        x = (r0 - .5) * 3.6; z = (r1 - .5) * 3.6; y = .02;
        if (Math.abs(x) < .8 && Math.abs(z) < .8) { x *= 2.2; z *= 2.2; }
      }
      o[0] = x; o[1] = y + .02 * Math.sin(t * .8); o[2] = z; o[3] = c; } },
    // phone: rings rippling out from a call
    ripples: { cx: .72, cy: .55, s: .5, spin: .2, tilt: .55, f(i, t, o) {
      const K = 8, k = i % K, u = ((k + t * .45) % K) / K, r = .15 + u * 2.1, a = R[i * 4] * TAU;
      o[0] = Math.cos(a) * r; o[2] = Math.sin(a) * r; o[1] = -.1 * Math.sin(r * 5 - t * 3) + (R[i * 4 + 1] - .5) * .03; o[3] = u < .14 ? 1 : 0; } },
    // phone: a coiled phone cord swinging gently
    coil: { cx: .5, cy: .55, s: .6, spin: .25, tilt: .25, f(i, t, o) {
      const s = i / N, a = s * TAU * 26, x = s * 4 - 2, y = .35 * Math.sin(s * TAU * .9 + t * .6), r = .2 + (R[i * 4] - .5) * .02;
      o[0] = x; o[1] = y + Math.cos(a) * r; o[2] = Math.sin(a) * r; o[3] = Math.floor(i / 7) % 29 === 0 ? 1 : 0; } },
    // phone: a voice orb that ripples while it speaks
    orb: { cx: .5, cy: .55, s: .55, spin: .6, tilt: .3, f(i, t, o) {
      const p = fib(i, N), la = Math.asin(p[1]), lo = Math.atan2(p[2], p[0]), d = .13 * Math.sin(4 * la + t * 2.6) * Math.cos(3 * lo - t * 1.6), b = 1 + d;
      o[0] = p[0] * b; o[1] = p[1] * b; o[2] = p[2] * b; o[3] = d > .095 ? 1 : 0; } },
    // phone: a voice level, mirrored like a waveform
    voice: { cx: .5, cy: .7, s: .58, spin: .12, tilt: .2, f(i, t, o) {
      const B = 44, k = i % B, x = (k / (B - 1) - .5) * 4, h = .12 + .75 * Math.abs(Math.sin(x * 2.1 + t * 3) * Math.sin(x * .8 - t * 1.1)) * Math.exp(-x * x * .18);
      o[0] = x + (R[i * 4] - .5) * .03; o[1] = (R[i * 4 + 1] * 2 - 1) * h; o[2] = (R[i * 4 + 2] - .5) * .06; o[3] = Math.abs(x) < .3 ? 1 : 0; } },
    // forecast: a ridgeline, like weeks of sales stacked in depth
    ridge: { cx: .62, cy: .4, s: .62, spin: .2, tilt: .45, f(i, t, o) {
      const K = 9, k = i % K, x = R[i * 4] * 4.4 - 2.2, z = (k - 4) * .32;
      o[0] = x; o[2] = z; o[1] = -(.28 * Math.sin(x * 1.6 + k * .7 + t * .4) + .14 * Math.sin(x * 3.3 - k + t * .25) + x * .12) + .02 * (R[i * 4 + 1] - .5); o[3] = k === 8 && x > 1.1 ? 1 : 0; } },
    // forecast: 8 weeks x 7 days of bars, busiest days lit
    bars: { cx: .5, cy: .66, s: .5, spin: .35, tilt: .42, f(i, t, o) {
      const b = i % 56, w = b % 8, d = Math.floor(b / 8), day = [.55, .6, .65, .8, 1, .85, .5][d];
      const h = .25 + .9 * day * (1 + .18 * Math.sin(w * .9 + t * .5)), bx = (w - 3.5) * .4, bz = (d - 3) * .4, sz = .26, top = R[i * 4 + 2] < .4;
      if (top) { o[0] = bx + (R[i * 4] - .5) * sz; o[2] = bz + (R[i * 4 + 1] - .5) * sz; o[1] = .8 - h; }
      else { const c = Math.floor(R[i * 4] * 4); o[0] = bx + (c & 1 ? .5 : -.5) * sz; o[2] = bz + (c & 2 ? .5 : -.5) * sz; o[1] = .8 - h * R[i * 4 + 1]; }
      o[3] = d === 4 && top ? 1 : 0; } },
    // forecast: stacks of coins growing week by week
    coins: { cx: .5, cy: .7, s: .55, spin: .4, tilt: .35, f(i, t, o) {
      const S = [5, 8, 11, 15], k = i % 4, j = Math.floor(i / 4), c = j % S[k], a = R[i * 4] * TAU, lift = c === S[k] - 1 ? .06 * Math.sin(t * 2 + k) : 0;
      o[0] = (k - 1.5) * .85 + Math.cos(a) * .32; o[2] = Math.sin(a) * .32; o[1] = .95 - c * .11 + (R[i * 4 + 1] - .5) * .04 - lift; o[3] = k === 3 && c === S[k] - 1 ? 1 : 0; } },
    // forecast: a gauge with its needle settling on next week
    dial: { cx: .5, cy: .72, s: .55, spin: .1, tilt: .3, f(i, t, o) {
      const nN = Math.floor(N * .1), nK = Math.floor(N * .12);
      if (i < nN) { const u = R[i * 4], a = Math.PI * (1.15 + .55 + .12 * Math.sin(t * .7)); o[0] = Math.cos(a) * u * 1.15; o[1] = Math.sin(a) * u * 1.15; o[2] = (R[i * 4 + 1] - .5) * .05; o[3] = 1; return; }
      if (i < nN + nK) { const k = (i - nN) % 13, a = Math.PI * (1 + k / 12), r = 1.25 + R[i * 4] * .2; o[0] = Math.cos(a) * r; o[1] = Math.sin(a) * r; o[2] = 0; o[3] = 0; return; }
      const a = Math.PI * (1 + R[i * 4]), r = 1.5 + (R[i * 4 + 1] - .5) * .18; o[0] = Math.cos(a) * r; o[1] = Math.sin(a) * r; o[2] = (R[i * 4 + 2] - .5) * .2; o[3] = R[i * 4] > .8 ? 1 : 0; } }
  };

  /* ---------- which shape belongs to which part of the page ---------- */
  /* The page says which shape belongs to which section, on the canvas:
     data-plan='[["#sel","shape", settle, handoff, {"cx":.7,"cy":.5,"s":.6}], ...]'
     settle = how far up the screen the section is when the shape is whole (default .45),
     handoff = how quickly it flows into the next one (default 1), the object moves or resizes the shape. */
  let plan = [];
  try { plan = JSON.parse(cv.dataset.plan || '[]'); } catch (e) {}
  const PLAN = plan.map(([sel, k, off = .45, wf = 1, o = {}]) => ({ el: document.querySelector(sel), k, off, wf, sh: Object.assign({}, SHAPES[k], o) }))
    .filter(p => p.el && !p.el.hidden && SHAPES[p.k]);
  if (!PLAN.length) return;
  let anchors = [], ends = [], hdr = 0;
  const measure = () => { anchors = PLAN.map((p, i) => i ? p.el.getBoundingClientRect().top + scrollY - H * p.off : 0);
    ends = PLAN.map(p => p.el.getBoundingClientRect().bottom + scrollY);
    const hd = document.querySelector('.header'); hdr = hd ? hd.getBoundingClientRect().bottom : 0;
    for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
    fitAll(); };
  /* fit: ["text", "box"] places a shape in the open gap between where the text ends and where the box starts,
     sized so it never crosses either; too narrow a gap and the shape fades out instead (wide screens only) */
  const rng = document.createRange();
  const fitAll = () => PLAN.forEach(p => {
    const sh = p.sh; if (!sh.fit) return;
    if (sh.s0 === undefined) { sh.s0 = sh.s; sh.v0 = sh.vis ?? 1; }
    if (small) { sh.vis = sh.v0; return; }
    let right = 0; const box = document.querySelector(sh.fit[1]);
    document.querySelectorAll(sh.fit[0]).forEach(el => { const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
      while ((n = tw.nextNode())) { rng.selectNodeContents(n); for (const r of rng.getClientRects()) right = Math.max(right, r.right); } });
    if (!box || !right) return;
    const left = box.getBoundingClientRect().left, gap = left - right, unit = Math.min(W, H * 1.15) * .5;
    sh.cx = (right + left) / 2 / W;
    sh.s = Math.min(sh.s0, Math.max(0, gap - 44) / (sh.fitW || 1.75) / unit);
    sh.vis = gap < 150 ? 0 : sh.v0;
  });

  const size = () => {
    // the canvas is sized in CSS to the full screen (100lvh), so a phone's address bar sliding in and out
    // changes nothing here: only a real resize or rotation reallocates it
    const w = innerWidth, h = cv.clientHeight || innerHeight, d = Math.min(1.5, devicePixelRatio || 1);   // faint 1-3px dots look the same at 1.5x and cost far less to paint
    if (w === W && h === H && d === dpr) return;
    W = w; H = h; small = W < 900; dpr = d;
    cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = small ? 1900 : 3300;
    if (n !== N) { N = n; R = new Float32Array(N * 4); for (let i = 0; i < R.length; i++) R[i] = Math.random(); }
    measure();
  };

  const sm = v => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
  const A = new Float32Array(4), B = new Float32Array(4);
  const ink = [], org = [];                                    // projected points, drawn in two passes

  /* rich look (data-rich on the canvas): round dots that grow and darken toward you, warm tint by depth,
     and the orange points glowing and joined into a loose constellation */
  const rich = cv.dataset.rich !== undefined;
  function drawRich() {
    for (let j = 0; j < ink.length; j += 4) {
      const a = ink[j + 3], s = ink[j + 2] * 1.25, w = Math.min(1, a / .45);
      cx.globalAlpha = Math.min(.85, a * 1.35);
      cx.fillStyle = `rgb(${20 + (1 - w) * 120 | 0},${19 + (1 - w) * 70 | 0},${17 + (1 - w) * 40 | 0})`;
      cx.beginPath(); cx.arc(ink[j], ink[j + 1], s * .5, 0, 6.283); cx.fill();
    }
    cx.lineWidth = .8; cx.strokeStyle = '#e8651f';
    const n = org.length;
    for (let j = 0; j < n; j += 4) {                         // join each orange point to its nearest neighbours on screen
      let b1 = -1, d1 = 1e9, b2 = -1, d2 = 1e9;
      for (let k = j + 4; k < n; k += 4) { const d = (org[j] - org[k]) ** 2 + (org[j + 1] - org[k + 1]) ** 2; if (d < d1) { d2 = d1; b2 = b1; d1 = d; b1 = k; } else if (d < d2) { d2 = d; b2 = k; } }
      for (const [b, d] of [[b1, d1], [b2, d2]]) if (b >= 0 && d < 9000) { cx.globalAlpha = .28 * (1 - d / 9000) * Math.min(org[j + 3], org[b + 3]); cx.beginPath(); cx.moveTo(org[j], org[j + 1]); cx.lineTo(org[b], org[b + 1]); cx.stroke(); }
    }
    for (let j = 0; j < n; j += 4) {
      const s = org[j + 2] * 1.5, a = org[j + 3];
      cx.globalAlpha = a * .1; cx.fillStyle = '#ff8a3d'; cx.beginPath(); cx.arc(org[j], org[j + 1], s * 2.6, 0, 6.283); cx.fill();
      cx.globalAlpha = Math.min(1, a * 1.1); cx.fillStyle = '#e8651f'; cx.beginPath(); cx.arc(org[j], org[j + 1], s * .55, 0, 6.283); cx.fill();
    }
  }

  /* a page can ask every scene to hold still (the phone demo does during a voice call): it puts the class ps-calm
     on <html> and fires a ps:calm event on document. The last frame stays on screen; it carries on when the class goes. */
  const calm = () => document.documentElement.classList.contains('ps-calm');
  let raf = 0;
  const go = () => { if (!raf && !still && visible && !calm()) raf = requestAnimationFrame(frame); };

  let lastDraw = 0;
  // dots are grouped by opacity (steps of 1/48) and each group is filled in one go: thousands of separate
  // draw calls per frame were what kept the page busy
  const BINS = 48, bins = Array.from({ length: BINS + 1 }, () => []);
  const batch = (pts, colour, k) => {
    for (let j = 0; j < pts.length; j += 4) bins[Math.min(BINS, Math.round(pts[j + 3] * BINS))].push(j);
    cx.fillStyle = colour;
    for (let b = 1; b <= BINS; b++) {
      const list = bins[b]; if (!list.length) continue;
      cx.globalAlpha = b / BINS; cx.beginPath();
      for (const j of list) { const s = pts[j + 2] * k; cx.rect(pts[j] - s / 2, pts[j + 1] - s / 2, s, s); }
      cx.fill(); list.length = 0;
    }
    bins[0].length = 0;
  };
  const frame = now => {
    raf = 0;
    if (!still && now - lastDraw < 31 && Math.abs(scrollY - ss) < .3 && Math.abs(tmx - mx) < .002 && Math.abs(tmy - my) < .002) { go(); return; }
    lastDraw = now;
    const t = still ? 3 : now / 1000;
    ss += (scrollY - ss) * (still ? 1 : .2); if (Math.abs(scrollY - ss) < .3) ss = scrollY;
    mx += (tmx - mx) * .05; my += (tmy - my) * .05;

    // where are we: holding shape k, or flowing from k-1 into k
    let k = 0, m = 1;
    for (let i = 1; i < anchors.length; i++) { const w = Math.min(H * .85, (anchors[i] - anchors[i - 1]) * .8) * PLAN[i].wf; if (ss >= anchors[i] - w) { k = i; m = Math.min(1, (ss - (anchors[i] - w)) / w); } }
    const sa = PLAN[k].sh, sb = k ? PLAN[k - 1].sh : sa, g = sm(m);
    const L = (p, q) => q + (p - q) * g;                       // from previous (q) to current (p)
    const pcx = small ? .5 : L(sa.cx, sb.cx), pcy = small ? L(sa.mcy ?? sa.cy, sb.mcy ?? sb.cy) * .95 + .03 : L(sa.cy, sb.cy);   // mcy: where it sits on phones
    let S = Math.min(W, H * 1.15) * .5 * (small ? L(sa.ms ?? sa.s, sb.ms ?? sb.s) * 1.05 : L(sa.s, sb.s));   // ms: its size on phones
    const spin = L(sa.spin, sb.spin), tilt = L(sa.tilt, sb.tilt) + my * .12;
    const ry = (ss * .0012 + t * .07) * spin + mx * .35, cyR = Math.cos(ry), syR = Math.sin(ry), cxR = Math.cos(tilt), sxR = Math.sin(tilt);
    // keep: a shape that stays inside its section, between the fixed header and the section's bottom edge.
    // keep / keepUp: how far it reaches below / above its centre (shape units). Once the bottom edge comes up past
    // it, the shape rises half that much and shrinks to fit what's left, never under the header, lightening as it
    // packs tighter and fading out when there's no room left
    let OY = H * pcy, fade = (small ? .7 : 1) * L(sa.vis ?? 1, sb.vis ?? 1);   // vis: a shape drawn darker than the rest
    if (sa.keep) {
      const up = sa.keepUp * S, lo = sa.keep * S, over = Math.max(0, OY + lo - (ends[k] - ss - 24));
      const t1 = Math.max(hdr + 12, OY - up - over * .5), b1 = OY + lo - over, sc = Math.max(0, (b1 - t1) / (up + lo));
      OY += (t1 + up * sc - OY) * g; S *= 1 + (sc - 1) * g; fade *= 1 - (1 - sm(sc / .3) * (.45 + .55 * sc)) * g;   // lighter as it packs tighter
    }
    const OX = W * pcx;
    const blending = m < 1 && k > 0 && sa.f !== sb.f;           // the same shape moving or resizing glides as one piece, no scatter

    cx.clearRect(0, 0, W, H);

    // the sun's glow, only while the horizon is on screen
    const hz = PLAN[k].k === 'horizon' ? 1 : k === 1 ? 1 - g : 0;
    if (hz > .01) {
      const sy0 = OY + S * (1 * D / (D + 9)), rr = S * 1.7 * D / (D + 9);
      const gl = cx.createRadialGradient(OX, sy0, rr * .2, OX, sy0, rr * 3);
      gl.addColorStop(0, `rgba(255,170,110,${.22 * hz})`); gl.addColorStop(1, 'rgba(255,170,110,0)');
      cx.fillStyle = gl; cx.fillRect(0, 0, W, sy0);
      const hl = cx.createLinearGradient(0, 0, W, 0); hl.addColorStop(0, 'rgba(20,19,17,0)'); hl.addColorStop(.5, `rgba(20,19,17,${.28 * hz})`); hl.addColorStop(1, 'rgba(20,19,17,0)');
      cx.fillStyle = hl; cx.fillRect(0, sy0 - .5, W, 1.2);
    }

    ink.length = 0; org.length = 0;
    for (let i = 0; i < N; i++) {
      sa.f(i, t, A);
      let x = A[0], y = A[1], z = A[2], o = A[3], e = 1;
      if (blending) {
        sb.f(i, t, B);
        e = sm((m - R[i * 4 + 3] * .4) / .6);                    // each dot leaves at its own moment, so the field flows
        const sw = Math.sin(Math.PI * e) * .35;                  // and swirls a little on the way
        x = B[0] + (x - B[0]) * e + (R[i * 4] - .5) * sw; y = B[1] + (y - B[1]) * e + (R[i * 4 + 1] - .5) * sw; z = B[2] + (z - B[2]) * e + (R[i * 4 + 2] - .5) * sw;
        o = B[3] + (o - B[3]) * e;
      }
      // the horizon is laid out in camera space; other shapes turn with the scroll
      const hw = PLAN[k].k === 'horizon' ? 1 : k === 1 ? (1 - e) : 0;
      let X = x * cyR - z * syR, Z = x * syR + z * cyR, Y = y;
      const Y2 = Y * cxR - Z * sxR, Z2 = Y * sxR + Z * cxR;
      X = x + (X - x) * (1 - hw); Y = y + (Y2 - y) * (1 - hw); Z = z + (Z2 - z) * (1 - hw);
      const dz = D + Z; if (dz < .35) continue;
      const pr = D / dz, px = OX + X * S * pr, py = OY + Y * S * pr;
      if (px < -6 || px > W + 6 || py < -6 || py > H + 6) continue;
      const depth = Math.min(1, Math.max(0, (Z + 1.6) / 11));
      const fog = hw > .5 ? (o > .5 && Z > 8.5 ? 1 : (1 - .75 * Math.min(1, Math.max(0, (Z - 4) / 5.5))) * Math.min(1, Math.max(0, Z + .6))) : 1 - depth * .55;
      const a = fade * fog * (o > .5 ? .8 : (hw > .5 ? .42 : .3) + .12 * (1 - depth));
      if (a < .015) continue;
      const s = Math.max(1.1, Math.min(3, (hw > .5 ? 2.4 : 1.9) * pr));
      (o > .5 ? org : ink).push(px, py, s, a);
    }
    if (rich) drawRich(); else {
    batch(ink, '#141311', 1); batch(org, '#e8651f', 1.15);
    }
    cx.globalAlpha = 1;
    go();
  };

  size();
  addEventListener('resize', () => { size(); if (still) frame(0); else if (calm()) frame(performance.now()); });   // a resize clears the canvas: redraw it once even when holding still
  new ResizeObserver(() => { measure(); if (still) frame(0); }).observe(document.body);
  addEventListener('load', measure);
  addEventListener('scroll', () => { if (still) requestAnimationFrame(frame); }, { passive: true });
  addEventListener('pointermove', e => { tmx = e.clientX / innerWidth - .5; tmy = e.clientY / innerHeight - .5; }, { passive: true });
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; go(); });
  document.addEventListener('ps:calm', go);
  raf = requestAnimationFrame(tt => { cv.classList.add('ready'); frame(tt); });
})();
