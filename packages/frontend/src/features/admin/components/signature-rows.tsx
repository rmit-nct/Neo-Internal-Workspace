"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Plus, Trash } from "@phosphor-icons/react";
import { Button } from "@/shared/ui/button";
import { emailFieldId, type EmailForm } from "../hooks/use-email-form";
import { moveRow, type SignatureDraft } from "../models/signature-form";
import { EmailTextField } from "./email-field";

type Action = "up" | "down" | "remove";
const buttonId = (list: string, action: Action, rowId: number) => `${list}-${action}-${rowId}`;

/** The officers or the links: rows that can be added, removed and put in another order with ordinary buttons. */
export function SignatureRows<R extends { id: number }>({
  form,
  list,
  rows,
  max,
  fields,
  onChange,
  newRow,
}: {
  form: EmailForm<SignatureDraft>;
  list: "links" | "officers";
  rows: R[];
  max: number;
  /** The first field is the name of the row. */
  fields: { name: Exclude<keyof R, "id"> & string; label: string; type: "text" | "url" | "email" | "tel" }[];
  onChange: (rows: R[]) => void;
  newRow: () => R;
}) {
  const t = useTranslations("admin.emails.rows");
  const [said, setSaid] = useState("");

  // Where the keyboard focus goes once the rows are drawn again, so nobody has to start from the top of the page.
  const focusNext = useRef<string[]>([]);
  useEffect(() => {
    const target = focusNext.current.map((id) => document.getElementById(id)).find((element) => element && !element.hasAttribute("disabled"));
    focusNext.current = [];
    target?.focus();
  }, [rows]);

  const addId = `${list}-add`;
  const nameOf = (row: R, i: number) => String(row[fields[0].name]).trim() || t(`${list}.one`, { number: i + 1 });

  function add() {
    focusNext.current = [emailFieldId(form.name, `${list}[${rows.length}].${fields[0].name}`)];
    onChange([...rows, newRow()]);
    setSaid("");
  }
  function remove(row: R, i: number) {
    const neighbour = rows[i + 1] ?? rows[i - 1];
    focusNext.current = [neighbour ? buttonId(list, "remove", neighbour.id) : addId];
    onChange(rows.filter((other) => other !== row));
    setSaid(t("removed", { name: nameOf(row, i) }));
  }
  function move(row: R, i: number, by: -1 | 1) {
    // At the end of the list one of the buttons is gone, so the focus goes to the other one.
    const actions: Action[] = by === -1 ? ["up", "down"] : ["down", "up"];
    focusNext.current = actions.map((action) => buttonId(list, action, row.id));
    onChange(moveRow(rows, i, by));
    setSaid(t("moved", { name: nameOf(row, i), place: i + by + 1, count: rows.length }));
  }

  return (
    <section aria-labelledby={`${list}-title`} className="flex flex-col gap-3 border-t pt-5">
      <div className="flex flex-col gap-1">
        <h3 id={`${list}-title`} className="text-md font-semibold">
          {t(`${list}.title`)}
        </h3>
        <p className="max-w-[70ch] text-sm text-muted-foreground">{rows.length ? t(`${list}.help`) : t(`${list}.empty`)}</p>
      </div>

      {rows.length > 0 && (
        <ol className="flex flex-col">
          {rows.map((row, i) => (
            <li key={row.id} className="border-t py-4 first:border-t-0 first:pt-0">
              <fieldset className="flex min-w-0 flex-col gap-3">
                <legend className="sr-only">{t(`${list}.one`, { number: i + 1 })}</legend>
                <div className="flex items-center justify-between gap-2">
                  <span aria-hidden className="text-sm text-muted-foreground">
                    {t(`${list}.one`, { number: i + 1 })}
                  </span>
                  <div className="flex gap-1">
                    {i > 0 && (
                      <RowButton id={buttonId(list, "up", row.id)} label={t("up", { name: nameOf(row, i) })} Icon={ArrowUp} onClick={() => move(row, i, -1)} />
                    )}
                    {i < rows.length - 1 && (
                      <RowButton id={buttonId(list, "down", row.id)} label={t("down", { name: nameOf(row, i) })} Icon={ArrowDown} onClick={() => move(row, i, 1)} />
                    )}
                    <RowButton id={buttonId(list, "remove", row.id)} label={t("remove", { name: nameOf(row, i) })} Icon={Trash} onClick={() => remove(row, i)} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {fields.map(({ name, label, type }) => (
                    <EmailTextField
                      key={name}
                      form={form}
                      field={`${list}[${i}].${name}`}
                      label={label}
                      type={type}
                      value={String(row[name])}
                      onChange={(value) => onChange(rows.map((other) => (other === row ? { ...row, [name]: value } : other)))}
                    />
                  ))}
                </div>
              </fieldset>
            </li>
          ))}
        </ol>
      )}

      {rows.length < max ? (
        <Button id={addId} type="button" variant="outline" size="sm" className="self-start" onClick={add}>
          <Plus aria-hidden />
          {t(`${list}.add`)}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">{t(`${list}.full`, { max })}</p>
      )}
      <p role="status" className="sr-only">
        {said}
      </p>
    </section>
  );
}

function RowButton({ id, label, Icon, onClick }: { id: string; label: string; Icon: typeof Plus; onClick: () => void }) {
  return (
    <Button id={id} type="button" variant="ghost" size="icon-sm" aria-label={label} title={label} onClick={onClick}>
      <Icon aria-hidden />
    </Button>
  );
}
