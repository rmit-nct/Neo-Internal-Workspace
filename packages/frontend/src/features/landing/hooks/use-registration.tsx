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
    getRegistration(controller.signal).then(setRegistration, () => {}); // unknown stays neutral, the link to the form works
    return () => controller.abort();
  }, []);
  return <RegistrationContext value={registration}>{children}</RegistrationContext>;
}
