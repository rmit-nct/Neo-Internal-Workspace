import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/shared/layout/app-shell";
import { ProfileView } from "@/features/roster";

// Route: /profile. Every signed-in account sees its own entry and nobody else's.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("profileTitle") };
}

export default function ProfilePage() {
  return (
    <AppShell>
      <ProfileView />
    </AppShell>
  );
}
