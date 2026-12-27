"use client";

import { useState } from "react";
import { ApiError } from "@/shared/lib/api";
import {
  fieldsNamedIn, refusalCode, sectionOf, sections, type Errors, type FieldError, type SectionName, type Values,
} from "../models/settings-form";
import type { Semester } from "../models/semester";
import { saveSemester } from "../services/admin-service";

/** The one message under a section's fields: saved, or why not. */
export type SectionMessage =
  | { code: "saved" | "locked" | "refused" | "failed" | "signin" | "forbidden" | "rateLimited" }
  | { code: "checkFields"; count: number }
  | { code: "otherSection"; section: SectionName };

export const fieldId = (section: SectionName, field: string) => `${section}-${field}`;

function focusField(section: SectionName, field: string, error?: FieldError) {
  const id = fieldId(section, field) + (error?.code === "timeMissing" ? "-time" : "");
  document.getElementById(id)?.focus();
}

/**
 * One section of the settings page: what is typed, what is wrong, and saving it. Sections know nothing about each
 * other, so a mistake in one never blocks another.
 */
export function useSectionForm(
  name: SectionName,
  semester: Semester,
  page: {
    /** The server saved the change and answered with the whole semester. */
    onSaved: (semester: Semester) => void;
    /** The server refused the change, so what the page shows may be old. */
    onRefused: (status: number, namedFields: string[]) => void;
  },
) {
  const section = sections[name];
  const saved = section.read(semester);
  const [draft, setDraft] = useState<Values>({}); // only the fields the person touched
  const [left, setLeft] = useState<string[]>([]); // fields that were left at least once
  const [triedToSave, setTriedToSave] = useState(false);
  const [refused, setRefused] = useState<Errors>({}); // fields the server named
  const [message, setMessage] = useState<SectionMessage | null>(null);
  const [saving, setSaving] = useState(false);
  const [discards, setDiscards] = useState(0); // a new number makes the page draw the fields again, empty of half-typed dates

  const values: Values = { ...saved, ...draft };
  const changed = Object.keys(draft).filter((key) => draft[key] !== saved[key]);
  const wrong = section.check(values, semester);
  const found: Errors = { ...refused, ...wrong };
  // An error appears once its field was left, or after pressing Save. Then it follows what is typed.
  const errors: Errors = Object.fromEntries(
    Object.entries(found).filter(([key]) => triedToSave || (changed.length > 0 && left.includes(key))),
  );

  function change(field: string, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setRefused({});
    setMessage(null);
  }

  function leave(field: string) {
    setLeft((current) => (current.includes(field) ? current : [...current, field]));
  }

  function discard() {
    setDiscards((n) => n + 1);
    setDraft({});
    setLeft([]);
    setTriedToSave(false);
    setRefused({});
    setMessage(null);
  }

  async function save() {
    if (saving) return;
    setTriedToSave(true);
    setRefused({}); // the server may accept the same value now
    const wrongFields = Object.keys(values).filter((key) => wrong[key]);
    if (wrongFields.length) {
      setMessage({ code: "checkFields", count: wrongFields.length });
      focusField(name, wrongFields[0], wrong[wrongFields[0]]);
      return;
    }
    const sent = Object.fromEntries(changed.map((key) => [key, values[key]]));
    setSaving(true);
    setMessage(null);
    try {
      page.onSaved(await saveSemester(section.toChange(sent)));
      // Keep what was typed while the save was on its way.
      setDraft((current) => Object.fromEntries(Object.entries(current).filter(([key, value]) => sent[key] !== value)));
      setLeft([]);
      setTriedToSave(false);
      setMessage({ code: "saved" });
    } catch (error) {
      showRefusal(error instanceof ApiError ? error : new ApiError(0));
    } finally {
      setSaving(false);
    }
  }

  function showRefusal(error: ApiError) {
    const named = fieldsNamedIn(error.serverMessage);
    const mine = named.filter((field) => field in values);

    if (error.status === 409) {
      // A result date that locked meanwhile: show the saved date again, as text.
      setDraft((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !mine.includes(key))));
      setTriedToSave(false);
      setMessage({ code: "locked" });
      page.onRefused(error.status, named);
    } else if (error.status === 400) {
      // Someone else changed a date meanwhile. The page loads the saved dates again, so the checks above can say
      // exactly what does not fit; `refused` covers a rule that only the server knows.
      const elsewhere = named.map((field) => sectionOf(field, semester)).find((other) => other && other !== name);
      if (mine.length) {
        setRefused(Object.fromEntries(mine.slice(0, 1).map((field) => [field, { code: refusalCode(error.serverMessage) }])));
        setMessage({ code: "checkFields", count: 1 });
        focusField(name, mine[0]);
      } else setMessage(elsewhere ? { code: "otherSection", section: elsewhere } : { code: "refused" });
      page.onRefused(error.status, named);
    } else {
      setMessage({ code: error.failure === "notFound" ? "failed" : error.failure });
    }
  }

  return { name, values, saved, errors, message, saving, discards, dirty: changed.length > 0, change, leave, discard, save };
}
export type SectionForm = ReturnType<typeof useSectionForm>;
