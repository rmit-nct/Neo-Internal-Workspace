import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/shared/layout/app-shell";
import { AdminHomeView } from "@/features/admin";

// Route: /admin. Sign in here, then go to the first page of your role.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing.pages");
  return { title: t("signInTitle") };
}

export default function AdminPage() {
  return (
    <AppShell>
      <AdminHomeView />
    </AppShell>
  );
}
