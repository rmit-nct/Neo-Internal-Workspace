// Three soft colour fields drifting slowly behind the whole workspace (SPEC-recruitment-desk.md, "Design decisions").
// Decorative, hidden from assistive technology, pointer-transparent. The motion is a CSS transform loop defined in the
// stylesheet and switched off under prefers-reduced-motion, where the fields stay as a still wash.
export function AnimatedBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <span className="drift-field drift-a" />
      <span className="drift-field drift-b" />
      <span className="drift-field drift-c" />
    </div>
  );
}
