(() => {
  const canvas = document.getElementById('fluid');
  const gl = canvas.getContext('webgl', {
    alpha: false,
    depth: false,
    stencil: false,
    antialias: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance'
  });

  if (!gl) {
    document.body.classList.add('no-webgl');
    return;
  }

  const vertex = `
    precision highp float;
    attribute vec2 aPosition;
    varying vec2 vUv;
    void main () {
      vUv = aPosition * 0.5 + 0.5;
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }
  `;

  const common = `
    precision highp float;
    varying vec2 vUv;
    uniform vec2 uTexel;
    uniform float uTime;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 345.45));
      p += dot(p, p + 34.345);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 r = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = r * p * 2.05 + 19.3;
        a *= 0.52;
      }
      return v;
    }
  `;

  const seedFrag = common + `
    void main () {
      vec2 uv = vUv;
      float n1 = fbm(uv * vec2(3.4, 2.0) + vec2(uTime * 0.015, 0.0));
      float n2 = fbm(uv * vec2(8.0, 4.5) - vec2(0.0, uTime * 0.02));
      float cloud = smoothstep(0.36, 0.86, n1 + n2 * 0.34);
      float leftGlow = smoothstep(0.88, 0.10, distance(uv, vec2(0.20, 0.38)));
      float upperGlow = smoothstep(0.62, 0.02, distance(uv, vec2(0.44, 0.70)));
      float lowerGlow = smoothstep(0.50, 0.02, distance(uv, vec2(0.09, 0.15)));
      float intensity = cloud * (0.18 + 0.62 * leftGlow + 0.26 * upperGlow + 0.24 * lowerGlow);
      vec3 amber = mix(vec3(0.050, 0.027, 0.004), vec3(0.83, 0.48, 0.14), intensity);
      gl_FragColor = vec4(amber * intensity, 1.0);
    }
  `;

  const updateFrag = common + `
    uniform sampler2D uTexture;
    uniform vec2 uPointer;
    uniform vec2 uVelocity;
    uniform float uAspect;

    void main () {
      vec2 uv = vUv;
      vec2 p = uv;
      p.x *= uAspect;
      vec2 m = uPointer;
      m.x *= uAspect;
      vec2 toMouse = p - m;
      float d = dot(toMouse, toMouse);

      float n = fbm(uv * 3.2 + vec2(uTime * 0.030, -uTime * 0.018));
      float n2 = fbm(uv * 9.0 - vec2(uTime * 0.020, uTime * 0.014));
      vec2 curl = vec2(
        sin((uv.y + n * 0.55) * 18.0 + uTime * 0.35),
        cos((uv.x + n2 * 0.35) * 20.0 - uTime * 0.28)
      ) * 0.0018;

      vec2 swirl = vec2(-toMouse.y, toMouse.x) * exp(-d * 34.0) * length(uVelocity) * 0.028;
      vec2 drag = uVelocity * exp(-d * 28.0) * 0.010;
      vec2 back = uv - curl - swirl - drag;

      vec3 col = texture2D(uTexture, back).rgb;
      col *= 0.994;

      float ember = smoothstep(0.64, 0.98, fbm(uv * vec2(5.0, 2.4) + uTime * 0.025));
      col += vec3(0.019, 0.010, 0.002) * ember;
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const splatFrag = common + `
    uniform sampler2D uTexture;
    uniform vec2 uPoint;
    uniform vec2 uVelocity;
    uniform float uAspect;
    uniform float uRadius;

    void main () {
      vec2 uv = vUv;
      vec3 base = texture2D(uTexture, uv).rgb;
      vec2 p = uv;
      p.x *= uAspect;
      vec2 q = uPoint;
      q.x *= uAspect;
      vec2 diff = p - q;
      float r = dot(diff, diff);
      float splat = exp(-r / uRadius);
      float speed = clamp(length(uVelocity) * 6.0, 0.0, 1.0);
      vec3 gold = vec3(0.98, 0.55, 0.11);
      vec3 bronze = vec3(0.39, 0.19, 0.035);
      vec3 cream = vec3(1.0, 0.92, 0.72);
      vec3 ink = mix(bronze, gold, 0.58 + speed * 0.28);
      ink = mix(ink, cream, smoothstep(0.70, 1.0, splat) * 0.34);
      base += ink * splat * (0.46 + speed * 0.54);
      gl_FragColor = vec4(base, 1.0);
    }
  `;

  const displayFrag = common + `
    uniform sampler2D uTexture;
    uniform vec2 uResolution;

    void main () {
      vec2 uv = vUv;
      vec3 fluid = texture2D(uTexture, uv).rgb;
      float n = fbm(uv * vec2(2.4, 1.35) + vec2(uTime * 0.012, -uTime * 0.008));
      float n2 = fbm(uv * vec2(8.8, 4.8) - vec2(uTime * 0.025, uTime * 0.012));
      float clouds = smoothstep(0.22, 1.04, n + n2 * 0.28);

      vec3 deep = vec3(0.010, 0.007, 0.003);
      vec3 brown = vec3(0.10, 0.062, 0.018);
      vec3 amber = vec3(0.55, 0.31, 0.080);
      vec3 bg = mix(deep, brown, clouds * 0.48);
      bg += amber * clouds * 0.12;

      vec3 col = bg + fluid * vec3(1.22, 0.93, 0.62);
      float glow = smoothstep(0.10, 0.82, dot(fluid, vec3(0.34)));
      col += vec3(0.55, 0.28, 0.065) * glow * 0.22;
      col = pow(col, vec3(0.92));

      float vignette = smoothstep(0.98, 0.26, distance(uv, vec2(0.5)));
      col *= 0.42 + vignette * 0.90;
      col *= vec3(0.95, 0.81, 0.60);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function createShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  function createProgram(fragment) {
    const program = gl.createProgram();
    gl.attachShader(program, createShader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, createShader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program));
    }
    return program;
  }

  const programs = {
    seed: createProgram(seedFrag),
    update: createProgram(updateFrag),
    splat: createProgram(splatFrag),
    display: createProgram(displayFrag)
  };

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);

  function bindAttributes(program) {
    const loc = gl.getAttribLocation(program, 'aPosition');
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }

  function makeTexture(w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return tex;
  }

  function makeFbo(w, h) {
    const tex = makeTexture(w, h);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  }

  let width = 0, height = 0, simW = 0, simH = 0;
  let targets = [];
  let read = 0, write = 1;

  const pointer = {
    x: 0.5,
    y: 0.5,
    px: 0.5,
    py: 0.5,
    vx: 0,
    vy: 0,
    active: false,
    moved: false
  };

  function uniform(program, name, type, ...values) {
    const loc = gl.getUniformLocation(program, name);
    if (!loc) return;
    gl[`uniform${type}`](loc, ...values);
  }

  function draw(program, output, time) {
    gl.useProgram(program);
    bindAttributes(program);
    const outW = output ? output.w : width;
    const outH = output ? output.h : height;
    gl.viewport(0, 0, outW, outH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, output ? output.fbo : null);
    uniform(program, 'uTime', '1f', time);
    uniform(program, 'uTexel', '2f', 1 / outW, 1 / outH);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.floor(innerWidth * dpr);
    height = Math.floor(innerHeight * dpr);
    canvas.width = width;
    canvas.height = height;
    const scale = width < 900 ? 0.62 : 0.72;
    simW = Math.max(320, Math.floor(width * scale));
    simH = Math.max(220, Math.floor(height * scale));
    targets = [makeFbo(simW, simH), makeFbo(simW, simH)];
    read = 0; write = 1;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(programs.seed);
    draw(programs.seed, targets[read], performance.now() * 0.001);
  }

  function swap() { const tmp = read; read = write; write = tmp; }

  function setTexture(program) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, targets[read].tex);
    uniform(program, 'uTexture', '1i', 0);
  }

  function splat(x, y, vx, vy, radius = 0.00095) {
    const program = programs.splat;
    gl.useProgram(program);
    bindAttributes(program);
    setTexture(program);
    uniform(program, 'uPoint', '2f', x, y);
    uniform(program, 'uVelocity', '2f', vx, vy);
    uniform(program, 'uAspect', '1f', width / height);
    uniform(program, 'uRadius', '1f', radius);
    draw(program, targets[write], performance.now() * 0.001);
    swap();
  }

  function updatePointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width;
    const y = 1 - (clientY - rect.top) / rect.height;
    pointer.vx = x - pointer.x;
    pointer.vy = y - pointer.y;
    pointer.px = pointer.x;
    pointer.py = pointer.y;
    pointer.x = x;
    pointer.y = y;
    pointer.moved = true;
  }

  window.addEventListener('pointermove', e => {
    pointer.active = true;
    updatePointer(e.clientX, e.clientY);
  }, { passive: true });

  window.addEventListener('pointerdown', e => {
    pointer.active = true;
    updatePointer(e.clientX, e.clientY);
    splat(pointer.x, pointer.y, 0.025, 0.015, 0.0025);
  }, { passive: true });

  window.addEventListener('touchmove', e => {
    if (!e.touches.length) return;
    pointer.active = true;
    updatePointer(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });

  window.addEventListener('resize', resize);

  let last = performance.now();
  function frame(now) {
    const time = now * 0.001;
    const dt = Math.min((now - last) / 16.666, 2.0);
    last = now;

    const program = programs.update;
    gl.useProgram(program);
    bindAttributes(program);
    setTexture(program);
    const smoothVx = pointer.vx * 0.82;
    const smoothVy = pointer.vy * 0.82;
    uniform(program, 'uPointer', '2f', pointer.x, pointer.y);
    uniform(program, 'uVelocity', '2f', smoothVx, smoothVy);
    uniform(program, 'uAspect', '1f', width / height);
    draw(program, targets[write], time);
    swap();

    if (pointer.active && pointer.moved) {
      const speed = Math.hypot(pointer.vx, pointer.vy);
      splat(pointer.x, pointer.y, pointer.vx * 7.5, pointer.vy * 7.5, 0.00115 + Math.min(speed * 0.008, 0.002));
      pointer.moved = false;
      pointer.vx *= 0.72;
      pointer.vy *= 0.72;
    } else {
      pointer.vx *= 0.92;
      pointer.vy *= 0.92;
    }

    const display = programs.display;
    gl.useProgram(display);
    bindAttributes(display);
    setTexture(display);
    uniform(display, 'uResolution', '2f', width, height);
    draw(display, null, time);
    requestAnimationFrame(frame);
  }

  resize();
  requestAnimationFrame(frame);

  // Gentle initial fluid strokes so the first screen is already alive.
  setTimeout(() => {
    for (let i = 0; i < 9; i++) {
      const x = 0.10 + Math.random() * 0.48;
      const y = 0.18 + Math.random() * 0.62;
      splat(x, y, (Math.random() - 0.5) * 0.045, (Math.random() - 0.5) * 0.035, 0.0018 + Math.random() * 0.0016);
    }
  }, 120);
})();
