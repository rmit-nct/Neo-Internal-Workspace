import { z } from "zod";
import { apiGet } from "@/shared/lib/api";
import { WORKSPACE_HOME } from "@/shared/lib/workspace-home";

const meSchema = z.object({ role: z.enum(["admin", "manager", "member"]) });

/** The first page of the person who is signed in. Fixed addresses only: nothing is read from the URL. */
export const getWorkspaceHome = () => apiGet("/staff/me", meSchema).then(({ role }) => WORKSPACE_HOME[role]);
