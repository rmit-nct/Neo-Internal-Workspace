import { gsap, ScrollTrigger } from "./gsap";
import { $$, type Scope } from "./kit";

/** Two lines of words in opposite directions. Scrolling sets their speed, their direction and how far they lean. */
export function startMovingWords(scope: Scope, root: HTMLElement) {
  const band = root.querySelector("#velocity");
  if (!band) return;
  const rows = $$(".vm-row", band), x = [0, 0];
  let widths = [0, 0], speed = 0, skew = 0, direction = 1, visible = false;
  const measure = () => { widths = rows.map((row) => (row.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0); };
  const observer = new ResizeObserver(measure); // language, font and window size
  rows.forEach((row) => row.firstElementChild && observer.observe(row.firstElementChild));
  ScrollTrigger.create({
    trigger: band, start: "top bottom", end: "bottom top",
    onToggle: (self) => { visible = self.isActive; },
    onUpdate: (self) => { speed = self.getVelocity(); if (speed) direction = speed > 0 ? 1 : -1; },
  });
  const tick = () => {
    if (!visible) return;
    const boost = Math.min(7, Math.abs(speed) / 380);
    rows.forEach((row, i) => {
      if (!widths[i]) return;
      x[i] += (i ? 1 : -1) * direction * (0.8 + boost * 1.7);
      if (x[i] <= -widths[i]) x[i] += widths[i];
      else if (x[i] > 0) x[i] -= widths[i];
      gsap.set(row, { x: x[i], skewX: i ? -skew : skew });
    });
    skew += (gsap.utils.clamp(-14, 14, -speed / 150) - skew) * 0.12;
    speed *= 0.9;
  };
  gsap.ticker.add(tick);
  scope.add(() => { gsap.ticker.remove(tick); observer.disconnect(); });
}
