/** Fixed decorative layers behind the page. The two canvases and the cursor dot are empty until a script draws on them. */
export function Atmosphere() {
  return (
    <>
      <div className="page-bg" aria-hidden="true">
        <span className="grid-lines" />
      </div>
      <canvas className="dot-canvas" id="dot-canvas" aria-hidden="true" />
      <canvas className="fx-canvas" id="fx-canvas" aria-hidden="true" />
      <div className="cursor-dot" id="cursor-dot" aria-hidden="true" />
      <div className="aurora" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </>
  );
}
