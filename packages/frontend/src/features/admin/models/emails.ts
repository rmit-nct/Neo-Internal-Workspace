import { z } from "zod";

// GET /staff/emails: the texts of the emails, and the part under every email.
export const templateKeys = ["cvPassed", "cvNotPassed", "interviewConfirmation", "accepted", "notAccepted"] as const;
export type TemplateKey = (typeof templateKeys)[number];

const text = z.object({ subject: z.string(), message: z.string() });
export type EmailText = z.output<typeof text>;

export const templateSchema = text.extend({
  key: z.enum(templateKeys),
  isDefault: z.boolean(),
  updatedAt: z.string().nullable(),
  placeholders: z.array(
    z.object({
      name: z.string(),
      /** The message needs at least one placeholder of every group. null: not needed. */
      requiredGroup: z.string().nullable(),
      inSubject: z.boolean(),
    }),
  ),
});
export type EmailTemplate = z.output<typeof templateSchema>;
export type Placeholder = EmailTemplate["placeholders"][number];

export const signatureSchema = z.object({
  clubName: z.string(),
  campus: z.string(),
  address: z.string(),
  links: z.array(z.object({ label: z.string(), url: z.string() })),
  officers: z.array(z.object({ name: z.string(), title: z.string(), email: z.string(), phone: z.string() })),
});
export type Signature = z.output<typeof signatureSchema>;

const limitNames = ["subject", "message", "clubName", "campus", "address", "links", "label", "url", "officers", "name", "title", "email", "phone"] as const;
const limitsSchema = z.record(z.enum(limitNames), z.number());
/** The most characters of a text, and the most rows of links and officers. */
export type Limits = z.output<typeof limitsSchema>;

export const emailsSchema = z.object({
  templates: z.array(templateSchema),
  signature: signatureSchema,
  /** Goes above a confirmation by itself, when someone's time or room changed. */
  updateNotice: z.object({ subjectPrefix: z.string(), message: z.string() }),
  limits: limitsSchema,
});
export type Emails = z.output<typeof emailsSchema>;

export const previewSchema = z.object({ subject: z.string(), html: z.string(), text: z.string() });
export type EmailPreview = z.output<typeof previewSchema>;

export const testSentSchema = z.object({ sentTo: z.string() });
