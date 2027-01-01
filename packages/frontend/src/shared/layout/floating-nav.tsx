"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChalkboardTeacher, IdentificationCard, Kanban, SignOut, UserCircle, UsersThree } from "@phosphor-icons/react";
import { cn } from "@/shared/lib/utils";
import { BrandMark } from "@/shared/components/brand-mark";
import { LanguageSwitch } from "@/shared/components/language-switch";
import { ThemeSwitch } from "@/shared/components/theme-switch";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { useStaff } from "@/shared/hooks/use-staff";
import { NAV_COOKIE } from "./nav-cookie";

// More items join as their pages are built; a role only ever sees the items it can use
// (docs/DESIGN.md, "Navigation and address"). Below 1280px there are icons only, so that Sign out stays in view; a narrow phone can still scroll the row.
const items = [
  { href: "/admin/applicants", labelKey: "applicants", Icon: UsersThree, shownTo: "all" },
  { href: "/admin/members", labelKey: "members", Icon: IdentificationCard, shownTo: "managers" },
  { href: "/projects", labelKey: "projects", Icon: Kanban, shownTo: "tech" },
  { href: "/workshops", labelKey: "workshops", Icon: ChalkboardTeacher, shownTo: "all" },
  { href: "/profile", labelKey: "profile", Icon: UserCircle, shownTo: "all" },
] as const;

// The floating bar (design source: the floating header of design/landing-page/index-v5.html, without its scroll
// morph): a navy tile with the logo's yellow extrusion, anchored to the left edge of the content column.
// Pressing the logo collapses it to the logo alone; the choice is kept in a cookie that the server reads,
// so a reload does not flash it open.
export function FloatingNav({ defaultCollapsed }: { defaultCollapsed: boolean }) {
  const t = useTranslations("shell");
  const tDept = useTranslations("department");
  const auth = useTranslations("auth");
  const staff = useStaff();
  // The account's role, from the server: "Admin", "Tech manager", "Member". Blank until it is known.
  const who = staff.status === "ready" ? staff.staff : null;
  const roleLabel = !who
    ? ""
    : who.role === "admin"
      ? t("roleAdmin")
      : who.role === "manager" && who.dept
        ? t("roleManager", { department: tDept(who.dept) })
        : t("roleMember");
  const shows = {
    all: true,
    managers: who?.role === "admin" || who?.role === "manager",
    tech: who?.dept === "tech",
  };
  // Initials come from the role code, so they read the same in both languages: AD, TM / HM / MM, ME.
  const initials = !who ? "" : who.role === "admin" ? "AD" : who.role === "manager" && who.dept ? `${who.dept[0].toUpperCase()}M` : "ME";
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-(--z-header)">
      <div className="mx-auto w-full max-w-[1600px] px-4 md:px-8">
        <nav
          aria-label={t("mainNav")}
          className="glass-tile pointer-events-auto inline-flex h-14 max-w-full items-center rounded-box border p-1.5 shadow-brand"
        >
          <button
            type="button"
            onClick={toggle}
            aria-expanded={!collapsed}
            aria-controls="nav-content"
            title={collapsed ? t("showNav") : t("hideNav")}
            aria-label={collapsed ? t("showNav") : t("hideNav")}
            className="group flex h-full shrink-0 items-center gap-3 rounded-control pr-1"
          >
            <BrandMark className="size-11 transition-[translate,box-shadow] duration-(--duration-fast) ease-standard group-hover:-translate-0.5 group-hover:shadow-brand" />
            {!collapsed && (
              <span translate="no" className="hidden flex-col pr-2 text-left leading-tight lg:flex">
                <span className="text-base font-bold">{t("clubName")}</span>
                <span className="text-xs text-muted-foreground">{t("workspaceName")}</span>
              </span>
            )}
          </button>

          {/* grid 0fr to 1fr lets the content slide shut without measuring it; opacity hides it as it goes */}
          <div
            id="nav-content"
            inert={collapsed}
            className={cn(
              "grid h-full min-w-0 transition-[grid-template-columns,opacity] duration-(--duration-panel) ease-standard",
              collapsed ? "grid-cols-[0fr] opacity-0" : "grid-cols-[1fr] opacity-100",
            )}
          >
            <div className="-my-1.5 flex min-w-0 items-center gap-1.5 overflow-x-auto overflow-y-hidden py-1.5 pl-1 [scrollbar-width:none] *:shrink-0 sm:gap-2">
              <span aria-hidden className="h-6 w-px shrink-0 bg-border max-sm:hidden" />
              <ul className="flex items-center gap-1 max-sm:gap-0">
                {items.filter((item) => shows[item.shownTo]).map(({ href, labelKey, Icon }) => {
                  const active = pathname.startsWith(href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        aria-label={t(labelKey)}
                        title={t(labelKey)}
                        className={cn(
                          "inline-flex h-10 items-center gap-2 rounded-control px-2 text-base font-medium whitespace-nowrap transition-colors duration-(--duration-fast) ease-standard sm:px-3",
                          active
                            ? "bg-foreground text-background"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        <Icon className="size-5" weight={active ? "fill" : "regular"} aria-hidden />
                        <span className="hidden xl:inline">{t(labelKey)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <span aria-hidden className="h-6 w-px shrink-0 bg-border max-sm:hidden" />
              <LanguageSwitch />
              <ThemeSwitch className="size-10" />
              {who && <button type="button" aria-label={auth("logout")} title={auth("logout")} className="inline-flex h-10 items-center rounded-control px-2" onClick={async () => {
                try {
                  const r = await fetch("/api/phase1/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
                  if (!r.ok) throw Error();
                  window.location.reload();
                } catch { window.alert(auth("error")); }
              }}>
                <SignOut className="size-5 xl:hidden" aria-hidden />
                <span className="hidden xl:inline">{auth("logout")}</span>
              </button>}
              <Avatar
                role="img"
                aria-label={roleLabel ? `${t("signedInAs")}: ${roleLabel}` : t("signedInAs")}
                title={roleLabel || undefined}
                className="ml-0.5 size-9 shrink-0"
              >
                <AvatarFallback className="bg-accent text-sm font-semibold text-foreground">{initials || "…"}</AvatarFallback>
              </Avatar>
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
