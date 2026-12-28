import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/shared/layout/app-shell";
import { ProjectsView } from "@/features/projects";

// Route: /projects. Thin on purpose: it renders the feature's view.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("projectsTitle") };
}

export default function ProjectsPage() {
  return (
    <AppShell>
      <ProjectsView />
    </AppShell>
  );
}
