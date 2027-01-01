import { z } from "zod";

/** The departments that recruit, in the order the app always shows them. */
export const departments = ["tech", "hr", "marcom"] as const;
export const departmentSchema = z.enum(departments);
export type Department = (typeof departments)[number];
