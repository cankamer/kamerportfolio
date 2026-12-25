// A small WebGL2 renderer for round wires. Every wire is a flat strip whose fragment
// shader works out the normal of a cylinder, so 28 000 points still cost almost nothing.

export const STRIDE = 10; // x y nx ny side s z halfWidth material bend

const VERT = `#version 300 es
layout(location=0) in vec2 a_pos;
layout(location=1) in vec2 a_nrm;
layout(location=2) in vec4 a_data;   // side, s, z, half width
layout(location=3) in vec2 a_mat;    // material, bend
uniform vec4 u_view;                 // origin x, y, width, height (css px)
uniform vec4 u_shadow;               // offset x, y, extra width, depth step
out vec2 v_nrm; out float v_side; out float v_s; out float v_mat; out float v_bend; out float v_hw; out float v_z;
void main(){
  float grow = u_shadow.z;
  vec2 p = a_pos + a_nrm * (a_data.x * a_data.w * (1.0 + grow)) + u_shadow.xy * a_data.w;
  vec2 q = (p - u_view.xy) / u_view.zw * 2.0 - 1.0;
  gl_Position = vec4(q.x, -q.y, 1.0 - 2.0 * (a_data.z - u_shadow.w), 1.0);
  v_nrm = a_nrm; v_side = a_data.x; v_s = a_data.y; v_mat = a_mat.x; v_bend = a_mat.y; v_hw = a_data.w; v_z = a_data.z;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 v_nrm; in float v_side; in float v_s; in float v_mat; in float v_bend; in float v_hw; in float v_z;
uniform vec3 u_color, u_metal, u_emit, u_flash;
uniform float u_core, u_head, u_isShadow, u_shadowAlpha, u_time, u_emitPower, u_base;
uniform vec4 u_pulse[3];             // s, length, strength
out vec4 o;
void main(){
  if (v_s > u_head) discard;
  if (u_isShadow > .5) {
    float f = 1.0 - v_side * v_side;
    float a;
    if (u_core > 0.0) a = pow((1.0 - smoothstep(u_core * .97, 1.0, abs(v_side))) * smoothstep(0.0, 1.0, v_bend), 1.6);
    else {
      // soft where the wire folds and at a growing end
      a = f * f * (v_mat > 1.5 ? .25 : 1.0) * (1.0 - min(1.0, abs(v_bend) * 1.2)) * smoothstep(0.0, v_hw * 3.0, u_head - v_s);
      // a wire lifting out of the ribbon: its shadow on the next wire comes in slowly, not all at once
      float lift = v_z - u_base;
      if (u_base > 0.0 && lift > .0005) a *= lift < .012 ? 1.0 - smoothstep(0.0, .011, lift) : smoothstep(.012, .05, lift);
    }
    a *= u_shadowAlpha;
    o = vec4(0.0, 0.0, 0.0, a);
    return;
  }
  float h = sqrt(max(0.0, 1.0 - v_side * v_side));
  vec2 n2 = normalize(v_nrm);
  vec2 t2 = vec2(n2.y, -n2.x);
  vec3 N = normalize(vec3(n2 * v_side + t2 * v_bend, h * (1.0 - .55 * abs(v_bend)) + .02));
  vec3 L = normalize(vec3(-.38, -.66, .70));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float d = dot(N, L);
  float lit = smoothstep(-.35, 1.0, d);
  float sp = pow(max(dot(N, H), 0.0), 46.0);
  float sheen = pow(max(dot(N, H), 0.0), 7.0);

  // insulated wire: the shade side keeps its hue instead of going grey
  vec3 deep = u_color * u_color * .62 + u_color * .16;
  vec3 pvc = mix(deep, u_color * 1.04, lit) + sheen * .10 + sp * .34;

  // bare metal: tight bands of light, like a wound string or a plated trace
  float band = smoothstep(.0, .55, h) * (.55 + .45 * smoothstep(.2, 1.0, d));
  vec3 met = u_metal * (.34 + .78 * band) + pow(max(dot(N, H), 0.0), 26.0) * .75;

  // led strip: warm core, one lamp every 26 px
  float lamp = smoothstep(.34, .0, abs(fract(v_s / 26.0) - .5));
  float core = exp(-v_side * v_side * 2.2);
  vec3 strip = mix(vec3(.11), u_emit, core * (.35 + .65 * u_emitPower)) + lamp * core * u_emitPower * .75;

  vec3 c = pvc;
  c = mix(c, met, smoothstep(.45, .55, v_mat) * (1.0 - step(1.5, v_mat)));
  c = mix(c, strip, step(1.5, v_mat));

  float glow = 0.0;
  for (int i = 0; i < 3; i++) {
    if (u_pulse[i].z <= 0.0) continue;
    float q = u_pulse[i].x - v_s;
    float tail = q >= 0.0 ? exp(-q / max(u_pulse[i].y, 1.0)) : 0.0;
    float nose = q < 0.0 ? exp(max(q / (v_hw * 1.6 + 1.0), -30.0)) : 0.0;
    glow += (tail + nose) * u_pulse[i].z;
  }
  glow = min(glow, 1.2);
  c = mix(c, u_flash, clamp(glow * (.35 + .65 * h), 0.0, .96));
  o = vec4(c, 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

export const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export class WireGL {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    this.p = p;
    this.u = {};
    for (const n of ['u_view', 'u_shadow', 'u_color', 'u_metal', 'u_emit', 'u_flash', 'u_core', 'u_head', 'u_isShadow', 'u_shadowAlpha', 'u_time', 'u_emitPower', 'u_base', 'u_pulse']) {
      this.u[n] = gl.getUniformLocation(p, n);
    }
    this.fixed = this.makeBuffers();
    this.live = this.makeBuffers();
    this.body = this.makeBuffers();
    gl.useProgram(p);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, 0);
  }

  makeBuffers() {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const F = 4;
    [[0, 2, 0], [1, 2, 2], [2, 4, 4], [3, 2, 8]].forEach(([loc, size, off]) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STRIDE * F, off * F);
    });
    gl.bindVertexArray(null);
    return { vao, vbo };
  }

  resize(w, h, dpr) {
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  upload(set, data, usage) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this[set].vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  }

  uploadFixed(verts) { this.upload('fixed', verts, this.gl.STATIC_DRAW); }

  uploadBody(verts, count) { this.upload('body', verts.subarray(0, count * STRIDE), this.gl.STATIC_DRAW); }

  uploadLive(verts, count) { this.upload('live', verts.subarray(0, count * STRIDE), this.gl.STREAM_DRAW); }

  /**
   * @param {number} ox document x of the canvas origin
   * @param {number} oy document y of the canvas origin
   * @param {{set:'fixed'|'live',ranges:number[][],color:number[],metal:number[],emit:number[],emitPower:number,head:number,pulses:Float32Array,shadow:number}[]} items
   */
  draw(ox, oy, items, time) {
    const { gl, u } = this;
    gl.useProgram(this.p);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(u.u_view, ox, oy, this.w, this.h);
    gl.uniform1f(u.u_time, time);
    const pass = (shadow) => {
      gl.uniform1f(u.u_isShadow, shadow ? 1 : 0);
      for (const it of items) {
        if (!it.ranges.length || (shadow ? !it.shadow : it.core)) continue;
        gl.bindVertexArray(this[it.set].vao);
        gl.uniform1f(u.u_head, it.head);
        if (shadow) {
          gl.uniform1f(u.u_shadowAlpha, it.shadow);
          gl.uniform1f(u.u_core, it.core ?? 0);
          gl.uniform1f(u.u_base, it.base ?? 0);
          // a wide soft shadow for the whole cable, a narrow one for a single wire
          if (it.core) gl.uniform4f(u.u_shadow, 0.02, 0.075, 0, 0.02);
          else gl.uniform4f(u.u_shadow, 0.55, 1.25, 1.1, 0.012);
        } else {
          gl.uniform3fv(u.u_color, it.color);
          gl.uniform3fv(u.u_metal, it.metal);
          gl.uniform3fv(u.u_emit, it.emit);
          gl.uniform3fv(u.u_flash, it.flash);
          gl.uniform1f(u.u_emitPower, it.emitPower);
          gl.uniform4fv(u.u_pulse, it.pulses);
        }
        for (const [a, b] of it.ranges) gl.drawArrays(gl.TRIANGLE_STRIP, a, b - a);
      }
    };
    gl.disable(gl.BLEND);
    gl.uniform4f(u.u_shadow, 0, 0, 0, 0);
    pass(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // on the page the darkest shadow counts, so strokes lying on each other do not add up to a black edge
    gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX);
    gl.depthMask(false);
    pass(true);
    gl.blendEquation(gl.FUNC_ADD);
    gl.bindVertexArray(null);
  }
}
