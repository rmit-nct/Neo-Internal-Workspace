"use client";

import { useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowSquareOut, DownloadSimple, LinkSimple, Paperclip, Plus, Trash, UploadSimple } from "@phosphor-icons/react";
import { formatFileSize } from "@/shared/lib/format";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { FILE_MAX_BYTES, FILE_TYPES, ITEMS_MAX, isWebAddress, type NewItem } from "../models/task";

export type ShownItem = { key: string; name: string; size: number | null; /** Empty for a file that is not sent yet. */ href?: string; isLink: boolean };

/** Links and files, one per row. Files download, links open in a new tab. */
export function ItemList({ items, onRemove, busy }: { items: ShownItem[]; onRemove?: (key: string) => void; busy?: boolean }) {
  const t = useTranslations("tasks.items");
  const locale = useLocale();
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => {
        const Icon = item.isLink ? LinkSimple : Paperclip;
        const Action = item.isLink ? ArrowSquareOut : DownloadSimple;
        const text = (
          <>
            <Icon className="size-5 shrink-0" aria-hidden />
            <span translate="no" className="min-w-0 break-words [overflow-wrap:anywhere]">{item.name}</span>
          </>
        );
        return (
          <li key={item.key} className="flex items-center gap-2 rounded-control border bg-card px-3 py-2">
            {item.href ? (
              <a
                href={item.href}
                {...(item.isLink ? { target: "_blank", rel: "noreferrer" } : { download: item.name })}
                className="flex min-w-0 flex-1 items-center gap-2 font-medium text-link underline-offset-4 hover:underline"
              >
                {text}
                <Action className="size-4 shrink-0" aria-hidden />
              </a>
            ) : (
              <span className="flex min-w-0 flex-1 items-center gap-2">{text}</span>
            )}
            {item.size !== null && <span className="shrink-0 text-sm text-muted-foreground">{formatFileSize(item.size, locale)}</span>}
            {onRemove && (
              <Button type="button" variant="ghost" size="icon-sm" disabled={busy} title={t("remove", { name: item.name })} aria-label={t("remove", { name: item.name })} onClick={() => onRemove(item.key)}>
                <Trash aria-hidden />
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Adds one link or file at a time. Returns false from `onAdd` to keep the typed address. */
export function ItemPicker({ count, busy, onAdd }: { count: number; busy?: boolean; onAdd: (item: NewItem) => boolean | Promise<boolean> }) {
  const t = useTranslations("tasks.items");
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<"url" | "type" | "size" | null>(null);
  if (count >= ITEMS_MAX) return <p className="text-sm text-muted-foreground">{t("full", { max: ITEMS_MAX })}</p>;

  async function addLink() {
    const address = url.trim();
    if (!isWebAddress(address)) return setError("url");
    setError(null);
    if (await onAdd(address)) setUrl("");
  }
  function addFile(file?: File) {
    if (!file) return;
    const type = FILE_TYPES.some((extension) => file.name.toLowerCase().endsWith(extension));
    if (!type || file.size === 0) return setError("type");
    if (file.size > FILE_MAX_BYTES) return setError("size");
    setError(null);
    void onAdd(file);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-muted-foreground">{t("linkLabel")}</label>
      <div className="flex flex-wrap gap-2">
        <Input
          id={id}
          type="url"
          autoComplete="off"
          placeholder="https://"
          className="min-w-40 flex-1"
          value={url}
          aria-invalid={error === "url"}
          aria-describedby={`${id}-hint`}
          onChange={(event) => setUrl(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault(); // it would submit the form around it
            if (!busy) void addLink();
          }}
        />
        <Button type="button" variant="outline" disabled={busy} onClick={() => void addLink()}><Plus aria-hidden />{t("addLink")}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => fileInput.current?.click()}><UploadSimple aria-hidden />{t("addFile")}</Button>
        <input
          ref={fileInput}
          type="file"
          className="hidden"
          accept={FILE_TYPES.join(",")}
          onChange={(event) => {
            addFile(event.target.files?.[0]);
            event.target.value = ""; // the same file can be chosen again
          }}
        />
      </div>
      <p id={`${id}-hint`} aria-live="polite" className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{t(error ? `error.${error}` : "rule")}</p>
    </div>
  );
}
