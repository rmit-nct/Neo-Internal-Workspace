import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppShell } from "@/shared/layout/app-shell";
import { ProjectView } from "@/features/projects";

// Route: /projects/<id>. The title stays general: the server only names a project to people who may see it.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("projectsTitle") };
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AppShell>
      <ProjectView id={id} />
    </AppShell>
  );
}
