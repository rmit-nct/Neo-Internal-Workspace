"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ListIcon, MagnifyingGlassIcon, MoonIcon, SunIcon, XIcon } from "@phosphor-icons/react/dist/ssr";
import { localeNames, locales } from "@/shared/i18n/config";
import { useFloatingHeader } from "../hooks/use-floating-header";
import { useLanguage } from "../hooks/use-language";
import { useOpenMotion } from "../hooks/use-open-motion";
import { useThemeToggle } from "../hooks/use-theme-toggle";
import { NAV_SECTIONS } from "../models/sections";
import { Brand } from "./brand";
import { CommandMenu } from "./command-menu";

const MENU_IN = { keyframes: { opacity: [0, 1], y: [-10, 0] }, options: { duration: 0.3, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] } };

/** `home`: the page with the sections. On the other pages the items lead back to it. */
export function Header({ home = false }: { home?: boolean }) {
  const t = useTranslations("landing");
  const { current, choose } = useLanguage();
  const { isDark, toggle } = useThemeToggle();
  const { header, sentinel, floating, collapsed, setCollapsed } = useFloatingHeader(current);
  const [menuOpen, setMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useOpenMotion(menu, menuOpen, MENU_IN);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (event: globalThis.MouseEvent) => {
      const target = event.target as Node;
      if (!menu.current?.contains(target) && !menuButton.current?.contains(target)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    const wide = matchMedia("(min-width: 961px)");
    const onWide = () => wide.matches && setMenuOpen(false);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [menuOpen]);

  function onBrand(event: MouseEvent) {
    if (!floating) return; // at the top the logo is a normal link
    event.preventDefault();
    setCollapsed(!collapsed);
    setMenuOpen(false);
  }

  const themeLabel = t(isDark ? "theme.toLight" : "theme.toDark");
  const themeIcons = (
    <>
      <i className="ph ph-moon icon icon-moon" aria-hidden="true">
        <MoonIcon />
      </i>
      <i className="ph ph-sun icon icon-sun" aria-hidden="true">
        <SunIcon />
      </i>
    </>
  );
  const sections = NAV_SECTIONS.map(({ id, label }) => (
    <li key={id}>{home ? <a href={`#${id}`}>{t(label)}</a> : <Link href={`/#${id}`}>{t(label)}</Link>}</li>
  ));
  const foldLabel = t(collapsed ? "nav.show" : "nav.hide");
  return (
    <>
      <header ref={header} id="top" className={`header${floating ? " is-floating" : ""}${collapsed ? " is-collapsed" : ""}`}>
        <div className="bar">
          <div className="bar-in">
            {floating ? (
              <a
                className="brand"
                href="#top"
                role="button"
                aria-expanded={!collapsed}
                aria-controls="bar-body"
                aria-label={foldLabel}
                data-tooltip={foldLabel}
                onClick={onBrand}
                onKeyDown={(event) => {
                  if (event.key !== " ") return;
                  event.preventDefault();
                  event.currentTarget.click();
                }}
              >
                <Brand />
              </a>
            ) : (
              <Link className="brand" href="/" aria-label="NEO Culture Tech, Internal Workspace">
                <Brand />
              </Link>
            )}
            <div className="bar-body" id="bar-body" inert={collapsed}>
              <nav className="nav" aria-label={t("nav.label")}>
                <ul>{sections}</ul>
              </nav>
              <div className="header-actions">
                <div className="lang" role="group" aria-label={t("lang.label")}>
                  {locales.map((locale) => (
                    <button
                      key={locale}
                      type="button"
                      data-lang={locale}
                      lang={locale}
                      aria-pressed={locale === current}
                      aria-label={localeNames[locale]}
                      data-tooltip={localeNames[locale]}
                      onClick={() => choose(locale)}
                    >
                      {locale.toUpperCase()}
                    </button>
                  ))}
                </div>
                {home && (
                  <button
                    className="tool-btn cmd-btn"
                    type="button"
                    id="cmd-open"
                    aria-haspopup="dialog"
                    aria-label={t("cmd.open")}
                    onClick={() => setCommandOpen(true)}
                  >
                    <i className="ph ph-magnifying-glass icon" aria-hidden="true">
                      <MagnifyingGlassIcon />
                    </i>
                    <kbd className="kbd" id="cmd-kbd">
                      Ctrl K
                    </kbd>
                  </button>
                )}
                <button className="tool-btn theme-btn" type="button" id="theme-btn" aria-label={themeLabel} data-tooltip={themeLabel} onClick={(event) => toggle(event.currentTarget)}>
                  {themeIcons}
                </button>
                <Link className="btn btn-secondary btn-sm header-signin" href="/sign-in" data-confetti>
                  <span>{t("cta.signin")}</span>
                </Link>
                <button
                  className="menu-btn"
                  type="button"
                  ref={menuButton}
                  aria-expanded={menuOpen}
                  aria-controls="mobile-menu"
                  aria-label={t(menuOpen ? "menu.close" : "menu.open")}
                  onClick={() => setMenuOpen(!menuOpen)}
                >
                  <i className="ph ph-list icon" aria-hidden="true">
                    <ListIcon />
                  </i>
                  <i className="ph ph-x icon" aria-hidden="true">
                    <XIcon />
                  </i>
                </button>
              </div>
            </div>
          </div>
          <div className="progress" aria-hidden="true" />
        </div>
        <div
          className={menuOpen ? "mobile-menu is-open" : "mobile-menu"}
          id="mobile-menu"
          ref={menu}
          data-lenis-prevent
          onClick={(event) => (event.target as Element).closest("a") && setMenuOpen(false)}
        >
          <ul>
            {sections}
            <li className="menu-theme">
              <button
                type="button"
                id="theme-btn-m"
                onClick={(event) => {
                  toggle(event.currentTarget);
                  setMenuOpen(false);
                }}
              >
                {themeIcons}
                <span>{themeLabel}</span>
              </button>
            </li>
            <li>
              <Link href="/sign-in" data-confetti>
                {t("cta.signin")}
              </Link>
            </li>
          </ul>
        </div>
      </header>
      <div id="scroll-sentinel" aria-hidden="true" ref={sentinel} />
      {home && <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} />}
    </>
  );
}
