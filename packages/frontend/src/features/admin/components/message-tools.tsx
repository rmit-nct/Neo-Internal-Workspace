"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { LinkSimple, ListBullets, Plus, TextB } from "@phosphor-icons/react";
import { Button } from "@/shared/ui/button";
import type { Placeholder } from "../models/emails";

export type TextControl = HTMLInputElement | HTMLTextAreaElement;

/** Replaces the selection as if it was typed, so Ctrl+Z works, and selects a part of what was put in. */
function replaceSelection(control: TextControl, text: string, selectFrom = text.length, selectTo = selectFrom) {
  control.focus();
  const start = control.selectionStart ?? control.value.length;
  if (!document.execCommand("insertText", false, text)) {
    control.setRangeText(text);
    control.dispatchEvent(new Event("input", { bubbles: true }));
  }
  control.setSelectionRange(start + selectFrom, start + selectTo);
}

const selected = ({ value, selectionStart, selectionEnd }: TextControl) => value.slice(selectionStart ?? 0, selectionEnd ?? 0);

function makeBold(control: TextControl, example: string) {
  const text = selected(control) || example;
  replaceSelection(control, `**${text}**`, 2, 2 + text.length);
}

/** The address is selected afterwards, ready to be typed over. */
function makeLink(control: TextControl, example: string) {
  const text = selected(control) || example;
  const start = text.length + 3;
  replaceSelection(control, `[${text}](https://)`, start, start + "https://".length);
}

/** Every line of the selection becomes a list item, or normal text again when all of them already are. */
function makeList(control: TextControl) {
  const { value } = control;
  const from = value.lastIndexOf("\n", (control.selectionStart ?? 0) - 1) + 1;
  const after = value.indexOf("\n", control.selectionEnd ?? 0);
  control.setSelectionRange(from, after === -1 ? value.length : after);
  const lines = selected(control).split("\n");
  const isList = lines.every((line) => line.startsWith("- "));
  replaceSelection(control, lines.map((line) => (isList ? line.slice(2) : `- ${line}`)).join("\n"));
}

/** The buttons above the message. `getMessage` gives the message field, with the cursor where the person left it. */
export function FormatButtons({ getMessage }: { getMessage: () => TextControl | null }) {
  const t = useTranslations("admin.emails.format");
  const use = (change: (control: TextControl) => void) => () => {
    const control = getMessage();
    if (control) change(control);
  };
  return (
    <div role="group" aria-label={t("label")} className="flex flex-wrap gap-1">
      <Button type="button" variant="outline" size="sm" onClick={use((control) => makeBold(control, t("example")))}>
        <TextB weight="bold" aria-hidden />
        {t("bold")}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={use((control) => makeLink(control, t("example")))}>
        <LinkSimple aria-hidden />
        {t("link")}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={use(makeList)}>
        <ListBullets aria-hidden />
        {t("list")}
      </Button>
    </div>
  );
}

/** Things the app fills in for each person, under everyday names. */
export function PlaceholderButtons({
  placeholders,
  getControl,
}: {
  placeholders: Placeholder[];
  /** The field that had the cursor last, if it may hold this placeholder. Otherwise the message. */
  getControl: (placeholder: Placeholder) => TextControl | null;
}) {
  const t = useTranslations("admin.emails");
  const titleId = useId();
  const needed = placeholders.some(({ requiredGroup }) => requiredGroup);
  const twoForms = placeholders.some(({ name }) => name.endsWith("Vi"));
  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-col gap-2">
      <p id={titleId} className="font-medium">
        {t("fillIn.title")}
      </p>
      <p className="max-w-[70ch] text-sm text-muted-foreground">
        {[t("fillIn.help"), needed && t("fillIn.needed"), twoForms && t("fillIn.twoForms")].filter(Boolean).join(" ")}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {placeholders.map((placeholder) => (
          <li key={placeholder.name}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-auto min-h-8 py-1 text-left whitespace-normal"
              onClick={() => {
                const control = getControl(placeholder);
                if (control) replaceSelection(control, `{${placeholder.name}}`);
              }}
            >
              <Plus aria-hidden />
              <span>
                {t(`placeholders.${placeholder.name}`)}
                {placeholder.requiredGroup && <span className="font-normal text-muted-foreground"> ({t("fillIn.neededMark")})</span>}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Closed until someone needs it. The left side is what to type, so it is the same in both languages. */
export function FormattingHelp() {
  const t = useTranslations("admin.emails.format");
  const rows = [
    ["**" + t("example") + "**", t("helpBold")],
    ["[" + t("example") + "](https://example.org)", t("helpLink")],
    ["- " + t("example"), t("helpList")],
    ["---", t("helpLine")],
    [t("emptyLine"), t("helpParagraph")],
  ];
  return (
    <details className="text-sm">
      <summary className="w-fit cursor-pointer rounded-control py-1 font-medium text-link underline-offset-4 hover:underline pointer-coarse:py-3">
        {t("helpTitle")}
      </summary>
      <dl className="mt-1 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)]">
        {rows.map(([typed, meaning]) => (
          <div key={typed} className="contents">
            <dt className="wrap-anywhere">
              <code translate="no">{typed}</code>
            </dt>
            <dd className="text-muted-foreground max-sm:mb-2">{meaning}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
