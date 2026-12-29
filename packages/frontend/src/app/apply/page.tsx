"use client";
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
  const [email, setEmail] = useState(""),
    [sent, setSent] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [id, setId] = useState("");
  const [first, setFirst] = useState("technology"),
    [second, setSecond] = useState("");
  const [availability, setAvailability] = useState("Checking registration availability…");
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
        setAvailability(term.accepting ? "" : "Registration is closed.");
        const edge = Date.parse(term.accepting ? term.closes_at : term.opens_at) - Date.now();
        if (edge > 0) delay = Math.min(delay, edge + 10);
      } catch {
        if (controller.signal.aborted) return;
        setAvailability("Registration availability could not be checked.");
      }
      timer = setTimeout(refresh, delay);
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, []);
  useEffect(() => {
    if (id || availability || !scriptReady || !siteKey || !widgetNode.current || !window.turnstile) return;
    const widget = window.turnstile;
    widgetId.current = widget.render(widgetNode.current, {
      sitekey: siteKey, action: "registration", size: "flexible",
      callback: setBotToken, "expired-callback": () => setBotToken(""),
      "error-callback": () => { setBotToken(""); setMessage("Bot verification is unavailable."); },
    });
    return () => {
      if (widgetId.current !== null) widget.remove(widgetId.current);
      widgetId.current = null;
      setBotToken("");
    };
  }, [availability, id, scriptReady, siteKey]);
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
      setMessage("Check your RMIT inbox. The code expires in 10 minutes.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not send email.");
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
        e instanceof Error ? e.message : "Could not submit application.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (id)
    return (
      <main className={styles.wrap}>
        <small>NEO CULTURE TECH</small>
        <h1>Application received</h1>
        <p>
          Pending review · We verified your student email. Save your application
          ID.
        </p>
        <code>{id}</code>
      </main>
    );
  return (
    <main className={styles.wrap}>
      <small>NEO CULTURE TECH · RECRUITMENT</small>
      <h1>Apply to NCT</h1>
      <p>Use your RMIT student email and attach a PDF copy of your CV.</p>
      {availability && <p role="status">{availability}</p>}
      {siteKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setScriptReady(true)} onError={() => setMessage("Bot verification is unavailable.")} />}
      <form onSubmit={submit} hidden={Boolean(availability)}>
        <fieldset>
          <legend>Student details</legend>
          <label>
            Full name
            <input
              name="fullName"
              required
              maxLength={160}
              autoComplete="name"
            />
          </label>
          <label>
            RMIT student email
            <input
              name="email"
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
            Date of birth
            <input name="dateOfBirth" type="date" required />
          </label>
          <label>
            Phone
            <input name="phone" type="tel" required />
          </label>
          <label>
            School
            <select name="school">
              {["SSET", "SCD", "TBS"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Major
            <input name="major" required />
          </label>
          <label>
            Current semester number
            <input type="number" min="1" max="29" name="semester" required />
          </label>
          <label>
            Facebook profile
            <input type="url" name="facebook" required maxLength={2000} />
          </label>
        </fieldset>
        <fieldset>
          <legend>Position choices</legend>
          <label>
            First choice
            <select
              name="choice1"
              value={first}
              onChange={(e) => {
                setFirst(e.target.value);
                if (second === e.target.value) setSecond("");
              }}
            >
              {Object.entries(positions).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label>
            Second choice (optional)
            <select
              name="choice2"
              value={second}
              onChange={(e) => setSecond(e.target.value)}
            >
              <option value="">No second choice</option>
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
            Why would you like to join?
            <textarea required name="motivation" maxLength={2000} />
          </label>
          <label>
            What do you hope to learn?
            <textarea required name="expectations" maxLength={2000} />
          </label>
          <label>
            Questions for the club
            <textarea name="questions" maxLength={2000} required />
          </label>
          <label>
            Portfolio URL{" "}
            {[first, second].includes("graphicDesigner")
              ? "(required for Graphic Designer)"
              : "(optional)"}
            <input
              name="portfolioUrl"
              type="url"
              required={[first, second].includes("graphicDesigner")}
            />
          </label>
          <label>
            CV · PDF up to 10 MB
            <input
              name="cv"
              type="file"
              accept=".pdf,application/pdf"
              required
            />
          </label>
        </fieldset>
        <fieldset>
          <legend>Verify and submit</legend>
          <label className={styles.check}>
            <input type="checkbox" name="consent" value="yes" required />I agree
            to NCT processing my details for recruitment.
          </label>
          <div ref={widgetNode} className={styles.botCheck} />
          {!siteKey && <p role="status">Bot verification is unavailable.</p>}
          <button type="button" onClick={sendCode} disabled={busy || !email || !botToken || Boolean(availability)}>
            {sent ? "Resend code" : "Send email code"}
          </button>
          <label>
            Email verification code
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
            />
          </label>
        </fieldset>
        <p role="status">{message}</p>
        <button disabled={busy || Boolean(availability) || sent !== email || !sent}>
          Submit application
        </button>
      </form>
    </main>
  );
}
