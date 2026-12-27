// Without scripts nothing can open a strip or a question, so everything is shown (from the source file).
export const NO_SCRIPT_CSS = `
.landing.js .strip-body { visibility: visible; opacity: 1; width: auto; }
.landing.js .strips { display: grid; height: auto; }
.landing.js .strip-photo { position: relative; aspect-ratio: 16 / 7; }
.landing.js .strip-panel { position: static; transform: none; }
.landing.js .faq-a { opacity: 1; visibility: visible; transform: none; grid-column: 1; grid-row: auto; margin-bottom: 1rem; }
`;
