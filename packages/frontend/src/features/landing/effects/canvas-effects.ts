import { startBannerShader } from "./banner-shader";
import { startButtonFill } from "./button-fill";
import { startIconNudge } from "./icon-nudge";
import { startDotGrid } from "./dot-grid";
import { startAll, trackPointer, type Scope } from "./kit";
import { startMarquee } from "./marquee";
import { startParticleLogo, type ParticleLogo } from "./particle-logo";
import { startSparkles, type Sparkles } from "./sparkles";

/** The effects that need no library, so they also run when one fails to load. */
export function startCanvasEffects(scope: Scope, root: HTMLElement) {
  const pointer = trackPointer(scope);
  let sparkles: Sparkles = { ring() {} };
  let logo: ParticleLogo = { assemble() {} };
  startAll([
    () => { sparkles = startSparkles(scope, root); },
    () => startDotGrid(scope, root, pointer),
    () => { logo = startParticleLogo(scope, root, pointer); },
    () => startMarquee(scope, root),
    () => startBannerShader(scope, root),
    () => startButtonFill(scope, root),
    () => startIconNudge(scope, root),
  ]);
  return { pointer, sparkles, logo };
}
export type CanvasEffects = ReturnType<typeof startCanvasEffects>;
