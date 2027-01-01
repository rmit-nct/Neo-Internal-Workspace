import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/shared/layout/app-shell";
import { OverviewView } from "@/features/admin";

// Route: /admin/overview (Admin only). Thin on purpose: it renders the feature's view.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("overviewTitle") };
}

export default function OverviewPage() {
  return (
    <AppShell>
      <OverviewView />
    </AppShell>
  );
}
