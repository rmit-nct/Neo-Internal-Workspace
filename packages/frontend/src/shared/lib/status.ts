// One place maps every status to its look (docs/THEME.md, "Status colour system"). Pages never pick a status colour.
//
// Colour has a job: yellow means "a decision is waiting" and is the only solid fill, so the eye lands on what
// needs action. Finished work is quiet: a teal disc with a check, a coral disc with a cross, the word in the same colour.
export type StatusTone = "pending" | "approved" | "rejected" | "neutral" | "info";

export type StatusKey = "pending" | "approved" | "rejected";

// Where the mark sits: on the page's own surfaces, or on a navy tile (band, sheet header).
export type StatusSurface = "default" | "tile";

export const statusTone: Record<StatusKey, StatusTone> = {
  pending: "pending",
  approved: "approved",
  rejected: "rejected",
};

// The colour of the written word. Pending reads in the body colour: the yellow glyph already carries the signal.
export const statusWord: Record<StatusSurface, Record<StatusTone, string>> = {
  default: {
    pending: "text-foreground",
    approved: "text-status-approved-fg",
    rejected: "text-status-rejected-fg",
    neutral: "text-muted-foreground",
    info: "text-status-info-fg",
  },
  tile: {
    pending: "text-on-tile",
    approved: "text-on-tile-approved",
    rejected: "text-on-tile-rejected",
    neutral: "text-on-tile-soft",
    info: "text-on-tile-approved",
  },
};

// The glyph: for pending a yellow disc behind a navy half ring; for the rest the colour of a filled icon.
export const statusGlyph: Record<StatusSurface, Record<StatusTone, string>> = {
  default: {
    pending: "bg-status-pending-bg text-status-pending-fg",
    approved: "text-status-approved-fg",
    rejected: "text-status-rejected-fg",
    neutral: "text-status-neutral-fg",
    info: "text-status-info-fg",
  },
  tile: {
    pending: "bg-on-tile-pending text-tile",
    approved: "text-on-tile-approved",
    rejected: "text-on-tile-rejected",
    neutral: "text-on-tile-soft",
    info: "text-on-tile-approved",
  },
};

// The edge colour of a block that belongs to one status (decision cards in the detail panel).
export const toneEdge: Record<StatusTone, string> = {
  pending: "border-l-status-pending-bg",
  approved: "border-l-status-approved-fg",
  rejected: "border-l-status-rejected-fg",
  neutral: "border-l-status-neutral-fg",
  info: "border-l-status-info-fg",
};

// Yellow is "a decision is waiting": the count badge (navigation, column headers) and the left edge of a
// row that waits. Both are pending marks, the only places besides the pending glyph where yellow appears.
export const waitingBadge = "bg-status-pending-bg font-semibold text-status-pending-fg";
export const waitingEdge = "shadow-[inset_3px_0_0_var(--status-pending-bg)]";

// Marks on a navy tile (split bars in the page band).
export const toneOnTile: Record<StatusKey, string> = {
  pending: "bg-on-tile-pending",
  approved: "bg-on-tile-approved",
  rejected: "bg-on-tile-rejected",
};
export const toneTextOnTile: Record<StatusKey, string> = {
  pending: "text-on-tile-pending",
  approved: "text-on-tile-approved",
  rejected: "text-on-tile-rejected",
};
