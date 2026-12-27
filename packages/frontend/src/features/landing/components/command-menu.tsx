"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  CalendarCheckIcon,
  ListChecksIcon,
  MagnifyingGlassIcon,
  MoonIcon,
  PaperPlaneTiltIcon,
  PathIcon,
  QuestionIcon,
  SignInIcon,
  SquaresFourIcon,
  SunIcon,
  TranslateIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react/dist/ssr";
import { useLanguage } from "../hooks/use-language";
import { useThemeToggle } from "../hooks/use-theme-toggle";
import { matchLetters } from "../lib/match-letters";

type Props = { open: boolean; onOpenChange: (open: boolean) => void };

/** Ctrl K or Cmd K: search the sections and the actions of this page. */
export function CommandMenu({ open, onOpenChange }: Props) {
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      onOpenChange(!open);
    };
    addEventListener("keydown", onKey, true);
    return () => removeEventListener("keydown", onKey, true);
  }, [open, onOpenChange]);
  return open ? <CommandDialog onClose={() => onOpenChange(false)} /> : null;
}

function CommandDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("landing");
  const router = useRouter();
  const { current, choose } = useLanguage();
  const { isDark, toggle } = useThemeToggle();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const highlight = useRef<HTMLLIElement>(null);

  // The last focused element gets the focus back, unless a choice moved the person elsewhere.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => before?.focus({ preventScroll: true });
  }, []);

  const go = (id: string) => () => document.getElementById(id)?.scrollIntoView();
  const plain = (text: string) => text.replace(/\.$/, "");
  const items = [
    { group: "cmd.gGo", Icon: SquaresFourIcon, label: t("nav.departments"), run: go("departments") },
    { group: "cmd.gGo", Icon: PathIcon, label: t("nav.how"), run: go("how-it-works") },
    { group: "cmd.gGo", Icon: CalendarCheckIcon, label: plain(t("sem.title")), run: go("tech-semester") },
    { group: "cmd.gGo", Icon: ListChecksIcon, label: plain(t("prep.title")), run: go("before-you-apply") },
    { group: "cmd.gGo", Icon: UsersThreeIcon, label: t("nav.members"), run: go("for-members") },
    { group: "cmd.gGo", Icon: QuestionIcon, label: t("nav.faq"), run: go("faq") },
    { group: "cmd.gAct", Icon: PaperPlaneTiltIcon, label: t("cta.apply"), run: () => router.push("/apply") },
    { group: "cmd.gAct", Icon: SignInIcon, label: t("cta.signin"), run: () => router.push("/sign-in") },
    { group: "cmd.gAct", Icon: TranslateIcon, label: t("cmd.lang"), run: () => choose(current === "vi" ? "en" : "vi") },
    { group: "cmd.gAct", Icon: isDark ? SunIcon : MoonIcon, label: t(isDark ? "theme.toLight" : "theme.toDark"), run: () => toggle() },
  ] as const;
  const shown = items
    .map((item) => ({ ...item, match: matchLetters(item.label, query.trim()) }))
    .filter((item) => item.match !== null)
    .sort((a, b) => (query.trim() ? b.match!.score - a.match!.score : 0));

  useLayoutEffect(() => {
    const row = document.getElementById(`cmd-opt-${active}`),
      bar = highlight.current;
    if (!bar) return;
    bar.style.opacity = row ? "1" : "0";
    if (!row) return;
    bar.style.transform = `translateY(${row.offsetTop}px)`;
    bar.style.height = `${row.offsetHeight}px`;
    row.scrollIntoView({ block: "nearest" });
  }, [active, query]);

  const pick = (index: number) => {
    const item = shown[index];
    if (!item) return;
    onClose();
    requestAnimationFrame(() => item.run()); // after the menu is gone
  };
  function onKeyDown(event: KeyboardEvent) {
    const last = Math.max(0, shown.length - 1);
    const next = { ArrowDown: active >= last ? 0 : active + 1, ArrowUp: active <= 0 ? last : active - 1, Home: 0, End: last }[event.key];
    if (next !== undefined) setActive(next);
    else if (event.key === "Enter") pick(active);
    else if (event.key === "Escape") onClose();
    else if (event.key !== "Tab") return;
    event.preventDefault();
  }

  return (
    <div className="cmd" id="cmd">
      <div className="cmd-backdrop" data-cmd-close onClick={onClose} />
      <div className="cmd-panel" role="dialog" aria-modal="true" aria-label={t("cmd.label")} data-lenis-prevent onKeyDown={onKeyDown}>
        <div className="cmd-input">
          <i className="ph ph-magnifying-glass icon" aria-hidden="true">
            <MagnifyingGlassIcon />
          </i>
          <input
            id="cmd-input"
            ref={input}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-list"
            aria-autocomplete="list"
            aria-label={t("cmd.placeholder")}
            aria-activedescendant={shown.length ? `cmd-opt-${active}` : undefined}
            autoComplete="off"
            spellCheck={false}
            placeholder={t("cmd.placeholder")}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
          />
          <kbd className="kbd">Esc</kbd>
        </div>
        <ul className="cmd-list" id="cmd-list" role="listbox" aria-label={t("cmd.label")} ref={list} hidden={!shown.length}>
          <li className="cmd-hl" role="presentation" ref={highlight} />
          {shown.map(({ group, Icon, label, match }, index) => [
            group !== shown[index - 1]?.group && (
              <li className="cmd-group" role="presentation" key={`${group}-${index}`}>
                {t(group)}
              </li>
            ),
            <li
              className="cmd-item"
              role="option"
              id={`cmd-opt-${index}`}
              aria-selected={index === active}
              key={label}
              onPointerMove={() => active !== index && setActive(index)}
              onClick={() => pick(index)}
            >
              <span className="icon-tile">
                <i className="ph icon" aria-hidden="true">
                  <Icon />
                </i>
              </span>
              <span>{[...label].map((letter, i) => (match!.hits.includes(i) ? <mark key={i}>{letter}</mark> : letter))}</span>
            </li>,
          ])}
        </ul>
        {!shown.length && (
          <p className="cmd-empty" id="cmd-empty" role="status">
            {t("cmd.empty")}
          </p>
        )}
        <p className="cmd-foot">
          <span>
            <kbd className="kbd">↑</kbd>
            <kbd className="kbd">↓</kbd> <span>{t("cmd.nav")}</span>
          </span>
          <span>
            <kbd className="kbd">↵</kbd> <span>{t("cmd.select")}</span>
          </span>
        </p>
      </div>
    </div>
  );
}
