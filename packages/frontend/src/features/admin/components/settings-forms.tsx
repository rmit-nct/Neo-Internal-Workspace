"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSectionForm, type SectionForm } from "../hooks/use-section-form";
import type { ResultDate } from "../models/locked-dates";
import type { SectionName } from "../models/settings-form";
import type { Semester } from "../models/semester";
import { DayField, LockedMoment, MomentField, SwitchField } from "./fields";
import { SettingsSection } from "./settings-section";

// The two sections of the settings page that have fields, in order.

export type SettingsFormsProps = {
  semester: Semester;
  locked: ResultDate[];
  onSaved: (semester: Semester) => void;
  onRefused: (status: number, namedFields: string[]) => void;
  /** Tells the page which sections have unsaved changes. */
  onUnsaved: (section: SectionName, unsaved: boolean) => void;
};

function useForm(name: SectionName, props: SettingsFormsProps): SectionForm {
  const { semester, onUnsaved } = props;
  const form = useSectionForm(name, semester, props);
  const { dirty } = form;
  useEffect(() => onUnsaved(name, dirty), [name, dirty, onUnsaved]);
  return form;
}

export function SettingsForms(props: SettingsFormsProps) {
  return (
    <>
      <RegistrationForm {...props} />
      <ResultsForm {...props} />
    </>
  );
}

function RegistrationForm(props: SettingsFormsProps) {
  const t = useTranslations("admin.settings.help");
  const form = useForm("registration", props);
  const switchedOff = form.saved.opened === "true" && form.values.opened === "false";
  return (
    <SettingsSection form={form}>
      <SwitchField form={form} field="opened" help={t(switchedOff ? "openedOff" : "opened")} />
      <DayField form={form} field="starts" />
      <DayField form={form} field="ends" help={t("ends")} />
    </SettingsSection>
  );
}

/** In the order they happen: CV results, choosing a slot, interview results. */
function ResultsForm(props: SettingsFormsProps) {
  const t = useTranslations("admin.settings");
  const form = useForm("results", props);
  const locked = (field: string) => props.locked.some((name) => name === field);
  return (
    <SettingsSection form={form}>
      {["cvResultAt", "slotDeadlineAt", "interviewResultAt"].map((field) =>
        locked(field) ? (
          <LockedMoment key={field} form={form} field={field} />
        ) : (
          <MomentField key={field} form={form} field={field} help={t(`help.${field}`)} />
        ),
      )}
      <p>
        {t("emailTexts")}{" "}
        <Link href="/admin/emails" className="font-medium text-link underline underline-offset-4">
          {t("emailTextsLink")}
        </Link>
      </p>
    </SettingsSection>
  );
}
