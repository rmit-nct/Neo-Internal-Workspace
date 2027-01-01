import { gsap, WIDE } from "./gsap";
import { $$, headerHeight } from "./kit";
import type { ScrollTo } from "./smooth-scroll";

/** "How it works": the section stands still while four steps follow each other. A plain list on phones. */
export function startHowSteps(root: HTMLElement, scrollTo: ScrollTo) {
  const section = root.querySelector<HTMLElement>("#how-it-works");
  const pin = section?.querySelector<HTMLElement>(".how-pin");
  const rail = section?.querySelector<HTMLElement>(".rail");
  if (!section || !pin || !rail) return;
  gsap.matchMedia().add(WIDE, () => {
    const panels = $$(".how-panel", section), steps = $$("li", rail);
    section.classList.add("how--pinned");
    gsap.set(panels, { opacity: 0 });
    gsap.set(panels[0], { opacity: 1 });
    const show = (current: number) => steps.forEach((step, i) => {
      step.classList.toggle("is-active", i === current);
      step.classList.toggle("is-done", i < current);
      const button = step.querySelector("button");
      if (i === current) button?.setAttribute("aria-current", "step");
      else button?.removeAttribute("aria-current");
    });
    show(0);
    const timeline = gsap.timeline({
      defaults: { ease: "none" },
      onUpdate: () => show(Math.min(3, Math.round(timeline.time()))),
      scrollTrigger: {
        trigger: pin, start: `top top+=${headerHeight(root) + 8}`, end: () => `+=${Math.round(innerHeight * 3.4)}`,
        pin: true, refreshPriority: 2, scrub: 1, anticipatePin: 1, invalidateOnRefresh: true,
      },
    });
    for (let i = 1; i < panels.length; i++)
      timeline
        .to(panels[i - 1], { opacity: 0, y: -24, duration: 0.5 }, i - 0.5)
        .fromTo(panels[i], { opacity: 0, y: 32 }, { opacity: 1, y: 0, duration: 0.5 }, i - 0.5);
    timeline.to({}, { duration: 0.4 });
    const jump = (event: MouseEvent) => {
      const button = (event.target as Element).closest<HTMLElement>(".rail-btn");
      const trigger = timeline.scrollTrigger;
      if (!button || !trigger) return;
      scrollTo(trigger.start + (trigger.end - trigger.start) * (Number(button.dataset.step) / timeline.duration()), 1.3);
    };
    rail.addEventListener("click", jump);
    return () => {
      rail.removeEventListener("click", jump);
      section.classList.remove("how--pinned");
      steps.forEach((step) => {
        step.classList.remove("is-active", "is-done");
        step.querySelector("button")?.removeAttribute("aria-current");
      });
    };
  });
}
