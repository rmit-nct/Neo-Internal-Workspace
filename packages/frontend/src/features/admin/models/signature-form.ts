import type { Signature } from "./emails";

// The rows of links and officers while they are edited. Every row has an id of its own, so React keeps the right
// field (and the keyboard focus) when rows change places.

type Row<T> = T & { id: number };
export type LinkRow = Row<Signature["links"][number]>;
export type OfficerRow = Row<Signature["officers"][number]>;
export type SignatureDraft = Omit<Signature, "links" | "officers"> & { links: LinkRow[]; officers: OfficerRow[] };

let lastId = 0;
export const withId = <T extends object>(row: T): Row<T> => ({ ...row, id: ++lastId });

export const toDraft = (signature: Signature): SignatureDraft => ({
  ...signature,
  links: signature.links.map(withId),
  officers: signature.officers.map(withId),
});

/** What is sent: the rows in their order, also the empty ones, so that "officers[1]" means the second row on the page. */
export const toSignature = ({ clubName, campus, address, links, officers }: SignatureDraft): Signature => ({
  clubName,
  campus,
  address,
  links: links.map(({ label, url }) => ({ label, url })),
  officers: officers.map(({ name, title, email, phone }) => ({ name, title, email, phone })),
});

/** Moves the row at `from` by one place, up (-1) or down (1). */
export function moveRow<T>(rows: T[], from: number, by: -1 | 1): T[] {
  const next = [...rows];
  [next[from], next[from + by]] = [next[from + by], next[from]];
  return next;
}
