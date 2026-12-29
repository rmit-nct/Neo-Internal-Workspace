"use client";
import { Button } from "@/shared/ui/button";
import { useTranslations } from "next-intl";
import { EntryPanel } from "@/shared/components/entry-panel";
import { EmailCodeInput } from "@/shared/components/email-code-input";
import { LanguageSwitch } from "@/shared/components/language-switch";
import { ThemeSwitch } from "@/shared/components/theme-switch";
import Script from "next/script";
import { useEffect, useRef, useState, type FormEvent } from "react";
import styles from "./form.module.css";
const positions = {
  technology: "Tech · Technology",
  hr: "HR · Human Resources",
  contentWriter: "Marcom · Content Writer",
  contentCreator: "Marcom · Content Creator",
  graphicDesigner: "Marcom · Graphic Designer",
  videoEditor: "Marcom · Video Editor",
};
type Widget = {
  render(node: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
};
declare global { interface Window { turnstile?: Widget } }
export default function Apply() {
  const t = useTranslations("apply");
  const [email, setEmail] = useState(""),
    [sent, setSent] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [id, setId] = useState("");
  const [first, setFirst] = useState("technology"),
    [second, setSecond] = useState("");
  const [availability, setAvailability] = useState(t("checking"));
  const [section, setSection] = useState("details");
  const [filename, setFilename] = useState("");
  const sections = ["details", "choices", "verify"] as const;
  const [botToken, setBotToken] = useState("");
  const [scriptReady, setScriptReady] = useState(false);
  const widgetNode = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      let delay = 15000;
      try {
        const response = await fetch("/api/phase1/semester", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw Error();
        const term = await response.json();
        if (controller.signal.aborted) return;
        setAvailability(term.accepting ? "" : t("closed"));
        const edge = Date.parse(term.accepting ? term.closes_at : term.opens_at) - Date.now();
        if (edge > 0) delay = Math.min(delay, edge + 10);
      } catch {
        if (controller.signal.aborted) return;
        setAvailability(t("unavailable"));
      }
      timer = setTimeout(refresh, delay);
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [t]);
  useEffect(() => {
    if (id || availability || !scriptReady || !siteKey || !widgetNode.current || !window.turnstile) return;
    const widget = window.turnstile;
    widgetId.current = widget.render(widgetNode.current, {
      sitekey: siteKey, action: "registration", size: window.matchMedia("(max-width: 400px)").matches ? "compact" : "flexible",
      callback: setBotToken, "expired-callback": () => setBotToken(""),
      "error-callback": () => { setBotToken(""); setMessage(t("bot")); },
    });
    return () => {
      if (widgetId.current !== null) widget.remove(widgetId.current);
      widgetId.current = null;
      setBotToken("");
    };
  }, [availability, id, scriptReady, siteKey, t]);
  async function sendCode() {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/phase1/codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, botToken }),
      });
      if (!r.ok) throw Error((await r.json()).error);
      setSent(email);
      setMessage(t("sent"));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : t("sendError"));
    } finally {
      setBotToken("");
      if (widgetId.current !== null) window.turnstile?.reset(widgetId.current);
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/phase1/applications", {
        method: "POST",
        body: data,
      });
      const result = await r.json();
      if (!r.ok) throw Error(result.error);
      setId(result.id);
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : t("submitError"),
      );
    } finally {
      setBusy(false);
    }
  }
  if (id)
    return (
      <main className={styles.wrap}>
        <EntryPanel title={t("received")}><p>{t("receipt")}</p></EntryPanel>
        <h2 className={styles.receiptLabel}>{t("applicationId")}</h2>
        <code>{id}</code>
      </main>
    );
  return (
    <main className={styles.wrap}>
      <div className={styles.tools}><span>{t("recruitment")}</span><LanguageSwitch /><ThemeSwitch /></div>
      <div className={styles.layout}>
      <aside className={styles.guide}>
        <EntryPanel title={t("title")}><p>{t("intro")}</p></EntryPanel>
        {!availability && <nav aria-label={t("sections")} className={styles.index}>
          {sections.map((key, i) => <a key={key} href={`#${key}`} aria-current={section === key ? "location" : undefined}
            onClick={() => setSection(key)}><span>0{i + 1}</span>{t(key)}</a>)}
        </nav>}
      </aside>
      <div className={styles.sheet}>
      {availability && <div role="status" className={styles.notice}>{availability}</div>}
      {siteKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setScriptReady(true)} onError={() => setMessage(t("bot"))} />}
      <form onSubmit={submit} hidden={Boolean(availability)}>
        <fieldset id="details" onFocusCapture={() => setSection("details")}>
          <legend><span>01</span>{t("details")}</legend>
          <label>
            {t("name")}
            <input
              name="fullName"
              required
              maxLength={160}
              autoComplete="name"
            />
          </label>
          <label>
            {t("email")}
            <input
              name="email" autoComplete="email"
              type="email"
              required
              placeholder="s1234567@rmit.edu.vn"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setSent("");
              }}
            />
          </label>
          <label>
            {t("dob")}
            <input name="dateOfBirth" autoComplete="bday" type="date" required />
          </label>
          <label>
            {t("phone")}
            <input name="phone" autoComplete="tel" type="tel" required />
          </label>
          <label>
            {t("school")}
            <select name="school">
              {["SSET", "SCD", "TBS"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            {t("major")}
            <input name="major" required />
          </label>
          <label>
            {t("semester")}
            <input type="number" min="1" max="29" name="semester" required />
          </label>
          <label>
            {t("facebook")}
            <input type="url" name="facebook" required maxLength={2000} />
          </label>
        </fieldset>
        <fieldset id="choices" onFocusCapture={() => setSection("choices")}>
          <legend><span>02</span>{t("choices")}</legend>
          <div role="radiogroup" aria-labelledby="first-choice" className={styles.roles}>
            <p id="first-choice">{t("first")}</p>
            {Object.entries(positions).map(([value, label]) => <label key={value}>
              <input type="radio" name="choice1" value={value} checked={first === value}
                onChange={() => { setFirst(value); if (second === value) setSecond(""); }} />
              <span>{label.split(" · ")[0]}</span><strong>{label.split(" · ")[1]}</strong>
            </label>)}
          </div>
          <label>
            {t("second")}
            <select
              name="choice2"
              value={second}
              onChange={(e) => setSecond(e.target.value)}
            >
              <option value="">{t("none")}</option>
              {Object.entries(positions)
                .filter(([v]) => v !== first)
                .map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
            </select>
          </label>
          <label>
            {t("motivation")}
            <textarea required name="motivation" maxLength={2000} />
          </label>
          <label>
            {t("expectations")}
            <textarea required name="expectations" maxLength={2000} />
          </label>
          <label>
            {t("questions")}
            <textarea name="questions" maxLength={2000} required />
          </label>
          <label>
            {t("portfolio")}{" "}
            {[first, second].includes("graphicDesigner")
              ? t("required")
              : t("optional")}
            <input
              name="portfolioUrl"
              type="url"
              required={[first, second].includes("graphicDesigner")}
            />
          </label>
          <label>
            {t("cv")}
            <span className={styles.drop}>{filename || t("drop")}
            <input
              name="cv" onChange={e => setFilename(e.target.files?.[0]?.name || "")}
              type="file"
              accept=".pdf,application/pdf"
              required
            /></span>
          </label>
        </fieldset>
        <fieldset id="verify" onFocusCapture={() => setSection("verify")}>
          <legend><span>03</span>{t("verify")}</legend>
          <label className={styles.check}>
            <input type="checkbox" name="consent" value="yes" required />{t("consent")}
          </label>
          <div ref={widgetNode} className={styles.botCheck} />
          {!siteKey && <p role="status">{t("bot")}</p>}
          <Button type="button" onClick={sendCode} disabled={busy || !email || !botToken || Boolean(availability)}>
            {sent ? t("resend") : t("send")}
          </Button>
          <label>
            {t("code")}
            <EmailCodeInput name="code" />
          </label>
        </fieldset>
        <p role="status">{message}</p>
        <Button aria-busy={busy} disabled={busy || Boolean(availability) || sent !== email || !sent}>
          {busy ? t("working") : t("submit")}
        </Button>
      </form>
      </div></div>
    </main>
  );
}
