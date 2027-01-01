import { cn } from "@/shared/lib/utils";

// public/brand/nct-logo-mark.png is design/landing-page/assets/nct-mark-256.png: a 256 x 256 copy of the
// official logo (official colours, same proportions). Like the original it has transparent padding:
// the mark spans about 23.7% to 76.3% across and 26.6% to 73.4% down. It is never edited, only clipped.
// The image is scaled and offset inside a box with the mark's own aspect ratio (1.126),
// which works in every browser (object-view-box does not yet).
// It sits on a pale plate because the file has thin white seams between its pieces.
export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-control bg-plate p-1.5", className)}>
      <span className="relative block aspect-[1.126] w-full overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- clipped by its wrapper, see above */}
        <img
          src="/brand/nct-logo-mark.png"
          alt=""
          width={256}
          height={256}
          aria-hidden
          className="absolute"
          style={{ width: "190%", maxWidth: "none", left: "-45%", top: "-56.9%" }}
        />
      </span>
    </span>
  );
}
