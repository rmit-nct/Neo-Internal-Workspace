import { gsap, WIDE } from "./gsap";
import { $$, headerHeight } from "./kit";

const two = (value: number) => String(value).padStart(2, "0");

/** "A semester in Tech": the section stands still while its cards travel sideways along a line that draws itself. */
export function startSemester(root: HTMLElement) {
  const section = root.querySelector<HTMLElement>("#tech-semester");
  if (!section) return;
  const find = <T extends Element = HTMLElement>(selector: string) => section.querySelector<T>(selector)!;
  gsap.matchMedia().add(WIDE, () => {
    const pin = find(".sem-pin"), track = find(".sem-track"), grid = find(".sem-grid"), svg = find<SVGSVGElement>(".sem-svg");
    const view = find(".sem-viewport"), counter = find("#sem-now"), comet = find<SVGElement>(".sem-comet"), nodes = find<SVGGElement>(".sem-nodes");
    const line = find<SVGPathElement>(".sem-line"), drawn = find<SVGPathElement>(".sem-line-on"), tiles = $$(".sem-tile", grid);
    section.classList.add("sem--h");
    const numbers = tiles.map((tile, i) => {
      const number = document.createElement("span");
      number.className = "sem-no";
      number.setAttribute("aria-hidden", "true");
      number.textContent = two(i + 1);
      tile.append(number);
      return number;
    });
    let centres: number[] = [], distance = 0, length = 0;
    const build = () => {
      const width = track.scrollWidth, y = grid.offsetTop + grid.offsetHeight + 38;
      svg.setAttribute("viewBox", `0 0 ${width} ${track.offsetHeight}`);
      centres = tiles.map((tile) => tile.offsetLeft + tile.offsetWidth / 2);
      const stops = centres.map((x, i) => [x, y + (i % 2 ? -12 : 12)]);
      const points = [[tiles[0].offsetLeft, y], ...stops, [width - innerWidth * 0.12, y]];
      let d = `M ${points[0].join(" ")}`;
      for (let i = 1; i < points.length; i++) {
        const [ax, ay] = points[i - 1], [bx, by] = points[i], half = (bx - ax) / 2;
        d += ` C ${ax + half} ${ay}, ${bx - half} ${by}, ${bx} ${by}`;
      }
      line.setAttribute("d", d);
      drawn.setAttribute("d", d);
      length = line.getTotalLength();
      nodes.replaceChildren(...stops.map(([x, cy]) => {
        const node = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        for (const [name, value] of Object.entries({ cx: x, cy, r: 9 })) node.setAttribute(name, String(value));
        return node;
      }));
      distance = Math.max(0, width - innerWidth);
    };
    build();
    const timeline = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: pin, start: `top top+=${headerHeight(root) + 10}`, end: () => `+=${Math.round(distance + innerHeight * 0.5)}`,
        pin: true, refreshPriority: 1, scrub: 0.9, anticipatePin: 1, invalidateOnRefresh: true, onRefreshInit: build,
        onUpdate: ({ progress }) => {
          const x = line.getPointAtLength(progress * length).x;
          const passed = centres.filter((centre) => x >= centre - 4).length;
          [...nodes.children].forEach((node, i) => node.classList.toggle("is-on", i < passed));
          counter.textContent = two(Math.max(1, passed));
        },
      },
    });
    timeline
      .to(track, { x: () => -distance }, 0)
      .fromTo(drawn, { drawSVG: "0%" }, { drawSVG: "100%" }, 0)
      .to(comet, { motionPath: { path: line, align: line, alignOrigin: [0.5, 0.5], start: 0, end: 1 } }, 0);
    // The browser's own find scrolls the cut-off frame sideways: give that distance to the page instead.
    const straighten = () => {
      const trigger = timeline.scrollTrigger, aside = view.scrollLeft;
      if (!aside || !trigger || !distance) return;
      view.scrollLeft = 0;
      const progress = Math.min(1, trigger.progress + aside / distance);
      window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * progress, behavior: "instant" });
    };
    view.addEventListener("scroll", straighten);
    return () => {
      view.removeEventListener("scroll", straighten);
      section.classList.remove("sem--h");
      numbers.forEach((number) => number.remove());
      nodes.replaceChildren();
      counter.textContent = "01";
      gsap.set([track, comet], { clearProps: "all" });
    };
  });
}
