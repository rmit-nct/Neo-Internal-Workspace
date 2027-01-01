import { z } from "zod";

// The task board API's JSON (packages/api/tasks.mjs), checked before any screen uses it.
export const taskStatuses = ["todo", "in_progress", "waiting", "done"] as const;
const status = z.enum(taskStatuses);
export type TaskStatusKey = z.output<typeof status>;

const itemSchema = z.object({
  id: z.string().min(1),
  /** The lead attaches, the person who does the task hands in evidence. */
  kind: z.enum(["attachment", "evidence"]),
  name: z.string(),
  /** Empty for a file. */
  url: z.url({ protocol: /^https?$/ }).nullable(),
  /** Bytes. Empty for a link. */
  size: z.number().int().nullable(),
});
export type TaskItem = z.output<typeof itemSchema>;

const reviewSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["approved", "returned"]),
  comment: z.string(),
  at: z.string(),
  /** Empty when the reviewer is no longer on this semester's roster. */
  reviewer: z.string().nullable(),
});

const taskSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  description: z.string(),
  dueAt: z.string(),
  status,
  /** Empty after that person left the team. */
  assigneeId: z.string().nullable(),
  /** The signed-in person does this task. */
  mine: z.boolean(),
  items: z.array(itemSchema),
  /** Newest first. */
  reviews: z.array(reviewSchema),
});
export type Task = z.output<typeof taskSchema>;
export const boardSchema = z.object({ isLead: z.boolean(), items: z.array(taskSchema) });
export type Board = z.output<typeof boardSchema>;
export const savedSchema = z.object({ id: z.string().min(1) });

export type TaskInput = { title: string; description: string; dueAt: string; assigneeId: string };
/** Something to attach: a file from this computer or a web address. */
export type NewItem = File | string;

/** Who can take each step, and where it leads. The same table as in packages/api/tasks.mjs, which decides again. */
const steps = {
  start: { who: "assignee", from: "todo", to: "in_progress" },
  submit: { who: "assignee", from: "in_progress", to: "waiting" },
  putBack: { who: "assignee", from: "in_progress", to: "todo" },
  approve: { who: "lead", from: "waiting", to: "done" },
  return: { who: "lead", from: "waiting", to: "in_progress" },
  withdraw: { who: "assignee", from: "waiting", to: "in_progress" },
} as const;
export type Step = keyof typeof steps;
export const undoOf: Partial<Record<Step, Step>> = { start: "putBack", putBack: "start", submit: "withdraw" };

export function stepsFor(task: Task, isLead: boolean): Step[] {
  return (Object.keys(steps) as Step[]).filter((name) => steps[name].from === task.status && (steps[name].who === "lead" ? isLead : task.mine));
}
export const stepTo = (task: Task, isLead: boolean, column: TaskStatusKey) => stepsFor(task, isLead).find((name) => steps[name].to === column);

export const itemsOf = (task: Task, kind: TaskItem["kind"]) => task.items.filter((item) => item.kind === kind);
export const isOverdue = (task: Task) => (task.status === "todo" || task.status === "in_progress") && new Date(task.dueAt).getTime() < Date.now();
/** The lead sent it back and it was not handed in again yet. */
export const isReturned = (task: Task) => task.status === "in_progress" && task.reviews[0]?.decision === "returned";

// The same limits as packages/api/tasks.mjs.
export const ITEMS_MAX = 10;
export const FILE_MAX_BYTES = 10 * 1024 * 1024;
export const FILE_TYPES = [".pdf", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".docx", ".xlsx", ".pptx", ".txt", ".md", ".csv", ".zip"];
export const isWebAddress = (text: string) => text.length <= 500 && URL.canParse(text) && /^https?:$/.test(new URL(text).protocol);
