"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { getRegistration, type Registration } from "@/shared/lib/registration";

// null = not known: still loading, or the request failed. The page then says neither "open" nor "closed".
const RegistrationContext = createContext<Registration | null>(null);
export const useRegistration = () => useContext(RegistrationContext);

export function RegistrationProvider({ children }: { children: React.ReactNode }) {
  const [registration, setRegistration] = useState<Registration | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const next = await getRegistration(controller.signal);
        if (!controller.signal.aborted) setRegistration(next);
      } catch {
        if (!controller.signal.aborted) setRegistration(null);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 15000);
      }
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, []);
  return <RegistrationContext value={registration}>{children}</RegistrationContext>;
}
