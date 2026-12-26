/* The 27 lines on the homepage: a cubic surface that turns when dragged.
   The surface is the Clebsch cubic w(x^2 + y^2 + z^2) + 2xyz = 5w^3 with w = 1 - 0.17(x + y + z),
   a view in which all 27 lines are at finite distance. The part inside a ball of radius 5 is drawn.
   For each dot of the picture, the graphics card finds where the line of sight first meets the surface.
   Without WebGL the still picture stays. */
{
  // Each line: a point on it, then its direction. The first 15 are yellow, the other 12 white.
  const LINES = new Float32Array([
    -1.20482, -1.20482, 1.20482, 0.707107, -0.707107, 1.22191e-16,
    -1.20482, 1.20482, -1.20482, 0.707107, -2.23809e-16, -0.707107,
    1.20482, -1.20482, -1.20482, 2.67495e-16, -0.707107, 0.707107,
    -0.371101, -0.962542, 1.55398, 0.890926, 0.258902, 0.373123,
    -0.371101, 1.55398, -0.962542, 0.890926, 0.373123, 0.258902,
    0.662252, 0.662252, 0.662252, 1.47034e-16, -0.707107, 0.707107,
    -0.962542, -0.371101, 1.55398, 0.258902, 0.890926, 0.373123,
    1.55398, -0.371101, -0.962542, 0.373123, 0.890926, 0.258902,
    0.662252, 0.662252, 0.662252, -0.707107, 1.05344e-16, 0.707107,
    -0.962542, 1.55398, -0.371101, 0.258902, 0.373123, 0.890926,
    1.55398, -0.962542, -0.371101, 0.373123, 0.258902, 0.890926,
    0.662252, 0.662252, 0.662252, -0.707107, 0.707107, -1.20194e-16,
    0, 2.94118, 2.94118, 0, -0.707107, 0.707107,
    2.94118, -6.53072e-16, 2.94118, -0.707107, -3.92523e-17, 0.707107,
    2.94118, 2.94118, -9.79609e-16, -0.707107, 0.707107, -1.17757e-16,
    1.67723, 0.395939, -2.33597, 0.783185, 0.184885, 0.593665,
    1.55498, -0.0731605, 0.309913, -0.200619, -0.225082, 0.953462,
    1.67723, -2.33597, 0.395939, 0.783185, 0.593665, 0.184885,
    1.55498, 0.309913, -0.0731605, -0.200619, 0.953462, -0.225082,
    0.309913, -0.0731605, 1.55498, -0.953462, 0.225082, 0.200619,
    0.309913, 1.55498, -0.0731605, -0.953462, 0.200619, 0.225082,
    0.395939, 1.67723, -2.33597, 0.184885, 0.783185, 0.593665,
    -0.0731605, 1.55498, 0.309913, -0.225082, -0.200619, 0.953462,
    -2.33597, 1.67723, 0.395939, 0.593665, 0.783185, 0.184885,
    -0.0731605, 0.309913, 1.55498, 0.225082, -0.953462, 0.200619,
    0.395939, -2.33597, 1.67723, 0.184885, 0.593665, 0.783185,
    -2.33597, 0.395939, 1.67723, 0.593665, 0.184885, 0.783185
  ]);
  const img = document.getElementById('cubic'), controls = document.getElementById('cubic-controls'), reset = document.getElementById('cubic-reset');
  const canvas = document.createElement('canvas'), START = [200, 20];
  let [az, el] = START, last = null, waiting = false, gl, where = {};

  const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }';
  const FRAGMENT = `
    precision highp float;
    uniform vec2 size; uniform mat3 M; uniform vec3 L[54];
    const float K = .17, R = 5.;
    float at(vec4 c, float t) { return ((c.w*t + c.z)*t + c.y)*t + c.x; }

    // The first zero of the cubic c between a and b, where it only rises or only falls; 1e9 if there is none.
    float zero(vec4 c, float a, float b) {
      float fa = at(c, a), fb = at(c, b);
      if (b <= a || fa*fb > 0.) return 1e9;
      for (int i = 0; i < 22; i++) { float m = .5*(a + b), f = at(c, m); if (fa*f <= 0.) b = m; else { a = m; fa = f; } }
      return .5*(a + b);
    }

    vec4 look(vec2 s) {
      float h2 = R*R - dot(s, s); if (h2 <= 0.) return vec4(0.);
      float h = sqrt(h2); vec3 o = s.x*M[0] + s.y*M[1], d = M[2];
      // the equation along the line of sight o + t d, as a cubic in t
      float w0 = 1. - K*(o.x + o.y + o.z), w1 = -K*(d.x + d.y + d.z), q = dot(o, o);
      vec4 c = vec4(w0*q, w1*q, w0, w1) - 5.*vec4(w0*w0*w0, 3.*w0*w0*w1, 3.*w0*w1*w1, w1*w1*w1)
        + 2.*vec4(o.x*o.y*o.z, d.x*o.y*o.z + o.x*d.y*o.z + o.x*o.y*d.z, d.x*d.y*o.z + d.x*o.y*d.z + o.x*d.y*d.z, d.x*d.y*d.z);
      // its turning points cut [-h, h] into at most three pieces
      float A = 3.*c.w, B = c.z, D = B*B - A*c.y, u = h, v = h;
      if (D > 0.) {
        float g = -(B + (B < 0. ? -1. : 1.)*sqrt(D)), r1 = abs(A) > 1e-9 ? g/A : 1e9, r2 = abs(g) > 1e-9 ? c.y/g : 1e9;
        u = clamp(min(r1, r2), -h, h); v = clamp(max(r1, r2), -h, h);
      }
      float t = min(zero(c, -h, u), min(zero(c, u, v), zero(c, v, h)));
      if (t > 1e8) return vec4(0.);
      vec3 p = o + t*d; float w = 1. - K*(p.x + p.y + p.z);
      vec3 n = normalize(2.*w*p - K*dot(p, p) + 15.*K*w*w + 2.*p.yzx*p.zxy);
      float lam = abs(dot(n, -.45*M[0] + .6*M[1] - .66*M[2]));
      vec3 col = vec3(88., 196., 221.)/255.*(.36 + .5*lam) + .35*pow(min(lam, 1.), 24.);
      for (int i = 0; i < 27; i++) {
        float e = length(cross(p - L[2*i], L[2*i + 1])), k = clamp((.07425 - e)/.0275, 0., 1.);
        col = mix(col, (i < 15 ? vec3(1., .82, .4) : vec3(1.))*(.75 + .25*lam), k);
      }
      return vec4(min(col, 1.), 1.)*clamp(h/R*12., 0., 1.);
    }

    void main() {
      vec4 sum = vec4(0.);
      for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++)
        sum += look((gl_FragCoord.xy + vec2(float(i), float(j))*.5 - .25 - .5*size)*2.*1.02*R/size.y);
      gl_FragColor = sum/4.;
    }`;

  function build() {
    gl = canvas.getContext('webgl', {alpha: true, antialias: false, depth: false});
    if (!gl) return false;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'a'); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);   // one triangle covers the picture
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['size', 'M', 'L']) where[name] = gl.getUniformLocation(program, name);
    gl.uniform3fv(where.L, LINES);
    return true;
  }

  function draw() {
    waiting = false; if (gl.isContextLost()) return;
    const dots = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dots), h = Math.round(canvas.clientHeight * dots);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.uniform2f(where.size, w, h);
    const a = az * Math.PI / 180, e = el * Math.PI / 180, [ca, sa, ce, se] = [Math.cos(a), Math.sin(a), Math.cos(e), Math.sin(e)];
    gl.uniformMatrix3fv(where.M, false, [ca, -sa, 0, se*sa, se*ca, ce, ce*sa, ce*ca, -se]);    // right, up, into the picture
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const soon = () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } };
  const turn = (x, y) => { az = (az + x) % 360; el = Math.max(-90, Math.min(90, el + y)); soon(); };

  if (build()) {
    canvas.id = 'cubic-live'; canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', img.alt + ' Arrow keys turn it.');
    img.hidden = true; img.after(canvas); controls.hidden = false;
    canvas.addEventListener('pointerdown', e => { if (e.button) return; last = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!last) return; turn((e.clientX - last[0]) * .5, (e.clientY - last[1]) * .5); last = [e.clientX, e.clientY]; });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, () => last = null);
    canvas.addEventListener('keydown', e => {
      const m = {ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6]}[e.key];
      if (m) { e.preventDefault(); turn(...m); }
    });
    reset.addEventListener('click', () => { [az, el] = START; soon(); });
    // If the graphics card drops the drawing, go back to the still picture until it returns.
    const show = live => { img.hidden = live; canvas.hidden = controls.hidden = !live; };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); show(false); });
    canvas.addEventListener('webglcontextrestored', () => { if (build()) { show(true); soon(); } });
    new ResizeObserver(soon).observe(canvas); draw();
  }
}
