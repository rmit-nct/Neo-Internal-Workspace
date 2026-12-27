import { clamp, frameLoop, rand, type Pointer, type Scope } from "./kit";

const MARK = "/brand/nct-mark-particles.png";
const REACH = 118;

export type ParticleLogo = { assemble: () => void };

/** The club mark as a cloud of small squares that fly together, float, and make room for the pointer. */
export function startParticleLogo(scope: Scope, root: HTMLElement, pointer: Pointer): ParticleLogo {
  const canvas = root.querySelector<HTMLCanvasElement>("#logo-canvas");
  const host = root.querySelector<HTMLElement>("#stage-intro");
  const ctx = canvas?.getContext("2d");
  let start = performance.now();
  let stopped = false;
  const logo: ParticleLogo = { assemble: () => { start = performance.now(); } };
  if (!canvas || !host || !ctx) return logo;

  scope.add(() => { stopped = true; root.classList.remove("has-particles"); });
  const image = new Image();
  image.onload = () => !stopped && run(canvas, host, ctx); // no picture: the plate logo stays
  image.src = MARK;
  return logo;

  function run(canvas: HTMLCanvasElement, host: HTMLElement, ctx: CanvasRenderingContext2D) {
    const step = innerWidth < 700 ? 7 : 5;
    const { points, fills, ratio, sourceWidth } = readImage(image, step);
    const N = points.length;
    const list = () => new Float32Array(N);
    const homeX = list(), homeY = list(), X = list(), Y = list(), VX = list(), VY = list();
    const phase = list(), depth = list(), pull = list(), delay = list(), awayX = list(), awayY = list();
    points.forEach(([x, y], i) => {
      homeX[i] = x; homeY[i] = y;
      phase[i] = rand(0, 6.28); depth[i] = rand(0.3, 1); pull[i] = rand(0.045, 0.085);
      delay[i] = Math.hypot(x, y) * 0.9 + rand(0, 0.55);
      awayX[i] = rand(-1, 1); awayY[i] = -rand(0.35, 1.5);
    });

    let width = 0, height = 0, logoW = 0, logoH = 0, cx = 0, cy = 0, density = 1, dot = 3;
    const layout = () => {
      const box = canvas.getBoundingClientRect();
      if (!box.width) return;
      const oldW = logoW, oldX = cx, oldY = cy;
      density = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(box.width * density);
      canvas.height = Math.round(box.height * density);
      width = box.width; height = box.height;
      logoW = host.clientWidth * 0.88; logoH = logoW * ratio;
      cx = width / 2; cy = height / 2 + height * 0.012;
      dot = Math.max(1.6, (logoW / sourceWidth) * step * 0.84);
      if (!oldW) return;
      const k = logoW / oldW;
      for (let i = 0; i < N; i++) {
        X[i] = cx + (X[i] - oldX) * k; Y[i] = cy + (Y[i] - oldY) * k;
        VX[i] *= k; VY[i] *= k;
      }
    };
    root.classList.add("has-particles"); // the canvas has a size only from here on
    layout();
    for (let i = 0; i < N; i++) {
      const a = rand(0, 6.283), radius = (0.5 + Math.random() * 0.9) * logoW;
      X[i] = cx + Math.cos(a) * radius; Y[i] = cy + Math.sin(a) * radius * 0.8;
      VX[i] = -Math.sin(a) * rand(2, 7); VY[i] = Math.cos(a) * rand(2, 7);
    }
    const resize = new ResizeObserver(layout);
    resize.observe(host);
    scope.add(() => resize.disconnect());

    let waves: { x: number; y: number; start: number; force: number }[] = [];
    let showing = true, hold = false, px = -9999, py = -9999;
    scope.on<PointerEvent>(host, "pointerdown", (event) => {
      const box = canvas.getBoundingClientRect();
      hold = true;
      waves.push({ x: event.clientX - box.left, y: event.clientY - box.top, start: performance.now(), force: 1 });
    });
    scope.on(window, "pointerup", () => {
      if (hold) waves.push({ x: px, y: py, start: performance.now(), force: 2.2 });
      hold = false;
    });

    frameLoop(scope, host, (now, dt) => {
      const f = dt * 60, t = (now - start) / 1000, box = canvas.getBoundingClientRect();
      px = pointer.x - box.left; py = pointer.y - box.top;
      let active = pointer.seen;
      if (showing && t > 1.5) { // a sweep by nobody, once, shows that the logo answers the pointer
        const s = (t - 1.5) / 1.8;
        if (s > 1 || (pointer.seen && Math.hypot(px - cx, py - cy) < logoW * 0.7)) showing = false;
        else { px = cx + Math.sin(s * 3.1) * logoW * 0.42; py = cy - logoH * 0.3 + s * logoH * 0.62; active = true; }
      }
      const gone = clamp(scrollY / (host.offsetHeight * 1.05), 0, 1) ** 2, damp = Math.pow(0.86, f);
      const leanX = clamp((px - cx) / width, -0.6, 0.6), leanY = clamp((py - cy) / height, -0.6, 0.6);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1 - gone * 0.9;
      waves = waves.filter((wave) => now - wave.start < 1100);
      const size = dot * density, half = size / 2;
      let colour = -1;
      for (let i = 0; i < N; i++) {
        if (t < delay[i]) continue;
        const z = depth[i];
        const toX = cx + homeX[i] * logoW + Math.sin(t * 1.15 + phase[i]) * 1.1 * z + leanX * z * 14 + awayX[i] * gone * 340;
        const toY = cy + homeY[i] * logoH + Math.cos(t * 0.95 + phase[i]) * 1.1 * z + leanY * z * 10 + awayY[i] * gone * 380;
        let ax = (toX - X[i]) * pull[i], ay = (toY - Y[i]) * pull[i];
        if (active) {
          const dx = X[i] - px, dy = Y[i] - py, square = dx * dx + dy * dy;
          if (square < REACH * REACH && square > 0.01) {
            const d = Math.sqrt(square), force = (1 - d / REACH) ** 2, ux = dx / d, uy = dy / d;
            if (pointer.down && hold) { ax += (-ux * 3.2 - uy * 1.4) * force; ay += (-uy * 3.2 + ux * 1.4) * force; }
            else { ax += (ux * 9.5 - uy * 2.2) * force; ay += (uy * 9.5 + ux * 2.2) * force; }
          }
        }
        for (const wave of waves) {
          const dx = X[i] - wave.x, dy = Y[i] - wave.y, d = Math.hypot(dx, dy) || 1, age = now - wave.start;
          const band = Math.exp(-(((d - age * 0.85) / 70) ** 2)) * (1 - age / 1100) * wave.force * 7;
          ax += (dx / d) * band; ay += (dy / d) * band;
        }
        VX[i] = (VX[i] + ax * f) * damp; VY[i] = (VY[i] + ay * f) * damp;
        X[i] += VX[i] * f; Y[i] += VY[i] * f;
        if (points[i][2] !== colour) ctx.fillStyle = fills[(colour = points[i][2])];
        ctx.fillRect(X[i] * density - half, Y[i] * density - half, size, size);
      }
    });
  }
}

/** One point for every `step` pixels of the picture, sorted by colour so that drawing changes colour rarely. */
function readImage(image: HTMLImageElement, step: number) {
  const w = image.naturalWidth, h = image.naturalHeight;
  const copy = document.createElement("canvas");
  copy.width = w; copy.height = h;
  const ctx = copy.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;
  const groups = new Map<number, { r: number; g: number; b: number; n: number; id: number }>();
  const points: [x: number, y: number, colour: number][] = [];
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
      if (data[i + 3] < 150) continue;
      const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      const group = groups.get(key) ?? { r: 0, g: 0, b: 0, n: 0, id: groups.size };
      group.r += r; group.g += g; group.b += b; group.n++;
      groups.set(key, group);
      points.push([x / w - 0.5, y / h - 0.5, group.id]);
    }
  points.sort((a, b) => a[2] - b[2]);
  const fills = [...groups.values()].map(({ r, g, b, n }) => `rgb(${[r, g, b].map((v) => Math.round(v / n)).join()})`);
  return { points, fills, ratio: h / w, sourceWidth: w };
}
