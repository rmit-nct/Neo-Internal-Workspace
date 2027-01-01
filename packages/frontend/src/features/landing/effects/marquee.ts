import { $$, clamp, frameLoop, type Scope } from "./kit";

/** The band under the hero: it runs by itself, and speeds up and leans with the scroll. */
export function startMarquee(scope: Scope, root: HTMLElement) {
  const band = root.querySelector("#marquee");
  if (!band) return;
  const rows = $$(".marquee-row", band).map((row) => {
    const dir = Number(row.dataset.dir) || -1;
    return { row, dir, width: 0, x: 0, base: 70 * (Number(row.dataset.speed) || 1) };
  });
  const measure = () => {
    for (const row of rows) {
      const width = row.row.firstElementChild?.getBoundingClientRect().width || 1200;
      if (!row.width && row.dir > 0) row.x = -width;
      row.width = width;
    }
  };
  measure();
  // The language, the font and the window size all change the width of the words.
  const observer = new ResizeObserver(measure);
  for (const { row } of rows) if (row.firstElementChild) observer.observe(row.firstElementChild);
  scope.add(() => observer.disconnect());

  let before = scrollY, skew = 0, boost = 0;
  frameLoop(scope, band, (_now, dt) => {
    const speed = dt ? (scrollY - before) / dt : 0;
    before = scrollY;
    boost += (Math.abs(speed) * 0.4 - boost) * 0.1;
    skew += (clamp(-speed * 0.004, -12, 12) - skew) * 0.12;
    for (const row of rows) {
      row.x += row.dir * (row.base + boost) * dt;
      if (row.dir < 0 && row.x <= -row.width) row.x += row.width;
      else if (row.dir > 0 && row.x >= 0) row.x -= row.width;
      row.row.style.translate = `${row.x.toFixed(2)}px 0`;
      row.row.style.setProperty("--skew", `${skew.toFixed(2)}deg`);
    }
  });
}
