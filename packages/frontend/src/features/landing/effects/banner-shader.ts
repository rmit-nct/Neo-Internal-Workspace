import { frameLoop, type Scope } from "./kit";

const VERTEX = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }";
// The picture from the source file: r is the size, t the time in seconds, s how far the banner has scrolled by.
const FRAGMENT = `precision mediump float;
uniform vec2 r; uniform float t; uniform float s;
const vec3 c0 = vec3(0.063, 0.082, 0.157); const vec3 c1 = vec3(0.125, 0.161, 0.267);
const vec3 c2 = vec3(0.314, 0.584, 0.667); const vec3 c3 = vec3(0.969, 0.718, 0.227);
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), u.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int k = 0; k < 5; k++) { v += a * n(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / r; vec2 p = uv * vec2(r.x / r.y, 1.0) * 1.7;
  float tt = t * 0.055 + s * 1.2;
  vec2 q = vec2(fbm(p + tt), fbm(p + vec2(5.2, 1.3) - tt));
  vec2 w = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + tt * 1.3), fbm(p + 3.0 * q + vec2(8.3, 2.8) - tt));
  float f = fbm(p + 3.0 * w);
  vec3 col = mix(c0, c1, smoothstep(0.15, 0.75, f));
  col = mix(col, c2, smoothstep(0.45, 1.0, length(q)) * 0.75);
  col = mix(col, c3, smoothstep(0.66, 0.98, w.y) * 0.55);
  col *= 0.82 + 0.35 * f;
  col += (h(gl_FragCoord.xy + fract(t)) - 0.5) * 0.035;
  gl_FragColor = vec4(col, 1.0);
}`;

/** The moving colours behind "one workspace". Without WebGL the CSS background stays. */
export function startBannerShader(scope: Scope, root: HTMLElement) {
  const section = root.querySelector<HTMLElement>("#shader");
  const canvas = section?.querySelector("canvas");
  const gl = canvas?.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!section || !canvas) return;
  const hide = () => { canvas.style.display = "none"; };
  if (!gl) return hide();
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return hide();
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const [size, time, scrolled] = ["r", "t", "s"].map((name) => gl.getUniformLocation(program, name));
  const start = performance.now();
  const draw = (now: number) => {
    const box = section.getBoundingClientRect();
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform1f(time, (now - start) / 1000);
    gl.uniform1f(scrolled, Math.min(1, Math.max(0, 1 - (box.top + box.height) / (innerHeight + box.height))));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const resize = new ResizeObserver(() => {
    const scale = Math.min(1.5, devicePixelRatio || 1) * 0.6;
    canvas.width = Math.max(2, Math.round(section.clientWidth * scale));
    canvas.height = Math.max(2, Math.round(section.clientHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw(performance.now());
  });
  resize.observe(section);
  scope.add(() => {
    resize.disconnect();
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  });
  frameLoop(scope, section, draw);
}
