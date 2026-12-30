/**
 * Draws the city: one cylinder per building, in plain WebGL 2. The same
 * cylinders fly into the shape of the TripoliLabs mark at the end of the page.
 */
import { SENSORS, type Scene } from './scenes';

/** The most boxes of words the city can make way for at once. */
const WORDS = 10;

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec3 aV;              // unit cylinder: x, y, and 0 at the foot or 1 at the top
layout(location=1) in float aSide;          // 1 on the wall, 0 on the cap
layout(location=2) in vec2 aAt;
layout(location=3) in vec3 aSize;           // ground, height, radius (0.1 m)
layout(location=4) in vec3 aTo;             // place in the mark: x, y, radius
layout(location=5) in float aSeed;
uniform mat4 uView;
uniform vec3 uEye;
uniform vec4 uDisc;                         // x, y, radius, and how much ink shows on it
uniform vec3 uSensor[${SENSORS.length}];    // x, y, strength
uniform vec3 uTouch;                        // x, y, strength
uniform float uRise, uFade, uFold, uGrow, uHaze, uFar;
uniform vec3 uInk, uPaper, uHot, uDeep;
uniform vec4 uWords[${WORDS}];              // boxes around the words: centre and half size, in CSS pixels
uniform int uCount;
uniform vec2 uScreen;                       // the screen, in CSS pixels
uniform float uLens;                        // CSS pixels per metre, one metre from the eye
uniform bool uSensing;
uniform vec4 uClear;                        // where the words are: a line across the screen (a, b, c) and its strength
uniform int uKind;                          // 0 buildings, 1 a flat disc, 2 a post
uniform vec3 uPost;                         // kind 1 and 2: height, radius, ground
out vec3 vColour;
// how far a point on the ground is from the nearest words, in CSS pixels
float words(vec4 q) {
  vec2 p = (q.xy / q.w * vec2(.5, -.5) + .5) * uScreen;
  float d = 1e5;
  for (int i = 0; i < uCount; i++) {
    vec2 e = abs(p - uWords[i].xy) - uWords[i].zw;
    d = min(d, length(max(e, 0.)) + min(max(e.x, e.y), 0.));
  }
  return d;
}
void main() {
  float t = clamp(uFold * 1.7 - aSeed * 0.7, 0., 1.);
  t = t * t * (3. - 2. * t);
  float ground = aSize.x * .1, high = aSize.y * .1, r = aSize.z * .1;
  vec2 at = aAt;
  float rise = uRise, fade = uFade, hot = 0.;
  if (uKind == 0) {
    float near = 0.;
    if (uSensing) for (int i = 0; i < ${SENSORS.length}; i++) {
      float d = distance(aAt, uSensor[i].xy) / 420.;
      near = max(near, uSensor[i].z * (1. - smoothstep(.55, 1., d)));
    }
    rise = mix(rise, 1., near);
    fade *= 1. - near;
    float k = uTouch.z * exp(-pow(distance(aAt, uTouch.xy) / 190., 2.)) * (1. - t);
    rise += k * 2.2;
    hot = smoothstep(.25, .75, k);
    at = mix(at, aTo.xy, t);
    // the map has no straight edges: it thins out before the data ends
    float rim = 1. - smoothstep(4600., 6700., distance(aAt, uDisc.xy));
    // small while in flight, full size on arrival, so the city never clots
    r = mix(r * uGrow * (aSize.z > 700. ? 1. : rim), aTo.z * .1, t * t * t * t * t * t);
    high = high * rise * 2.2 * (1. - t) + .5;
    ground = ground * (1. - t) + (aSize.z > 0. ? sin(3.14159 * t) * (500. + 1900. * aSeed) : 0.);
  } else {
    high = uPost.x; r = uPost.y; ground = uPost.z;
    if (uKind == 1) t = 0.;
  }
  if (uKind != 1) {                         // nothing is drawn behind the words
    vec4 q = uView * vec4(at, ground, 1.);
    r *= 1. - uClear.w * smoothstep(0., .16, dot(uClear.xyz, vec3(q.xy / q.w, 1.)));
    // the city makes way for the words, wherever they are on the screen
    float d = min(words(q), words(uView * vec4(at, ground + high, 1.))) - r * uLens / q.w;
    r *= mix(smoothstep(6., 34., d), 1., uKind == 0 ? t : uFold);
  }
  vec3 p = vec3(at + aV.xy * r, ground + aV.z * high);
  gl_Position = uView * vec4(p, 1.);

  bool onDisc = distance(at, uDisc.xy) < uDisc.z;
  vec3 paper = onDisc ? uHot : uPaper;
  vec3 cap = onDisc ? mix(uDeep, uInk, uDisc.w) : uInk;
  cap = mix(cap, mix(paper, uInk, .26), fade);
  cap = mix(cap, uHot, hot);
  if (uKind > 0) cap = uDeep;
  float lit = .5 + .5 * dot(aV.xy, normalize(vec2(-.8, -.55)));
  vec3 wall = mix(paper, cap, mix(.66, .3, lit));
  vec3 c = mix(cap, wall, uKind == 1 ? 0. : aSide);
  float away = uHaze * smoothstep(1.02, 1.75, distance(uEye, p) / uFar);
  vColour = mix(c, uPaper, uKind == 1 ? 0. : away);
}`;

const FRAG = `#version 300 es
precision mediump float;
in vec3 vColour;
out vec4 o;
void main() { o = vec4(vColour, 1.); }`;

type Vec3 = [number, number, number];
const hex = (h: string): Vec3 =>
  [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Vec3;
const INK = hex('#0c2231');
const HOT = hex('#f08a2c');
const DEEP = hex('#e67a17');
const PAPER = hex('#ffffff');
/** The old city, where the orange dot stands. */
export const HEART: [number, number] = [471, -240];
const ISLES = 4;
const SIDES = 14;
/** The outline's radius in the file, which tells its points from the mark's dots. */
const STROKE = Math.round(1.7 * 90.92 * 10);
const FOV = (24 * Math.PI) / 180;

/** A cylinder without a floor: the cap's corners, then the wall's, each used by several triangles. */
function cylinder(sides: number): [Float32Array, Uint16Array] {
  const v: number[] = [];
  const order: number[] = [];
  const ring = (z: number, side: number) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * 2 * Math.PI;
      v.push(Math.cos(a), Math.sin(a), z, side);
    }
  };
  ring(1, 0);
  ring(0, 1);
  ring(1, 1);
  // the caps come first, so that they can be drawn without the walls
  for (let i = 1; i < sides - 1; i++) order.push(0, i, i + 1);
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    order.push(sides + i, sides + n, 2 * sides + n, sides + i, 2 * sides + n, 2 * sides + i);
  }
  return [new Float32Array(v), new Uint16Array(order)];
}

export class City {
  private gl: WebGL2RenderingContext;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private vao: WebGLVertexArrayObject[] = [];
  private corners: number[] = [];
  /** Boxes around the words on the screen, in CSS pixels: centre x, y, half width, half height. */
  words: number[][] = [];
  private count = 0;
  private rounds = 0;
  private view = new Float32Array(16);
  private right: Vec3 = [1, 0, 0];
  private up: Vec3 = [0, 1, 0];
  private ahead: Vec3 = [0, 0, -1];
  private eye: Vec3 = [0, 0, 1];
  private shift = [0, 0];
  /** 0 before the first frame, 1 once the opening disc has grown. */
  opening = 0;
  /** Seen from straight above the walls hide under the caps: leaving them out saves a phone most of the work. */
  flat = false;
  touch: Vec3 = [0, 0, 0];

  constructor(
    private canvas: HTMLCanvasElement,
    file: ArrayBuffer,
  ) {
    const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL 2 is not available');
    this.gl = gl;

    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const shader = gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s)).join('\n');
      throw new Error(`${gl.getProgramInfoLog(program)}\n${shader}`);
    }
    gl.useProgram(program);
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(program, i)!.name.replace('[0]', '');
      this.u[name] = gl.getUniformLocation(program, name);
    }

    const d = new Int16Array(file);
    const [n, m] = d;
    const col = (i: number) => d.subarray(2 + i * n, 2 + (i + 1) * n);
    const to = (i: number) => d.subarray(2 + 6 * n + i * m, 2 + 6 * n + (i + 1) * m);
    const each = new Float32Array(n * 9);
    for (let i = 0, seed = 1; i < n; i++) {
      seed = (seed * 48271) % 2147483647;
      const t = col(5)[i];
      each.set(
        [col(0)[i], col(1)[i], col(2)[i], col(3)[i], col(4)[i],
         to(0)[t], to(1)[t], to(2)[t], seed / 2147483647],
        i * 9,
      );
    }
    this.count = n - ISLES;
    this.mesh(cylinder(SIDES), each.subarray(0, this.count * 9));
    // things big enough to show their corners get a smooth outline: the islands,
    // then the mark's dots, which grow under the buildings as these arrive
    const round = [...each.subarray(this.count * 9)];
    for (let i = 1; to(2)[i] !== STROKE; i++) round.push(to(0)[i], to(1)[i], 0, 0, 0, to(0)[i], to(1)[i], to(2)[i], 1);
    this.rounds = round.length / 9;
    this.mesh(cylinder(128), new Float32Array(round));

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.uniform3fv(this.u.uInk, INK);
    gl.uniform3fv(this.u.uHot, HOT);
    gl.uniform3fv(this.u.uPaper, PAPER);
  }

  private mesh([verts, order]: [Float32Array, Uint16Array], each: Float32Array) {
    const { gl } = this;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 16, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, each, gl.STATIC_DRAW);
    for (const [at, size, from] of [[2, 2, 0], [3, 3, 8], [4, 3, 20], [5, 1, 32]]) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 36, from);
      gl.vertexAttribDivisor(at, 1);
    }
    this.vao.push(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
    this.corners.push(order.length);
  }

  resize(ratio: number) {
    const w = Math.round(this.canvas.clientWidth * ratio);
    const h = Math.round(this.canvas.clientHeight * ratio);
    if (w === this.canvas.width && h === this.canvas.height) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
  }

  /** Metres of ground from the bottom of the screen to the top, at the target. */
  private span(s: Scene, aspect: number) {
    const lean = Math.max(0.55, Math.sin((s.pitch * Math.PI) / 180));
    return Math.max((s.h * lean) / s.fh, s.w / (aspect * s.fw));
  }

  private aim(s: Scene, aspect: number, span: number) {
    const dist = span / 2 / Math.tan(FOV / 2);
    const p = (s.pitch * Math.PI) / 180;
    const y = (s.yaw * Math.PI) / 180;
    // yaw turns the camera around the target; at 0 it looks north
    const level: Vec3 = [Math.sin(y), Math.cos(y), 0];
    this.ahead = [level[0] * Math.cos(p), level[1] * Math.cos(p), -Math.sin(p)];
    this.right = [Math.cos(y), -Math.sin(y), 0];
    this.up = [level[0] * Math.sin(p), level[1] * Math.sin(p), Math.cos(p)];
    this.eye = [s.x - this.ahead[0] * dist, s.y - this.ahead[1] * dist, -this.ahead[2] * dist];
    this.shift = [s.fx * 2 - 1, 1 - s.fy * 2];

    const f = 1 / Math.tan(FOV / 2);
    const near = dist * 0.05;
    const far = dist * 6 + 9000;
    const a = (far + near) / (near - far);
    const b = (2 * far * near) / (near - far);
    const dot = (v: Vec3) => -(v[0] * this.eye[0] + v[1] * this.eye[1] + v[2] * this.eye[2]);
    const { right: r, up: u, ahead: d } = this;
    const [sx, sy] = this.shift;
    for (let i = 0; i < 4; i++) {
      const R = i < 3 ? r[i] : dot(r);
      const U = i < 3 ? u[i] : dot(u);
      const D = i < 3 ? d[i] : dot(d);
      this.view[i * 4] = (f / aspect) * R + sx * D;
      this.view[i * 4 + 1] = f * U + sy * D;
      this.view[i * 4 + 2] = -a * D + (i === 3 ? b : 0);
      this.view[i * 4 + 3] = D;
    }
    return dist;
  }

  /** Where a point on the map falls on the screen, as fractions from the top left. */
  project(x: number, y: number, z = 0): [number, number] {
    const v = this.view;
    const q = [0, 1, 3].map((i) => v[i] * x + v[i + 4] * y + v[i + 8] * z + v[i + 12]);
    return [(q[0] / q[2] + 1) / 2, (1 - q[1] / q[2]) / 2];
  }

  /** The point on the map under a point on the screen, or null above the horizon. */
  pick(px: number, py: number): [number, number] | null {
    const aspect = this.canvas.width / this.canvas.height;
    const t = Math.tan(FOV / 2);
    const a = (px * 2 - 1 - this.shift[0]) * t * aspect;
    const b = (1 - py * 2 - this.shift[1]) * t;
    const d = [0, 1, 2].map((i) => this.ahead[i] + this.right[i] * a + this.up[i] * b);
    if (d[2] > -0.02) return null;
    const k = -this.eye[2] / d[2];
    return [this.eye[0] + d[0] * k, this.eye[1] + d[1] * k];
  }

  /** `clear` is the edge of the words: a, b, c in ax + by + c > 0, in screen units from -1 to 1. */
  draw(s: Scene, clear: Vec3) {
    const { gl, u } = this;
    const aspect = this.canvas.width / this.canvas.height;
    const span = this.span(s, aspect);
    const dist = this.aim(s, aspect, span);
    const disc = s.disc * span * this.opening;

    gl.clearColor(...PAPER, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(u.uView, false, this.view);
    gl.uniform3fv(u.uEye, this.eye);
    gl.uniform1f(u.uFar, dist);
    gl.uniform1f(u.uHaze, s.haze);
    gl.uniform1f(u.uRise, s.rise);
    gl.uniform1f(u.uFade, s.fade);
    gl.uniform1f(u.uFold, s.fold);
    // from far away a building is less than a pixel wide, so it is drawn a little larger
    gl.uniform1f(u.uGrow, 1 + 0.35 * Math.min(1, span / 6000));
    const words = this.words.slice(0, WORDS);
    if (words.length) gl.uniform4fv(u.uWords, words.flat());
    gl.uniform1i(u.uCount, words.length);
    gl.uniform2f(u.uScreen, this.canvas.clientWidth, this.canvas.clientHeight);
    gl.uniform1f(u.uLens, this.canvas.clientHeight / 2 / Math.tan(FOV / 2));
    gl.uniform1i(u.uSensing, s.sensors > 0.01 ? 1 : 0);
    gl.uniform4f(u.uClear, ...clear, s.clear);
    gl.uniform4f(u.uDisc, ...HEART, disc, s.fold);
    gl.uniform3fv(u.uTouch, this.touch);
    gl.uniform3fv(u.uDeep, DEEP);
    const sensors = SENSORS.map(([x, y], i): Vec3 => [x, y, Math.min(1, Math.max(0, s.sensors * 2 - i / SENSORS.length))]);
    gl.uniform3fv(u.uSensor, sensors.flat());

    gl.bindVertexArray(this.vao[0]);
    gl.uniform1i(u.uKind, 0);
    gl.drawElementsInstanced(gl.TRIANGLES, this.flat ? (SIDES - 2) * 3 : this.corners[0], gl.UNSIGNED_SHORT, 0, this.count);

    gl.bindVertexArray(this.vao[1]);
    gl.drawElementsInstanced(gl.TRIANGLES, this.corners[1], gl.UNSIGNED_SHORT, 0, s.fold > 0.3 ? this.rounds : ISLES);
    const round = (kind: number, x: number, y: number, r: number, h: number, z: number, c: Vec3) => {
      gl.uniform1i(u.uKind, kind);
      gl.uniform3f(u.uPost, h, r, z);
      gl.uniform3fv(u.uDeep, c);
      gl.vertexAttrib4f(2, x, y, 0, 1);
      gl.drawElements(gl.TRIANGLES, this.corners[1], gl.UNSIGNED_SHORT, 0);
    };
    gl.disableVertexAttribArray(2);
    if (disc > 1) round(1, ...HEART, disc, 1, -span * 0.004 - 2, HOT);
    const tone = HOT.map((v, i) => v + (PAPER[i] - v) * s.white) as Vec3;
    const spot = 2.5 * 90.92 * s.fold + (span * 0.0085 + 12) * (1 - s.fold);
    const stands = (1 - s.fold) * (1 - s.sensors);
    round(2, ...HEART, spot, 30 + 170 * stands * s.rise, 20 + 30 * s.fold, tone);
    for (const [x, y, t] of sensors) if (t > 0) round(2, x, y, 44 * t, 230 * t, 30, HOT);
    gl.enableVertexAttribArray(2);
  }
}
