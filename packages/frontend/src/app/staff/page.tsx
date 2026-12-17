"use client";
import { useState, type FormEvent } from "react";
import styles from "../apply/form.module.css";
type Role = { name: string; role: string; dept: string | null };
type Term = { id: string; starts: string; ends: string; opened: boolean };
export default function Staff() {
  const [staff, setStaff] = useState<Role>(),
    [term, setTerm] = useState<Term>(),
    [message, setMessage] = useState(""),
    [record, setRecord] = useState("");
  async function signIn() {
    try {
      const r = await fetch("/api/phase1/staff/me", { cache: "no-store" });
      if (!r.ok) throw Error("Sign in with your seeded account.");
      const t = await fetch("/api/phase1/semester");
      if (!t.ok) throw Error("Semester unavailable.");
      setStaff(await r.json());
      setTerm(await t.json());
      setMessage("");
    } catch (e) {
      setMessage(String(e));
    }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!term) return;
    try {
      const r = await fetch("/api/phase1/staff/semester", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(term),
      });
      const body = await r.json();
      if (!r.ok) throw Error(body.error);
      setTerm(body);
      setMessage("Semester settings saved.");
    } catch (e) {
      setMessage(String(e));
    }
  }
  return (
    <main className={styles.wrap}>
      <small>NEO CULTURE TECH · STAGING</small>
      <h1>Staff workspace</h1>
      {!staff ? (
        <button onClick={signIn}>Sign in</button>
      ) : (
        <>
          <p>
            {staff.name} · {staff.role} · {staff.dept || "All departments"}
          </p>
          {term && (
            <form onSubmit={save}>
              <fieldset>
                <legend>Semester {term.id}</legend>
                <label>
                  Start date
                  <input
                    type="date"
                    required
                    disabled={staff.role !== "admin"}
                    value={term.starts}
                    onChange={(e) =>
                      setTerm({ ...term, starts: e.target.value })
                    }
                  />
                </label>
                <label>
                  End date
                  <input
                    type="date"
                    required
                    disabled={staff.role !== "admin"}
                    value={term.ends}
                    onChange={(e) => setTerm({ ...term, ends: e.target.value })}
                  />
                </label>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    disabled={staff.role !== "admin"}
                    checked={term.opened}
                    onChange={(e) =>
                      setTerm({ ...term, opened: e.target.checked })
                    }
                  />
                  Registration open during these dates
                </label>
                {staff.role === "admin" && <button>Save semester</button>}
              </fieldset>
            </form>
          )}
          {staff.role !== "member" && (
            <fieldset>
              <legend>Application handoff</legend>
              <label>
                Application ID
                <input
                  value={record}
                  onChange={(e) => setRecord(e.target.value.trim())}
                />
              </label>
              {record && (
                <p>
                  <a
                    href={
                      "/api/phase1/staff/applications/" +
                      encodeURIComponent(record)
                    }
                  >
                    Open saved details
                  </a>
                  <br />
                  <a
                    href={
                      "/api/phase1/staff/applications/" +
                      encodeURIComponent(record) +
                      "/cv"
                    }
                  >
                    Download private CV
                  </a>
                </p>
              )}
            </fieldset>
          )}
        </>
      )}
      <p role="status">{message}</p>
    </main>
  );
}
