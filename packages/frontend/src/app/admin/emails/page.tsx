import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/shared/layout/app-shell";
import { EmailsView } from "@/features/admin";

// Route: /admin/emails (Admin only). Thin on purpose: it renders the feature's view.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("emailsTitle") };
}

export default function EmailsPage() {
  return (
    <AppShell>
      {/* The view reads ?email= from the address, which needs a Suspense boundary. */}
      <Suspense>
        <EmailsView />
      </Suspense>
    </AppShell>
  );
}
