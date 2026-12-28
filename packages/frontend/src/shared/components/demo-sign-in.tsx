"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { apiGet, apiPost } from "@/shared/lib/api";
import { Button } from "@/shared/ui/button";

const optionsSchema = z.object({ demo: z.array(z.enum(["admin", "tech", "hr", "marcom"])) });
export type DemoRole = z.output<typeof optionsSchema>["demo"][number];

/** The demo accounts the server offers. Empty with the normal sign-in, and when the server does not answer. */
export const getDemoRoles = () => apiGet("/sign-in-options", optionsSchema).then(({ demo }) => demo, (): DemoRole[] => []);

/** Choose a role instead of an email code. Only a local run without real settings offers this (config/demo.mjs). */
export function DemoSignIn({ roles, onSignedIn }: { roles: DemoRole[]; onSignedIn: () => void }) {
  const t = useTranslations("auth");
  const shell = useTranslations("shell");
  const department = useTranslations("department");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function choose(role: DemoRole) {
    setBusy(true);
    setFailed(false);
    try {
      await apiPost("/auth/demo", { as: role }, z.unknown());
      onSignedIn();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="demo-sign-in" className="mx-auto grid w-[calc(100%-2rem)] max-w-md gap-4 rounded-box border bg-card p-6 text-card-foreground">
      <h1 id="demo-sign-in" className="text-2xl font-bold">{t("demoTitle")}</h1>
      <p>{t("demoHint")}</p>
      {failed && <p role="alert">{t("error")}</p>}
      {roles.map((role) => (
        <Button key={role} type="button" disabled={busy} variant={role === "admin" ? "default" : "outline"} onClick={() => void choose(role)}>
          {role === "admin" ? shell("roleAdmin") : shell("roleManager", { department: department(role) })}
        </Button>
      ))}
    </section>
  );
}
