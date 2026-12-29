import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/shared/layout/app-shell";
import { WorkshopsView } from "@/features/workshops";

// Route: /workshops. Everyone signed in sees the published schedule; Admin and the Tech Manager also manage it here.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("workshopsTitle") };
}

export default function WorkshopsPage() {
  return (
    <AppShell>
      <WorkshopsView />
    </AppShell>
  );
}
