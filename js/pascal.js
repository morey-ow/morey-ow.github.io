/* Pascal's theorem on the homepage: drag the points A to F around the ellipse.
   The page already contains a still drawing; this script replaces it with one that moves. */
{
  const svg = document.getElementById('pascal'), hint = document.getElementById('pascal-hint');
  const note = document.getElementById('pascal-note'), reset = document.getElementById('pascal-reset');
  const RX = 270, RY = 205;          // the ellipse
  const W = 325, H = 255;            // half the width and height of the picture
  const GAP = 5;                     // points stay at least this many degrees apart
  const NAMES = [...'ABCDEF'], MEET = [...'LMN'];
  const SIDES = [                    // each pair of opposite sides, and its colour
    ['A', 'B', 'D', 'E', '#58C4DD'],
    ['B', 'C', 'E', 'F', '#C792EA'],
    ['C', 'D', 'F', 'A', '#83C167']
  ];
  const start = svg.dataset.angles.split(' ').map(Number);
  let angles = [...start];

  const make = (tag, attrs, parent = svg) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    set(e, attrs); parent.append(e); return e;
  };
  const set = (e, attrs) => { for (const k in attrs) e.setAttribute(k, attrs[k]); };
  const ends = (p, q) => ({x1: p[0], y1: p[1], x2: q[0], y2: q[1]});
  const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
  const unit = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
  const wrap = a => ((a % 360) + 540) % 360 - 180;       // an angle between -180 and 180
  const at = a => [RX * Math.cos(a * Math.PI / 180), -RY * Math.sin(a * Math.PI / 180)];
  const inside = (p, m = 0) => Math.abs(p[0]) < W - m && Math.abs(p[1]) < H - m;

  // Build the drawing once; draw() only moves its parts.
  svg.replaceChildren();
  svg.setAttribute('role', 'group');
  make('ellipse', {rx: RX, ry: RY, fill: 'none', stroke: '#8a8f98', 'stroke-width': 3});
  const extra = SIDES.map(s => [0, 1].map(() => make('line', {stroke: s[4], 'stroke-width': 2.5, 'stroke-dasharray': '3 9', 'stroke-linecap': 'round'})));
  const sides = SIDES.map(s => [0, 1].map(() => make('line', {stroke: s[4], 'stroke-width': 4, 'stroke-linecap': 'round'})));
  const line = make('line', {stroke: '#FFD166', 'stroke-width': 6, 'stroke-linecap': 'round'});
  const meets = MEET.map(n => {
    const g = make('g', {fill: '#FFD166'});
    const t = make('text', {}, g); t.textContent = n;
    return {g, dot: make('circle', {r: 9.5}, g), t, dir: 0};
  });
  const points = NAMES.map((n, i) => {
    const g = make('g', {class: 'point', tabindex: 0, role: 'slider', 'aria-label': `Point ${n}`, 'aria-valuemin': 0, 'aria-valuemax': 359});
    make('circle', {r: 38, fill: 'transparent'}, g);
    make('circle', {r: 15, class: 'ring'}, g);
    make('circle', {r: 8, fill: '#fff'}, g);
    const t = make('text', {fill: '#fff'}, g); t.textContent = n;
    g.addEventListener('keydown', e => {
      const step = {ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1}[e.key];
      if (step) { e.preventDefault(); move(i, angles[i] + step * (e.shiftKey ? 10 : 2), step); }
    });
    return {g, t};
  });

  function draw() {
    const P = {}; NAMES.forEach((n, i) => P[n] = at(angles[i]));
    NAMES.forEach((n, i) => {
      const [x, y] = P[n], nx = x / RX**2, ny = y / RY**2, h = Math.hypot(nx, ny);
      set(points[i].g, {transform: `translate(${x} ${y})`, 'aria-valuenow': Math.round((angles[i] + 360) % 360) % 360, 'aria-valuetext': `${Math.round((angles[i] + 360) % 360) % 360} degrees`});
      set(points[i].t, {x: 27 * nx / h, y: 27 * ny / h + 10});
    });

    // Homogeneous coordinates (scaled to the picture), so parallel sides need no special case.
    const hom = n => [P[n][0] / W, P[n][1] / W, 1], through = (a, b) => unit(cross(hom(a), hom(b)));
    const X = SIDES.map(([a, b, c, d]) => unit(cross(through(a, b), through(c, d))));
    const flat = X.map(v => Math.abs(v[2]) < 1e-4 ? null : [W * v[0] / v[2], W * v[1] / v[2]]);

    const drawn = [];
    SIDES.forEach((s, i) => [[s[0], s[1]], [s[2], s[3]]].forEach(([a, b], j) => {
      const p = P[a], q = P[b], x = flat[i]; set(sides[i][j], ends(p, q)); drawn.push([p, q]);
      // When the sides meet outside themselves, dots continue them to the meeting point.
      const t = x && ((x[0]-p[0])*(q[0]-p[0]) + (x[1]-p[1])*(q[1]-p[1])) / ((q[0]-p[0])**2 + (q[1]-p[1])**2);
      const out = x && (t < 0 || t > 1); set(extra[i][j], {visibility: out ? 'visible' : 'hidden'});
      if (out) {
        const from = t < 0 ? p : q, d = Math.hypot(x[0]-from[0], x[1]-from[1]) || 1, k = Math.min(1, 1500 / d);
        const to = [from[0] + k*(x[0]-from[0]), from[1] + k*(x[1]-from[1])];
        set(extra[i][j], ends(from, to)); drawn.push([from, to]);
      }
    }));

    // Pascal's line, through the two meeting points that fix it best.
    const l = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => cross(X[i], X[j])).sort((a, b) => Math.hypot(...b) - Math.hypot(...a))[0];
    const n = Math.hypot(l[0], l[1]), far = n < 1e-3 * Math.hypot(...l) || Math.abs(l[2]) / n > 40;
    line.setAttribute('visibility', far ? 'hidden' : 'visible');
    if (!far) {
      const foot = [-W * l[0] * l[2] / n**2, -W * l[1] * l[2] / n**2], u = [-l[1] / n, l[0] / n];
      const on = MEET.map((_, i) => flat[i]).filter(p => p && inside(p)).map(p => (p[0]-foot[0])*u[0] + (p[1]-foot[1])*u[1]);
      // Run a little past the ellipse and past every meeting point.
      const A = (u[0]/RX)**2 + (u[1]/RY)**2, B = foot[0]*u[0]/RX**2 + foot[1]*u[1]/RY**2, C = (foot[0]/RX)**2 + (foot[1]/RY)**2 - 1.28, D = B*B - A*C;
      const cut = D > 0 ? [(-B - Math.sqrt(D)) / A, (-B + Math.sqrt(D)) / A] : [];
      const hidden = flat.some(p => !p || !inside(p)), all = [...cut, ...on.map(t => t - 40), ...on.map(t => t + 40)];
      const lo = hidden || !all.length ? -900 : Math.min(...all), hi = hidden || !all.length ? 900 : Math.max(...all);
      const e = [[foot[0] + lo*u[0], foot[1] + lo*u[1]], [foot[0] + hi*u[0], foot[1] + hi*u[1]]];
      set(line, ends(...e)); drawn.push(e);
    }

    const off = [];
    meets.forEach((m, i) => {
      const p = flat[i], show = p && inside(p, 4);
      m.g.setAttribute('visibility', show ? 'visible' : 'hidden');
      if (!show) return off.push(MEET[i]);
      set(m.dot, {cx: p[0], cy: p[1]});
      // Put the letter in the clearest direction, but don't jump about for a small gain.
      const spot = k => [p[0] + 38 * Math.cos(k * Math.PI / 8), p[1] + 38 * Math.sin(k * Math.PI / 8)];
      const room = k => { const s = spot(k); return inside(s, 16) ? Math.min(40, ...drawn.map(d => away(s, d)), ...NAMES.map(n => Math.hypot(s[0]-P[n][0], s[1]-P[n][1]) - 14)) : -1; };
      const best = [...Array(16).keys()].reduce((a, k) => room(k) > room(a) ? k : a, 0);
      if (room(best) > room(m.dir) + 5) m.dir = best;
      const s = spot(m.dir); set(m.t, {x: s[0], y: s[1] + 10});
    });
    const list = off.length > 1 ? `${off.slice(0, -1).join(', ')} and ${off.at(-1)} are` : `${off[0]} is`;
    const text = far ? 'Opposite sides are parallel, or nearly: the line is at infinity, or nearly.' : off.length ? `${list} outside the picture, but still on ${off.length > 2 ? 'one' : 'the'} line.` : '';
    if (note.textContent !== text) note.textContent = text;
  }

  function away(p, [a, b]) {
    const dx = b[0]-a[0], dy = b[1]-a[1], t = Math.max(0, Math.min(1, ((p[0]-a[0])*dx + (p[1]-a[1])*dy) / (dx*dx + dy*dy || 1)));
    return Math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy);
  }

  // Two points may pass each other but never sit in the same place.
  function move(i, to, way = 0) {
    for (let tries = 0; tries < 12; tries++) {
      const j = angles.findIndex((a, k) => k !== i && Math.abs(wrap(to - a)) < GAP - 1e-6);
      if (j < 0) { angles[i] = wrap(to); draw(); return; }
      way ||= Math.sign(wrap(to - angles[j])) || 1;
      to = angles[j] + way * GAP;
    }
  }

  let held = -1;
  const place = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
  svg.addEventListener('pointerdown', e => {
    if (e.button || held >= 0 || !e.target.closest('.point')) return;
    const p = place(e), far = angles.map(a => { const q = at(a); return Math.hypot(p[0]-q[0], p[1]-q[1]); });
    held = far.indexOf(Math.min(...far)); e.preventDefault();
    svg.setPointerCapture(e.pointerId); points[held].g.focus({preventScroll: true}); svg.classList.add('held');
  });
  svg.addEventListener('pointermove', e => {
    if (held < 0) return; const [x, y] = place(e);
    if (Math.hypot(x / RX, y / RY) > .05) move(held, Math.atan2(-y / RY, x / RX) * 180 / Math.PI);
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(t, () => { held = -1; svg.classList.remove('held'); });
  reset.addEventListener('click', () => { angles = [...start]; draw(); });

  hint.hidden = reset.hidden = false;
  draw();
}
