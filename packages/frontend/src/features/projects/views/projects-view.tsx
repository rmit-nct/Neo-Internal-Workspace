"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Kanban, Plus, WarningCircle } from "@phosphor-icons/react";
import { MemberSignIn } from "@/shared/components/member-sign-in";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { PageMessage } from "@/shared/components/page-message";
import { ProjectFormSheet } from "../components/project-form-sheet";
import { ProjectStatus } from "../components/project-status";
import { useCanManage } from "../hooks/use-can-manage";
import { useResource } from "@/shared/hooks/use-resource";
import { fetchProjects } from "../services/projects-service";
import type { ProjectSummary } from "../models/project";

// Figma T01. The Tech Manager sees every project of the semester, a member only their own: the server decides.
export function ProjectsView() {
  const t = useTranslations("projects");
  const router = useRouter();
  const { state, reload } = useResource(fetchProjects);
  const canManage = useCanManage();
  const [creating, setCreating] = useState(false);
  const createButton = useRef<HTMLButtonElement>(null);

  if (state.status === "error" && state.failure === "signin") return <MemberSignIn />;

  return (
    <div className="px-4 pb-12 md:px-8">
      <header className="surface-tile flex flex-col gap-6 rounded-box border p-4 sm:p-5 md:flex-row md:items-end md:justify-between md:p-8">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-sm font-medium text-muted-foreground">{t("semester")}</p>
          <h1 className="text-2xl font-bold">{t("title")}</h1>
          <p className="max-w-[52ch] text-md text-muted-foreground">{t(canManage ? "descriptionManager" : "description")}</p>
        </div>
        {canManage && state.status === "ready" && (
          <Button ref={createButton} size="lg" className="bg-foreground text-background hover:bg-foreground/90" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            {t("create")}
          </Button>
        )}
      </header>

      <div className="mt-4">
        {state.status === "loading" && (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t("loading")}</span>
            <div aria-hidden className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-52 rounded-box" />)}
            </div>
          </div>
        )}
        {state.status === "error" && (
          <PageMessage role="alert" Icon={WarningCircle} title={t("error.title")} hint={t(state.failure === "rateLimited" ? "error.rateLimited" : "error.hint")}>
            <Button variant="outline" onClick={reload}>{t("retry")}</Button>
          </PageMessage>
        )}
        {state.status === "ready" &&
          (state.data.length === 0 ? (
            <PageMessage Icon={Kanban} title={t("empty.title")} hint={t(canManage ? "empty.manager" : "empty.member")} />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {state.data.map((project) => <ProjectCard key={project.id} project={project} />)}
            </ul>
          ))}
      </div>

      {canManage && (
        <ProjectFormSheet open={creating} onOpenChange={setCreating} onSaved={(id) => router.push(`/projects/${id}`)} returnFocus={createButton} />
      )}
    </div>
  );
}

function ProjectCard({ project }: { project: ProjectSummary }) {
  const t = useTranslations("projects");
  return (
    <li className="glass-table flex min-w-0 flex-col gap-3 rounded-box border p-5">
      <ProjectStatus status={project.status} />
      <h2 translate="no" className="text-xl font-bold break-words">{project.name}</h2>
      {project.description && <p className="line-clamp-2 break-words text-muted-foreground">{project.description}</p>}
      <p className="text-muted-foreground">
        {t("leadAndCount", { name: project.leadName, count: project.memberCount })}
      </p>
      <Button asChild variant="outline" className="mt-auto self-start">
        <Link href={`/projects/${project.id}`} aria-label={t("openNamed", { name: project.name })}>{t("open")}</Link>
      </Button>
    </li>
  );
}
