// The parts of the page that the header, the dots and the command menu jump to. `label` is a key under "landing".
export const NAV_SECTIONS = [
  { id: "departments", label: "nav.departments" },
  { id: "how-it-works", label: "nav.how" },
  { id: "before-you-apply", label: "nav.prepare" },
  { id: "faq", label: "nav.faq" },
] as const;

export const DOT_SECTIONS = [
  { id: "top", label: "dots.top" },
  { id: "departments", label: "nav.departments" },
  { id: "how-it-works", label: "nav.how" },
  { id: "tech-semester", label: "sem.title" },
  { id: "before-you-apply", label: "prep.title" },
  { id: "for-members", label: "nav.members" },
  { id: "faq", label: "nav.faq" },
] as const;
