"use client";

import { useLandingEffects } from "../hooks/use-landing-effects";
import { useRegistration } from "../hooks/use-registration";

/** Everything the landing styles touch is inside this element. `className` "js" is what the source's scripts set. */
export function LandingRoot({ home = false, children }: { home?: boolean; children: React.ReactNode }) {
  const registration = useRegistration();
  const state = !registration ? "unknown" : registration.phase === "open" ? "open" : "closed";
  useLandingEffects(home, state);
  return (
    <div className="landing js" data-page={home ? "home" : "single"} data-registration={state}>
      {children}
    </div>
  );
}
