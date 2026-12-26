/* The artist's canvas on the homepage: an eye, a canvas and a tiled floor in space.
   A shorter version of the figure in chapter 11 of Geometry for future teachers.
   Space: X ahead of the eye E, Y to the right, Z down. The canvas is the plane X = 1, the floor is Z = 1.
   The floor point (x, y, 1) is seen at (1, y/x, 1/x) on the canvas. */
{
  const svg = document.getElementById('canvas3d'), controls = document.getElementById('canvas-controls');
  const slide = document.getElementById('canvas-slide'), view = document.getElementById('canvas-view');
  const SCALE = 90, ROWS = 5, TOP = -.45, WIDE = 2.2, SEL = [2, 2];   // SEL is the orange tile
  const EYE = {az: 180, el: 0, d: 1, x: 1, y: 0, z: 0, k: 1.3, ox: 0, oy: .35};
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The axes of a camera C: towards the viewer, right, and up; and where the viewer is.
  const axes = C => {
    const a = C.az * Math.PI / 180, e = C.el * Math.PI / 180;
    const n = [Math.cos(e)*Math.cos(a), -Math.cos(e)*Math.sin(a), -Math.sin(e)];
    return {n, r: [-Math.sin(a), -Math.cos(a), 0], u: [-Math.sin(e)*Math.cos(a), Math.sin(e)*Math.sin(a), -Math.cos(e)], at: [C.x + C.d*n[0], C.y + C.d*n[1], C.z + C.d*n[2]]};
  };
  const dot = (p, q) => p[0]*q[0] + p[1]*q[1] + p[2]*q[2];
  // Seen from outside: centre the whole scene and make it as large as the picture allows.
  const outside = (az, el) => {
    const C = {az, el, d: 7.4, x: 2.9, y: 0, z: .4}, {n, r, u, at} = axes(C), X = [], Y = [];
    for (const p of [[1, -WIDE, TOP], [1, WIDE, TOP], [1, WIDE, 1], [1, -WIDE, 1], [1+ROWS, -2, 1], [1+ROWS, 2, 1], [0, 0, 0], [0, 0, 1]]) {
      const q = p.map((c, i) => c - at[i]), z = -dot(q, n); X.push(dot(q, r) / z); Y.push(dot(q, u) / z);
    }
    const [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)], k = Math.min(6.3 / (x1 - x0), 5 / (y1 - y0), 10);
    return {...C, k, ox: -k * (x0 + x1) / 2, oy: -k * (y0 + y1) / 2};
  };
  const SIDE = outside(225, 26);
  let C = {...SIDE}, t = +slide.value, painter = false, run = 0;

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, s) => a + (b - a) * s;
  const add = (tag, attrs, text) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text) e.textContent = text;
    svg.append(e);
  };

  function draw() {
    svg.replaceChildren();
    const {n, r, u, at} = axes(C);
    const rel = p => p.map((c, i) => c - at[i]), depth = p => -dot(rel(p), n);
    const pt = p => { const q = rel(p), z = -dot(q, n); return [SCALE*(C.ox + C.k*dot(q, r)/z), -SCALE*(C.oy + C.k*dot(q, u)/z)]; };
    // Cut away whatever is behind the viewer.
    const clip = (P, closed) => {
      const out = [];
      P.forEach((p, i) => {
        const a = depth(p) - .08; if (a >= 0) out.push(p);
        if (!closed && i === P.length - 1) return;
        const q = P[(i + 1) % P.length], b = depth(q) - .08;
        if (a * b < 0) out.push(p.map((c, k) => mix(c, q[k], a / (a - b))));
      });
      return out.map(p => pt(p).map(c => c.toFixed(1)).join()).join(' ');
    };
    const poly = (P, attrs) => add('polygon', {points: clip(P, true), 'stroke-linejoin': 'round', ...attrs});
    const line = (P, stroke, width, more) => add('polyline', {points: clip(P, false), fill: 'none', stroke, 'stroke-width': width, 'stroke-linecap': 'round', ...more});
    const text = (p, s, dx, dy, fill) => { if (depth(p) > .1) { const [x, y] = pt(p); add('text', {x: x + dx, y: y + dy, fill}, s); } };

    const inEye = Math.hypot(...at) < .3;
    // s = 0 puts the tiles on the floor, s = 1 on the canvas; in between they slide along the lines of sight.
    const tiles = (s, opacity) => {
      for (let i = ROWS - 1; i >= 0; i--) for (let j = 0; j < 4; j++) {
        const x = 1 + i, y = j - 2, on = i === SEL[0] && j === SEL[1];
        poly([[x, y], [x, y+1], [x+1, y+1], [x+1, y]].map(([p, q]) => { const m = mix(1, 1/p, s); return [m*p, m*q, m]; }),
          {fill: on ? '#ff8a5c' : (i + j) % 2 ? '#58C4DD' : '#24505f', 'fill-opacity': on ? 1 : opacity, stroke: '#14161c', 'stroke-width': 1});
      }
    };
    const corners = [[0, 0], [0, 1], [1, 1], [1, 0]].map(([p, q]) => [1 + SEL[0] + p, SEL[1] - 2 + q]);
    const sheet = [[1, -WIDE, TOP], [1, WIDE, TOP], [1, WIDE, 1], [1, -WIDE, 1]];
    const floor = () => tiles(0, .5);
    const beyond = () => { if (t > 0 && t < 1) tiles(t, .85); if (!inEye) corners.forEach(([x, y]) => line([[1, y/x, 1/x], [x, y, 1]], '#ff8a5c', 2)); };
    const canvas = () => {
      poly(sheet, {fill: '#fff', 'fill-opacity': .1, stroke: '#fff', 'stroke-width': 3});
      if (t === 1) tiles(1, .95);
      line([[1, -WIDE, 0], [1, WIDE, 0]], '#C792EA', 3.5);
    };
    const near = () => {
      if (inEye) return;
      corners.forEach(([x, y]) => line([[0, 0, 0], [1, y/x, 1/x]], '#ff8a5c', 2));
      line([[0, 0, 0], [0, 0, 1]], '#8a8f98', 2, {'stroke-dasharray': '3 8'});
      if (depth([0, 0, 0]) > .1) { const [x, y] = pt([0, 0, 0]); add('circle', {cx: x, cy: y, r: 9, fill: '#FFD166'}); }
    };
    for (const f of at[0] < 1 ? [floor, beyond, canvas, near] : [near, canvas, floor, beyond]) f();
    if (!inEye) text([0, 0, 0], 'E', -24, 10, '#FFD166');
  }

  function press() { view.textContent = painter ? 'Side view' : 'View from E'; }
  function go(to) {
    cancelAnimationFrame(run);
    const from = {...C, k: C.k / C.d}, end = {...to, az: to.az + 360 * Math.round((from.az - to.az) / 360), k: to.k / to.d}, t0 = performance.now();
    const step = now => {
      const q = calm ? 1 : clamp((now - t0) / 1300, 0, 1), s = q*q*(3 - 2*q);
      for (const k in end) C[k] = mix(from[k], end[k], s);
      C.k *= C.d; draw();
      if (q < 1) run = requestAnimationFrame(step);
    };
    step(t0);
  }
  view.addEventListener('click', () => { painter = !painter; press(); go(painter ? EYE : SIDE); });
  slide.addEventListener('input', () => { t = +slide.value; draw(); });

  const turn = (x, y) => {
    if (painter) { painter = false; press(); go(SIDE); return; }
    cancelAnimationFrame(run); C = outside(C.az - x, clamp(C.el + y, 4, 80)); draw();
  };
  let last = null;
  svg.addEventListener('pointerdown', e => { if (e.button) return; last = [e.clientX, e.clientY]; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => {
    if (!last) return;
    const x = e.clientX - last[0], y = e.clientY - last[1];
    if (painter) { if (Math.hypot(x, y) > 5) { last = null; turn(0, 0); } return; }
    last = [e.clientX, e.clientY]; turn(x * .4, y * .4);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(type, () => last = null);
  svg.addEventListener('keydown', e => {
    const m = {ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5]}[e.key];
    if (m) { e.preventDefault(); turn(...m); }
  });

  svg.tabIndex = 0; controls.hidden = false;
  press(); draw();
}
