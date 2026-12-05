import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/shared/layout/app-shell";
import { ApplicantsView } from "@/features/recruitment";

// Route: /admin/applicants. Thin on purpose: it renders the feature's view.
// No sign-in exists yet, so the page shows the Admin view to anyone who opens it.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("applicantsTitle") };
}

export default async function ApplicantsPage() {
  return (
    <AppShell>
      {/* The view reads ?applicant= from the address, which needs a Suspense boundary. */}
      <Suspense>
        <ApplicantsView />
      </Suspense>
    </AppShell>
  );
}
