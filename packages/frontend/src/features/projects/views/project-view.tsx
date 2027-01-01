"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowSquareOut, GithubLogo, LinkSimple, MagnifyingGlass, PencilSimple, VideoCamera, WarningCircle } from "@phosphor-icons/react";
import { initials } from "@/shared/lib/format";
import { TaskBoard } from "@/features/tasks";
import { MemberSignIn } from "@/shared/components/member-sign-in";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { GithubActivity } from "../components/github-activity";
import { PageMessage } from "@/shared/components/page-message";
import { ProjectFormSheet } from "../components/project-form-sheet";
import { ProjectStatus } from "../components/project-status";
import { useCanManage } from "../hooks/use-can-manage";
import { useResource } from "@/shared/hooks/use-resource";
import { fetchProject } from "../services/projects-service";
import type { Project, ProjectLink } from "../models/project";

// Figma T02: lead, team, repository and shared resources, then what happened on GitHub.
export function ProjectView({ id }: { id: string }) {
  const t = useTranslations("projects");
  const { state, reload } = useResource(useCallback((signal: AbortSignal) => fetchProject(id, signal), [id]));
  const canManage = useCanManage();
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);

  if (state.status === "error" && state.failure === "signin") return <MemberSignIn />;
  const missing = state.status === "error" && state.failure === "notFound";

  return (
    <div className="px-4 pb-12 md:px-8">
      <Button asChild variant="ghost" size="sm" className="mb-2">
        <Link href="/projects"><ArrowLeft aria-hidden />{t("back")}</Link>
      </Button>

      {state.status === "loading" && (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t("loadingOne")}</span>
          <div aria-hidden className="flex flex-col gap-4">
            <Skeleton className="h-36 rounded-box" />
            <Skeleton className="h-64 rounded-box" />
          </div>
        </div>
      )}
      {state.status === "error" && (
        <PageMessage
          role={missing ? "status" : "alert"}
          Icon={missing ? MagnifyingGlass : WarningCircle}
          title={t(missing ? "missing.title" : "error.titleOne")}
          hint={t(missing ? "missing.hint" : state.failure === "rateLimited" ? "error.rateLimited" : "error.hint")}
        >
          {!missing && <Button variant="outline" onClick={reload}>{t("retry")}</Button>}
        </PageMessage>
      )}
      {state.status === "ready" && (
        <>
          <header className="surface-tile flex flex-col gap-6 rounded-box border p-4 sm:p-5 md:flex-row md:items-end md:justify-between md:p-8">
            <div className="flex min-w-0 flex-col gap-2">
              <ProjectStatus status={state.data.status} surface="tile" />
              <h1 translate="no" className="text-2xl font-bold break-words">{state.data.name}</h1>
              {state.data.description && (
                <p className="max-w-[70ch] text-md break-words whitespace-pre-line text-muted-foreground">{state.data.description}</p>
              )}
            </div>
            {canManage && (
              <Button ref={editButton} size="lg" className="shrink-0 bg-foreground text-background hover:bg-foreground/90" onClick={() => setEditing(true)}>
                <PencilSimple aria-hidden />
                {t("edit")}
              </Button>
            )}
          </header>
          <Details project={state.data} />
          <TaskBoard projectId={state.data.id} projectName={state.data.name} members={state.data.members} />
          {state.data.repo && (
            <section className="glass-table mt-4 flex flex-col gap-4 rounded-box border p-5 md:p-8">
              <h2 className="text-xl font-bold">{t("github.title")}</h2>
              {/* A new repository starts over, so the old one's activity never shows under the new name. */}
              <GithubActivity key={state.data.repo} projectId={state.data.id} />
            </section>
          )}
          {canManage && <ProjectFormSheet project={state.data} open={editing} onOpenChange={setEditing} onSaved={reload} returnFocus={editButton} />}
        </>
      )}
    </div>
  );
}

function Details({ project }: { project: Project }) {
  const t = useTranslations("projects.detail");
  const lead = project.members.find((member) => member.id === project.leadId);
  const others = project.members.filter((member) => member.id !== project.leadId);
  const of = (kind: ProjectLink["kind"]) => project.links.filter((link) => link.kind === kind);
  return (
    <section className="glass-table mt-4 grid gap-6 rounded-box border p-5 md:grid-cols-2 md:p-8">
      <Block title={t("lead")}>{lead && <Person name={lead.fullName} />}</Block>
      <Block title={t("members", { count: others.length })}>
        {others.length > 0 ? (
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {others.map((member) => <li key={member.id}><Person name={member.fullName} /></li>)}
          </ul>
        ) : <None>{t("noMembers")}</None>}
      </Block>
      <Block title={t("repo")}>
        {project.repo ? <External href={`https://github.com/${project.repo}`} Icon={GithubLogo}>{project.repo}</External> : <None>{t("noRepo")}</None>}
      </Block>
      <Block title={t("resources")}><Links links={of("resource")} Icon={LinkSimple} none={t("noResources")} /></Block>
      <Block title={t("meetings")}><Links links={of("meeting")} Icon={VideoCamera} none={t("noMeetings")} /></Block>
    </section>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h2 className="text-sm text-muted-foreground">{title}</h2>
      {children}
    </div>
  );
}

const None = ({ children }: { children: ReactNode }) => <p className="text-muted-foreground">{children}</p>;

function Person({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar aria-hidden>
        <AvatarFallback className="bg-muted text-sm font-semibold text-foreground">{initials(name)}</AvatarFallback>
      </Avatar>
      <span translate="no" className="min-w-0 font-medium break-words">{name}</span>
    </span>
  );
}

function Links({ links, Icon, none }: { links: ProjectLink[]; Icon: typeof LinkSimple; none: string }) {
  if (links.length === 0) return <None>{none}</None>;
  return (
    <ul className="flex flex-col gap-2">
      {links.map((link, index) => <li key={index}><External href={link.url} Icon={Icon}>{link.label}</External></li>)}
    </ul>
  );
}

function External({ href, Icon, children }: { href: string; Icon: typeof LinkSimple; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-2 font-medium text-link underline-offset-4 hover:underline">
      <Icon className="size-5 shrink-0" aria-hidden />
      <span translate="no" className="min-w-0 break-words">{children}</span>
      <ArrowSquareOut className="size-4 shrink-0" aria-hidden />
    </a>
  );
}
