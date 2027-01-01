import type { CSSProperties } from "react";

/** The logo tile and the club's name, as in the header and the footer. */
export function Brand({ lazy = false }: { lazy?: boolean }) {
  return (
    <>
      <span className="logo-tile">
        <span className="mark" style={{ "--w": "34px" } as CSSProperties}>
          <img src="/brand/nct-logo-mark.png" alt="" width={256} height={256} loading={lazy ? "lazy" : undefined} />
        </span>
      </span>
      <span className="brand-text" translate="no">
        <span className="brand-name">NEO Culture Tech</span>
        <span className="brand-sub">Internal Workspace</span>
      </span>
    </>
  );
}
