// SQL for the tables email_template and email_signature. The modules that send emails use loadEmailSettings.

import { DEFAULT_SIGNATURE, DEFAULT_TEMPLATES } from "./emails.defaults.mjs";

/**
 * All templates as { key: { subject, message } } and the signature: what Admin saved, or else the
 * default. Load it once per run, so that everyone in one run gets the same text.
 */
export async function loadEmailSettings(sql) {
  const templates = { ...DEFAULT_TEMPLATES };
  for (const { key, subject, message } of await listSavedTemplates(sql)) templates[key] = { subject, message };
  return { templates, signature: await findSignature(sql) };
}

/** Only the templates that Admin changed: [{ key, subject, message, updatedAt }]. */
export const listSavedTemplates = (sql) =>
  sql(`SELECT key, subject, message, updated_at AS "updatedAt" FROM niw_private.email_template`);

export async function findSignature(sql) {
  const [row] = await sql("SELECT content FROM niw_private.email_signature");
  return { ...DEFAULT_SIGNATURE, ...row?.content };
}

export async function saveTemplate(sql, key, { subject, message }, staffId) {
  await sql(
    `INSERT INTO niw_private.email_template(key, subject, message, updated_by) VALUES ($1, $2, $3, $4)
     ON CONFLICT (key) DO UPDATE SET subject=excluded.subject, message=excluded.message, updated_by=excluded.updated_by, updated_at=now()`,
    [key, subject, message, staffId],
  );
}

/** After this the default is used again. */
export const deleteTemplate = (sql, key) => sql("DELETE FROM niw_private.email_template WHERE key=$1", [key]);

export async function saveSignature(sql, signature, staffId) {
  await sql(
    `INSERT INTO niw_private.email_signature(content, updated_by) VALUES ($1::jsonb, $2)
     ON CONFLICT (only_one) DO UPDATE SET content=excluded.content, updated_by=excluded.updated_by, updated_at=now()`,
    [JSON.stringify(signature), staffId],
  );
}
