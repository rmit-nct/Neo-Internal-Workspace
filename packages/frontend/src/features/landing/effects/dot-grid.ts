import { clamp, cssValue, fitToWindow, frameLoop, onThemeChange, type Pointer, type Scope } from "./kit";

const CELL = 64;
const STEP = 32;
const REACH = 190;

/** The dots behind the page: they grow and step aside near the pointer, and a press sends a ripple through them. */
export function startDotGrid(scope: Scope, root: HTMLElement, pointer: Pointer) {
  const canvas = root.querySelector<HTMLCanvasElement>("#dot-canvas");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;
  let ink = "", accent = "", yellow = "", view = fitToWindow(canvas), nearX = -9999, nearY = -9999, drawn = "";
  const ripples: { x: number; y: number; start: number }[] = [];
  const colours = () => {
    ink = cssValue(root, "--ink-soft"); accent = cssValue(root, "--accent"); yellow = cssValue(root, "--yellow");
    drawn = "";
  };
  colours();
  onThemeChange(scope, colours);
  scope.on(window, "resize", () => { view = fitToWindow(canvas); drawn = ""; });
  scope.on<PointerEvent>(window, "pointerdown", (event) => {
    ripples.push({ x: event.clientX, y: event.clientY, start: performance.now() });
  }, { passive: true });

  frameLoop(scope, null, (now) => {
    nearX += (pointer.x - nearX) * 0.2;
    nearY += (pointer.y - nearY) * 0.2;
    for (let i = ripples.length - 1; i >= 0; i--) if (now - ripples[i].start > 1500) ripples.splice(i, 1);
    const top = -(scrollY % CELL);
    // Nothing moved since the last frame: the picture is still right (the source redraws it anyway).
    const state = ripples.length ? "" : `${top}|${nearX.toFixed(1)}|${nearY.toFixed(1)}`;
    if (state && state === drawn) return;
    drawn = state;
    ctx.setTransform(view.density, 0, 0, view.density, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = ink;
    const lit: number[] = [];
    for (let y = top - CELL, row = 0; y < view.height + CELL; y += STEP, row++) {
      for (let x = 0, column = 0; x < view.width + CELL; x += STEP, column++) {
        const dx = x - nearX, dy = y - nearY, square = dx * dx + dy * dy;
        const boost = square < REACH * REACH ? 1 - Math.sqrt(square) / REACH : 0;
        let ring = 0;
        for (const ripple of ripples) {
          const age = now - ripple.start, away = Math.hypot(x - ripple.x, y - ripple.y);
          ring = Math.max(ring, Math.exp(-(((away - age * 0.62) / 46) ** 2)) * (1 - age / 1500));
        }
        if (boost > 0.02 || ring > 0.04) lit.push(x, y, boost, ring, dx, dy);
        else {
          const s = row % 2 === 0 && column % 2 === 0 ? 2.6 : 1.7;
          ctx.fillRect(x - s / 2, y - s / 2, s, s);
        }
      }
    }
    for (let i = 0; i < lit.length; i += 6) {
      const [x, y, boost, ring, dx, dy] = lit.slice(i, i + 6);
      const distance = Math.hypot(dx, dy) || 1, push = boost * boost * 14;
      ctx.globalAlpha = clamp(0.34 + boost * 0.5 + ring * 0.6, 0, 0.95);
      ctx.fillStyle = ring > boost ? yellow : accent;
      ctx.beginPath();
      ctx.arc(x + (dx / distance) * push, y + (dy / distance) * push, 1.4 + boost * 2.6 + ring * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}
