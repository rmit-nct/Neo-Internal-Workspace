"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Receipt, IdentificationCard, UserCircle, CalendarDots, EnvelopeSimple, GearSix, SignOut, SquaresFour, Sun, UsersThree, type Icon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { cn } from "@/shared/lib/utils";
import { BrandMark } from "@/shared/components/brand-mark";
import { LanguageSwitch } from "@/shared/components/language-switch";
import { ThemeSwitch } from "@/shared/components/theme-switch";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { useStaff, type Staff } from "@/shared/hooks/use-staff";
import { NAV_COOKIE } from "./nav-cookie";

// More items join as their pages are built; a role only ever sees the items it can use (docs/DESIGN.md,
// "Navigation and address"), so an item that not everyone can open says for whom it is. Below 1024px there are icons only, and on
// phones the theme switch sits in the account menu, so that Admin's items fit without scrolling the bar.
const items: { href: string; labelKey: "fees" | "members" | "profile" | "overview" | "applicants" | "interviews" | "emails" | "settings"; Icon: Icon; roles: Staff["role"][] | null }[] = [
  { href: "/admin/overview", labelKey: "overview", Icon: SquaresFour, roles: ["admin"] },
  { href: "/admin/applicants", labelKey: "applicants", Icon: UsersThree, roles: ["admin", "manager"] },
  { href: "/admin/interviews", labelKey: "interviews", Icon: CalendarDots, roles: ["admin", "manager"] },
  { href: "/admin/emails", labelKey: "emails", Icon: EnvelopeSimple, roles: ["admin"] },
  { href: "/admin/members", labelKey: "members", Icon: IdentificationCard, roles: ["admin", "manager"] },
  { href: "/member/fees", labelKey: "fees", Icon: Receipt, roles: ["member", "manager", "admin"] },
  { href: "/profile", labelKey: "profile", Icon: UserCircle, roles: null },
  { href: "/admin/settings", labelKey: "settings", Icon: GearSix, roles: ["admin"] },
];

// The floating bar (design source: the floating header of design/landing-page/index-v5.html, without its scroll
// morph): a navy tile with the logo's yellow extrusion, anchored to the left edge of the content column.
// Pressing the logo collapses it to the logo alone; the choice is kept in a cookie that the server reads,
// so a reload does not flash it open.
export function FloatingNav({ defaultCollapsed }: { defaultCollapsed: boolean }) {
  const t = useTranslations("shell");
  const tDept = useTranslations("department");
  const auth = useTranslations("auth");
  const staff = useStaff();
  const { resolvedTheme, setTheme } = useTheme();
  // The account's role, from the server: "Admin", "Tech manager", "Member". Blank until it is known.
  const who = staff.status === "ready" ? staff.staff : null;
  const roleLabel = !who
    ? ""
    : who.role === "admin"
      ? t("roleAdmin")
      : who.role === "manager" && who.dept
        ? t("roleManager", { department: tDept(who.dept) })
        : t("roleMember");
  async function signOut() {
    try {
      const response = await fetch("/api/phase1/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) throw new Error();
      sessionStorage.setItem("niw.auth.notice", "signedOut");
      window.location.reload();
    } catch {
      toast.error(auth("error"));
    }
  }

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
              <span translate="no" className="hidden flex-col pr-2 text-left leading-tight xl:flex">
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
            <div className="flex min-w-0 items-center gap-1.5 overflow-hidden pl-1 max-sm:gap-0.5 max-sm:overflow-x-auto max-sm:[scrollbar-width:none] sm:gap-2">
              <span aria-hidden className="h-6 w-px shrink-0 max-sm:hidden bg-border" />
              <ul className="flex items-center gap-1 max-sm:gap-0">
                {items.filter(({ roles }) => !roles || (who && roles.includes(who.role))).map(({ href, labelKey, Icon }) => {
                  const active = pathname.startsWith(href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        aria-label={t(labelKey)}
                        title={t(labelKey)}
                        className={cn(
                          "inline-flex h-10 items-center gap-2 rounded-control px-2.5 text-base font-medium whitespace-nowrap transition-colors duration-(--duration-fast) ease-standard sm:px-3",
                          active
                            ? "bg-foreground text-background"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        <Icon className="size-5" weight={active ? "fill" : "regular"} aria-hidden />
                        <span className="hidden lg:inline">{t(labelKey)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <span aria-hidden className="h-6 w-px shrink-0 max-sm:hidden bg-border" />
              <LanguageSwitch compact />
              <ThemeSwitch className="size-10 max-sm:hidden" />
              {/* The account menu: who is signed in, and Sign out. Inside a menu, so the bar keeps its width on
                  phones in both languages. */}
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  aria-label={roleLabel ? `${t("signedInAs")}: ${roleLabel}` : t("signedInAs")}
                  className="ml-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Avatar className="size-9">
                    <AvatarFallback className="bg-accent text-sm font-semibold text-foreground">{initials || "…"}</AvatarFallback>
                  </Avatar>
                </DropdownMenuTrigger>
                {who && (
                  <DropdownMenuContent align="end" className="min-w-52">
                    <DropdownMenuLabel>
                      <span className="block text-xs font-normal text-muted-foreground">{t("signedInAs")}</span>
                      <span className="block">{roleLabel}</span>
                      <span translate="no" className="block text-xs font-normal text-muted-foreground">{who.name}</span>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="sm:hidden" onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
                      <Sun className="size-4" aria-hidden />
                      {t("themeToggle")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void signOut()}>
                      <SignOut className="size-4" aria-hidden />
                      {auth("logout")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                )}
              </DropdownMenu>
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
