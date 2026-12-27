import { z } from "zod";
import { apiGet } from "@/shared/lib/api";

const meSchema = z.object({ role: z.enum(["admin", "manager", "member"]) });
const HOME = { admin: "/admin/overview", manager: "/admin/applicants", member: "/" } as const;

/** The first page of the person who is signed in. Fixed addresses only: nothing is read from the URL. */
export const getWorkspaceHome = () => apiGet("/staff/me", meSchema).then(({ role }) => HOME[role]);
