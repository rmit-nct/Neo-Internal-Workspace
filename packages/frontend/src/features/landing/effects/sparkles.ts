import { clamp, finePointer, fitToWindow, frameLoop, rand, type Scope } from "./kit";

type Particle = {
  kind: "star" | "paper" | "ring";
  x: number; y: number; vx: number; vy: number; g: number; drag: number;
  s: number; rot: number; vr: number; life: number; fade: number; c: string;
};
export type Sparkles = { ring: (x: number, y: number) => void };

const LIGHT = ["#F7B73A", "#5095AA", "#202944", "#386876", "#F7B73A"];
const DARK = ["#F7B73A", "#8CC6D6", "#E3EDF9", "#5095AA", "#F7B73A"];

/** The top canvas: a trail behind the mouse, confetti on "Apply" and "Sign in", a ring on every press. */
export function startSparkles(scope: Scope, root: HTMLElement): Sparkles {
  const canvas = root.querySelector<HTMLCanvasElement>("#fx-canvas");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return { ring() {} };
  const parts: Particle[] = [];
  const palette = () => (document.documentElement.classList.contains("dark") ? DARK : LIGHT);
  const anyColour = () => palette()[(Math.random() * 5) | 0];
  let view = fitToWindow(canvas);
  scope.on(window, "resize", () => { view = fitToWindow(canvas); });

  const wake = frameLoop(scope, null, (_now, dt) => {
    ctx.setTransform(view.density, 0, 0, view.density, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    const f = dt * 60;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vx *= Math.pow(p.drag, f);
      p.vy = p.vy * Math.pow(p.drag, f) + p.g * f;
      p.x += p.vx * f; p.y += p.vy * f; p.rot += p.vr * f;
      draw(ctx, p, clamp(p.life / p.fade, 0, 1));
    }
    ctx.globalAlpha = 1;
    return parts.length > 0;
  });

  const ring = (x: number, y: number, s = 90, life = 0.55, c = palette()[1]) => {
    parts.push({ kind: "ring", x, y, vx: 0, vy: 0, g: 0, drag: 1, s, rot: 0, vr: 0, life, fade: life, c });
    wake();
  };
  const trail = (x: number, y: number, speed: number) => {
    if (parts.length > 160) return;
    for (let i = speed > 40 ? 2 : 1; i > 0; i--)
      parts.push({ kind: "star", x: x + rand(-4, 4), y: y + rand(-4, 4), vx: rand(-0.6, 0.6), vy: rand(-0.8, 0.2), g: 0.03, drag: 0.97, s: rand(2.5, 6), rot: rand(0, 3), vr: rand(-0.08, 0.08), life: rand(0.5, 0.95), fade: 0.5, c: anyColour() });
    wake();
  };
  const confetti = (x: number, y: number) => {
    for (let i = 0; i < 110; i++) {
      const a = rand(-Math.PI, 0), speed = rand(5, 15);
      parts.push({ kind: "paper", x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 3, g: 0.26, drag: 0.985, s: rand(3, 6), rot: rand(0, 6), vr: rand(-0.3, 0.3), life: rand(1.6, 2.8), fade: 0.6, c: anyColour() });
    }
    ring(x, y, 150, 0.7, palette()[0]);
  };

  if (finePointer()) {
    let lastX = 0, lastY = 0, lastTime = 0;
    scope.on<PointerEvent>(window, "pointermove", (event) => {
      const now = performance.now(), distance = Math.hypot(event.clientX - lastX, event.clientY - lastY);
      if (distance <= 14 || now - lastTime <= 16) return;
      trail(event.clientX, event.clientY, distance);
      lastX = event.clientX; lastY = event.clientY; lastTime = now;
    }, { passive: true });
  }
  scope.on<PointerEvent>(window, "pointerdown", (event) => ring(event.clientX, event.clientY), { passive: true });
  // On the way down: the click itself already starts leaving the page.
  scope.on<MouseEvent>(document, "click", (event) => {
    const link = (event.target as Element).closest?.("[data-confetti]");
    if (!link) return;
    const box = link.getBoundingClientRect(), byKeyboard = event.detail === 0;
    confetti(byKeyboard ? box.left + box.width / 2 : event.clientX, byKeyboard ? box.top + box.height / 2 : event.clientY);
  }, { capture: true });
  return { ring };
}

function draw(ctx: CanvasRenderingContext2D, p: Particle, a: number) {
  ctx.globalAlpha = a;
  ctx.fillStyle = p.c;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  if (p.kind === "star") {
    const s = p.s * (0.5 + 0.5 * a), n = s * 0.3;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    for (const [x, y] of [[n, -n], [s, 0], [n, n], [0, s], [-n, n], [-s, 0], [-n, -n]]) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  } else if (p.kind === "ring") {
    ctx.globalAlpha = a * 0.7;
    ctx.strokeStyle = p.c;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, (1 - a) * p.s + 6, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.scale(1, Math.cos(p.rot * 2.3));
    ctx.fillRect(-p.s, -p.s * 0.55, p.s * 2, p.s * 1.1);
  }
  ctx.restore();
}
