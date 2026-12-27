"use client";
import { useState, type FormEvent } from "react";
import styles from "./form.module.css";
import { RegistrationGate } from "./registration-gate";
const positions = {
  technology: "Tech · Technology",
  hr: "HR · Human Resources",
  contentWriter: "Marcom · Content Writer",
  contentCreator: "Marcom · Content Creator",
  graphicDesigner: "Marcom · Graphic Designer",
  videoEditor: "Marcom · Video Editor",
};
export default function Apply() {
  return (
    <RegistrationGate>
      <ApplyForm />
    </RegistrationGate>
  );
}
function ApplyForm() {
  const [email, setEmail] = useState(""),
    [sent, setSent] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [id, setId] = useState("");
  const [first, setFirst] = useState("technology"),
    [second, setSecond] = useState("");
  async function sendCode() {
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/phase1/codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!r.ok) throw Error((await r.json()).error);
      setSent(email);
      setMessage("Check your RMIT inbox. The code expires in 10 minutes.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not send email.");
    } finally {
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
      <form onSubmit={submit}>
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
          <button type="button" onClick={sendCode} disabled={busy || !email}>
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
        <button disabled={busy || sent !== email || !sent}>
          Submit application
        </button>
      </form>
    </main>
  );
}
