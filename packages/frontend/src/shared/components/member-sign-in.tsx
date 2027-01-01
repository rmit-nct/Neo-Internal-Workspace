"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/shared/ui/button";
import { EntryPanel } from "./entry-panel";
import { EmailCodeInput } from "./email-code-input";
import { Input } from "@/shared/ui/input";

export function MemberSignIn({ onSignedIn }: { onSignedIn?: () => void } = {}) {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");
  useEffect(() => {
    const marker = sessionStorage.getItem("niw.auth.notice");
    if (marker === "signedOut" || marker === "signedIn") {
      setNotice(marker === "signedOut" ? "signedOut" : "signInAgain");
      sessionStorage.removeItem("niw.auth.notice");
    }
  }, []);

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
      else if (sent) {
        sessionStorage.setItem("niw.auth.notice", "signedIn");
        if (onSignedIn) onSignedIn();
        else window.location.reload();
      }
      else setSent(true);
    } catch { setError(t("error")); }
    finally { setBusy(false); }
  }
  return <section className="mx-auto grid w-[min(94%,62rem)] overflow-hidden rounded-box border bg-card shadow-raised md:grid-cols-2">
    <EntryPanel title={t("title")}><p>{t("intro")}</p></EntryPanel>
    <form onSubmit={submit} aria-busy={busy} className="grid content-center gap-5 p-5 sm:p-9">
    {notice && <p role="status" className="border-s-2 border-link ps-3">{t(notice)}</p>}
    <h2 className="text-xl font-bold">{t(sent ? "verifyTitle" : "startTitle")}</h2>
    <label className="grid gap-2 font-medium">{t("email")}<Input required type="email" name="email" placeholder="s1234567@rmit.edu.vn" className="h-12" autoComplete="email" value={email}
      disabled={sent || busy} onChange={e => setEmail(e.target.value)} /></label>
    {sent && <label className="grid gap-2 font-medium">{t("code")}<EmailCodeInput name="code" maxLength={10} value={code} onChange={e => setCode(e.target.value)} /></label>}
    {error && <p role="alert" className="rounded-control border border-destructive p-3 text-sm">{error}</p>}
    <Button className="min-h-11" disabled={busy} type="submit">{t(busy ? "working" : sent ? "verify" : "send")}</Button>
    {sent && <Button className="min-h-11" disabled={busy} type="button" variant="outline" onClick={() => {
      setCode(""); setSent(false); setError("");
    }}>{t("again")}</Button>}
  </form></section>;
}
