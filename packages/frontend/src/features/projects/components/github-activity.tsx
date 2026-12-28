"use client";

import { useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import { GitCommit, GitPullRequest } from "@phosphor-icons/react";
import { formatDate, toVietnamDay } from "@/shared/lib/format";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { useResource } from "@/shared/hooks/use-resource";
import { fetchGithubActivity } from "../services/projects-service";

// Loads on its own, so a slow or failing GitHub never holds back the project page.
export function GithubActivity({ projectId }: { projectId: string }) {
  const t = useTranslations("projects.github");
  const { state, reload } = useResource(useCallback((signal: AbortSignal) => fetchGithubActivity(projectId, signal), [projectId]));

  if (state.status === "loading")
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t("loading")}</span>
        <Skeleton aria-hidden className="h-48 rounded-box" />
      </div>
    );

  const problem = state.status === "error" ? "failed" : state.data.status === "ready" ? null : state.data.status;
  if (problem || state.status === "error")
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-muted-foreground">{t(`problem.${problem ?? "failed"}`)}</p>
        <Button variant="outline" size="sm" onClick={reload}>{t("retry")}</Button>
      </div>
    );

  const { commits, pulls } = state.data;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="flex min-w-0 flex-col gap-2">
        <h3 className="font-semibold">{t("commits")}</h3>
        {commits.length === 0 && <p className="text-muted-foreground">{t("noCommits")}</p>}
        <ul className="flex flex-col gap-1.5">
          {commits.map((commit) => (
            <Entry key={commit.sha} Icon={GitCommit} url={commit.url} title={commit.message} author={commit.author} date={commit.date} detail={commit.branch} />
          ))}
        </ul>
      </section>
      <section className="flex min-w-0 flex-col gap-2">
        <h3 className="font-semibold">{t("pulls")}</h3>
        {pulls.length === 0 && <p className="text-muted-foreground">{t("noPulls")}</p>}
        <ul className="flex flex-col gap-1.5">
          {pulls.map((pull) => (
            <Entry key={pull.number} Icon={GitPullRequest} url={pull.url} title={`#${pull.number} ${pull.title}`} author={pull.author} date={pull.date} state={t(`pullState.${pull.state}`)} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function Entry({ Icon, url, title, author, date, detail, state }: {
  Icon: typeof GitCommit;
  url: string;
  title: string;
  author: string;
  date: string;
  detail?: string | null;
  state?: string;
}) {
  const locale = useLocale();
  return (
    <li className="glass-row flex min-w-0 gap-3 rounded-box border p-3">
      <Icon className="mt-0.5 size-5 shrink-0 text-link" aria-hidden />
      <div className="flex min-w-0 flex-col gap-0.5">
        <a href={url} target="_blank" rel="noreferrer" translate="no" className="font-medium break-words underline-offset-4 hover:underline">{title}</a>
        <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
          <span translate="no">{author}</span>
          <span className="tabular">{formatDate(toVietnamDay(date), locale)}</span>
          {detail && <span translate="no" className="break-all">{detail}</span>}
          {state && <span className="font-medium text-foreground">{state}</span>}
        </p>
      </div>
    </li>
  );
}
