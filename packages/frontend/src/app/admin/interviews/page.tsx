import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/shared/layout/app-shell";
import { InterviewsView } from "@/features/interviews";

// Route: /admin/interviews (Admin and managers). Thin on purpose: it renders the feature's view.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("interviewsTitle") };
}

export default function InterviewsPage() {
  return (
    <AppShell>
      {/* The view reads the filters from the address, which needs a Suspense boundary. */}
      <Suspense>
        <InterviewsView />
      </Suspense>
    </AppShell>
  );
}
