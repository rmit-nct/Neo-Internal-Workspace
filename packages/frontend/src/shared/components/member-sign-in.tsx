"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { DemoSignIn, getDemoRoles, type DemoRole } from "./demo-sign-in";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

/** `onSignedIn` runs after the code is accepted. Without it the page reloads and shows its own content. */
export function MemberSignIn({ onSignedIn }: { onSignedIn?: () => void } = {}) {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [demoRoles, setDemoRoles] = useState<DemoRole[]>([]);
  useEffect(() => void getDemoRoles().then(setDemoRoles), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/phase1/auth/" + (sent ? "verify" : "otp"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sent ? { email, code } : { email }),
      });
      if (!response.ok) setError(t(response.status === 429 ? "limited" : "error"));
      else if (sent) { if (onSignedIn) onSignedIn(); else window.location.reload(); }
      else setSent(true);
    } catch { setError(t("error")); }
    finally { setBusy(false); }
  }
  // Each role has its own first page, and /admin leads to it.
  if (demoRoles.length > 0)
    return <DemoSignIn roles={demoRoles} onSignedIn={onSignedIn ?? (() => window.location.assign("/admin"))} />;

  return <form onSubmit={submit} className="mx-auto grid w-[calc(100%-2rem)] max-w-md gap-4 rounded-box border bg-card p-6 text-card-foreground">
    <h1 className="text-2xl font-bold">{t("title")}</h1>
    <label>{t("email")}<Input required type="email" autoComplete="email" value={email}
      disabled={sent || busy} onChange={e => setEmail(e.target.value)} /></label>
    {sent && <label>{t("code")}<Input required inputMode="numeric" autoComplete="one-time-code"
      pattern="[0-9]{6,10}" value={code} onChange={e => setCode(e.target.value)} /></label>}
    {error && <p role="alert">{error}</p>}
    <Button disabled={busy} type="submit">{t(sent ? "verify" : "send")}</Button>
    {sent && <Button disabled={busy} type="button" variant="outline" onClick={() => {
      setCode(""); setSent(false); setError("");
    }}>{t("again")}</Button>}
  </form>;
}
