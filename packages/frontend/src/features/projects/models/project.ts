import { z } from "zod";

// The projects API's JSON (packages/api/projects.mjs), checked before any screen uses it.
export const projectStatuses = ["planning", "active", "paused", "done"] as const;
const status = z.enum(projectStatuses);
export type ProjectStatusKey = z.output<typeof status>;

export const linkKinds = ["meeting", "resource"] as const;
const linkSchema = z.object({ kind: z.enum(linkKinds), label: z.string(), url: z.url({ protocol: /^https?$/ }) });
export type ProjectLink = z.output<typeof linkSchema>;

const summarySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  description: z.string(),
  status,
  /** "owner/name" on GitHub. */
  repo: z.string().nullable(),
  leadName: z.string(),
  memberCount: z.number().int().positive(),
});
export const projectListSchema = z.object({ items: z.array(summarySchema) });
export type ProjectSummary = z.output<typeof summarySchema>;

export const projectSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  description: z.string(),
  status,
  repo: z.string().nullable(),
  links: z.array(linkSchema),
  leadId: z.string(),
  /** The whole team. The lead comes first. */
  members: z.array(z.object({ id: z.string(), fullName: z.string() })),
});
export type Project = z.output<typeof projectSchema>;

export const savedProjectSchema = z.object({ id: z.string().min(1) });

/** What the form sends. The server adds the lead to the team. */
export type ProjectInput = Pick<Project, "name" | "description" | "status" | "links" | "leadId"> & { repo: string; memberIds: string[] };

export const githubActivitySchema = z.object({
  /** Anything but "ready" is GitHub's problem, not the project's: the rest of the page still works. */
  status: z.enum(["ready", "notFound", "rateLimited", "failed"]),
  commits: z.array(
    z.object({ sha: z.string(), message: z.string(), author: z.string(), date: z.string(), branch: z.string().nullable(), url: z.string() }),
  ),
  pulls: z.array(
    z.object({ number: z.number(), title: z.string(), author: z.string(), state: z.enum(["open", "merged", "closed"]), date: z.string(), url: z.string() }),
  ),
});
export type GithubActivity = z.output<typeof githubActivitySchema>;
