import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { AnimatedBackdrop } from "./animated-backdrop";
import { FloatingNav } from "./floating-nav";
import { NAV_COOKIE } from "./nav-cookie";
import { MemberFeeProvider } from "@/features/member-fee/member-fee-provider";

// The workspace shell: a floating navy bar at the top and the page below it (docs/DESIGN.md, "Workspace shell").
// The server reads the collapsed state from a cookie so the bar renders in the right state first time.
export async function AppShell({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("ui");
  const store = await cookies();
  const collapsed = store.get(NAV_COOKIE)?.value === "collapsed";

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-(--z-toast) focus:rounded-control focus:bg-card focus:px-3 focus:py-2 focus:shadow-overlay"
      >
        {t("skipToContent")}
      </a>
      <AnimatedBackdrop />
      <FloatingNav defaultCollapsed={collapsed} />
      <main id="main" tabIndex={-1} className="relative mx-auto min-h-dvh w-full max-w-[1600px] pt-24 outline-none">
        <MemberFeeProvider>{children}</MemberFeeProvider>
      </main>
    </>
  );
}
