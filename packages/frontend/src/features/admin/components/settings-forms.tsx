"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { useSectionForm, type SectionForm } from "../hooks/use-section-form";
import { departments } from "../models/department";
import type { ResultDate } from "../models/locked-dates";
import type { SectionName } from "../models/settings-form";
import type { Semester } from "../models/semester";
import { DayField, LockedMoment, LongTextField, MomentField, SwitchField, TextField } from "./fields";
import { SettingsSection } from "./settings-section";

// The five sections of the settings page that have fields, in order.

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
      <LinksForm {...props} />
      <MilestonesForm {...props} />
      <MeetingForm {...props} />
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
      <DayField form={form} field="semesterStart" />
    </SettingsSection>
  );
}

function ResultsForm(props: SettingsFormsProps) {
  const form = useForm("results", props);
  return (
    <SettingsSection form={form}>
      {(["cvResultAt", "interviewResultAt"] as const).map((field) =>
        props.locked.includes(field) ? (
          <LockedMoment key={field} form={form} field={field} />
        ) : (
          <MomentField key={field} form={form} field={field} />
        ),
      )}
    </SettingsSection>
  );
}

function LinksForm(props: SettingsFormsProps) {
  const form = useForm("links", props);
  return (
    <SettingsSection form={form}>
      {departments.map((department) => (
        <TextField key={department} form={form} field={department} type="url" />
      ))}
    </SettingsSection>
  );
}

function MilestonesForm(props: SettingsFormsProps) {
  const form = useForm("milestones", props);
  return (
    <SettingsSection form={form}>
      <MomentField form={form} field="kickstartAt" />
      <MomentField form={form} field="midtermShowcaseAt" />
      <MomentField form={form} field="demoDayAt" />
    </SettingsSection>
  );
}

function MeetingForm(props: SettingsFormsProps) {
  const form = useForm("meeting", props);
  return (
    <SettingsSection form={form}>
      <MomentField form={form} field="at" />
      <TextField form={form} field="room" />
      <LongTextField form={form} field="agenda" />
    </SettingsSection>
  );
}
