# NCT Internal Workspace: THEME

Version 1.0. Values for every page of the app: colour, type, space, shape, motion and layers. Rules, layout, components and behaviour are in [DESIGN.md](DESIGN.md).

Precedence when documents disagree: the SRS, then the `SPEC-*.md` file of the page, then DESIGN.md, then this file. A value that the stylesheet and this file disagree on is a defect in this file, unless the stylesheet breaks a rule written here.

Rule format: every rule states its reason (**Why**) and, where it can be measured, a **Pass** criterion.

## 1. Source of truth

### 1.1 One stylesheet

- **Define every token once, in `packages/frontend/src/app/globals.css`** (`:root`, `.dark` and `@theme inline`). **Why:** a second copy drifts. **Pass:** `node docs/tools/theme-check.mjs tokens` reports zero differences.
- **Use no colour, size, radius, shadow, duration or layer literal in a component.** Use the Tailwind utilities that the tokens generate (`bg-card`, `text-muted-foreground`, `rounded-control`). **Why:** a literal escapes every theme change and every contrast check. **Pass:** a search of `src` outside `globals.css` finds no hex value, no `rgb(` and no `px` radius.
- **Allow one literal pair: the browser chrome colour (`themeColor`) in the root layout**, because the platform needs a literal. **Why:** the metadata API takes a string, not a variable. **Pass:** the two literals equal `--background` in light and dark.
- **Change this file in the same pull request as the stylesheet.** **Why:** the two are one contract. **Pass:** the token check passes on the pull request.

### 1.2 Regenerating the checks

| Command (repository root) | Effect |
|---|---|
| `node docs/tools/theme-check.mjs contrast` | prints every contrast pair measured from the stylesheet; exit code 1 on a failing pair |
| `node docs/tools/theme-check.mjs contrast --write` | rewrites the generated block in section 6 |
| `node docs/tools/theme-check.mjs tokens` | lists tokens missing from this file, tokens named here or in DESIGN.md that the stylesheet lacks, and colour aliases that do not mirror their base token |

- **Never edit the generated block by hand.** **Why:** the numbers must come from the stylesheet. **Pass:** `contrast --write` produces no diff on a clean tree.

## 2. Colour

### 2.1 Character

- **Start the app from a calm, cool palette.** Surfaces are desaturated blues derived from the navy; the navy carries text and the main action; teal carries links and focus; yellow marks a waiting decision. A page may add colour; add it as a token, with its contrast pairs, first. **Why:** most of the app is a weekly tool, and quiet surfaces keep status colour readable. **Pass:** every colour in use is a token in this file.
- **Never use pure black, pure white or a beige or warm-grey surface.** **Why:** the brand is navy and teal; neutral extremes read as default styling. **Pass:** the stylesheet holds no `#000`, `#FFF` or warm-grey value.
- **Use gradients, blur and glass wherever they help the design.** They lower text contrast and cost battery on phones, so check the text over them (sections 4.2 and 6) and give a blurred layer a solid fallback. **Why:** colour depth and layering are part of the look, and the cost is manageable when it is measured. **Pass:** the contrast tables pass with the layer in place.

### 2.2 Brand colours

Taken from the official logo. The tokens are for shapes, plates and illustrations, not for text.

| Token | Hex | Role | Never |
|---|---|---|---|
| `--brand-navy` | `#202944` | source of text, primary button and active navigation item (light mode), chart series 1 | |
| `--brand-teal` | `#5095AA` | shapes, tints, chart series 2 | text (3.38:1 on white); white text on it |
| `--brand-yellow` | `#F7B73A` | the waiting-decision mark: pending status, count badges, the edge of a waiting row; the logo's extrusion under the navigation bar (`--shadow-brand`); chart series 3 in dark mode | text on a light surface (1.78:1 on white) |

### 2.3 Extension colours

The logo palette has no red and no green, and the app must express rejected, failed and finished work without relying on hue alone.

| Token | Hex | Role | Text-safe variant |
|---|---|---|---|
| `--brand-coral` | `#D2553F` | rejected, destructive, error; chart series 5 | `--destructive` (`#B03A2A` light, `#F9A894` dark) |
| `--brand-leaf` | `#2F8A5E` | chart series 4 only | none; Leaf is never text and never a status colour |

- **Use Leaf in charts only.** **Why:** three tinted pills (yellow, green, red) read as a stock traffic-light set, and white text on Leaf fails (4.27:1). **Pass:** no component other than a chart references `--brand-leaf` or `--chart-4`.
- **Use the base shade of teal and coral for shapes and charts; use the text-safe variants for text.** **Why:** the base shades fail 4.5:1 as text. **Pass:** contrast tables in section 6 cover every text colour.

### 2.4 Surface ramps and elevation

Each step is lighter than the one below it in both modes, so a raised surface reads as raised without a heavy shadow.

| Layer | Token | Light | Dark |
|---|---|---|---|
| Page canvas | `--background` | `#E8F0FB` | `#1B2647` |
| Card, table, panel, sheet, dialog, menu | `--card`, `--popover` | `#F8FBFF` | `#25315A` |
| Subtle fill, table header, track | `--muted`, `--secondary` | `#DDE8F6` | `#2F3C69` |
| Hover, selected, highlighted | `--accent` | `#D3E6F2` | `#2B4A66` |
| Logo and document plate | `--plate` | `#F5F9FD` | `#F5F9FD` |

- **Express elevation with the lightness step, a 1px border (`--border`) and at most the shadows in section 8 (two, plus the brand shadow of the navigation bar).** **Why:** a flat, bordered card stays crisp on both modes and costs no blur. **Pass:** the stylesheet defines exactly three shadow tokens.
- **Keep `--plate` pale in both modes.** **Why:** the logo file has thin white seams that show on a dark surface, and scanners and PDF pages need a light ground. **Pass:** the logo, the QR code and the document preview sit on `--plate`.
- **Draw the backdrop of sheets and dialogs with `--scrim`.** **Why:** a navy-tinted scrim keeps the palette; pure black would break it. **Pass:** `--scrim` is the only backdrop colour.

## 3. Semantic tokens

Names follow the shadcn/ui token contract, so installed components take the theme without edits. Values are hex rather than shadcn's default `oklch`, because every value is measured for contrast and matched to the brand hexes. Rows marked **added** extend the contract.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | `#E8F0FB` | `#1B2647` | page canvas |
| `--foreground` | `#202944` | `#E8F0FB` | body text, headings, icons |
| `--card` | `#F8FBFF` | `#25315A` | cards, tables, panels, sheets, dialogs |
| `--card-foreground` | `#202944` | `#E8F0FB` | text on `--card` |
| `--popover` | `#F8FBFF` | `#25315A` | menus, selects, popovers |
| `--popover-foreground` | `#202944` | `#E8F0FB` | text on `--popover` |
| `--primary` | `#202944` | `#E8F0FB` | the one main action of a view; the active navigation item |
| `--primary-foreground` | `#F5F9FD` | `#202944` | text on `--primary` |
| `--primary-hover` **added** | `#2E3B63` | `#C6D6EA` | primary button hover fill |
| `--secondary` | `#DDE8F6` | `#2F3C69` | secondary button fill |
| `--secondary-foreground` | `#202944` | `#E8F0FB` | text on `--secondary` |
| `--muted` | `#DDE8F6` | `#2F3C69` | table header row, tracks, subtle fills |
| `--muted-foreground` | `#44506E` | `#BAC5DE` | secondary text, captions, metadata |
| `--accent` | `#D3E6F2` | `#2B4A66` | hovered row, highlighted menu item, selected row (a surface, never text) |
| `--accent-foreground` | `#202944` | `#E8F0FB` | text on `--accent` |
| `--link` **added** | `#386876` | `#8CC6D6` | links, text buttons, approved text, focus ring source |
| `--destructive` | `#B03A2A` | `#F9A894` | destructive button fill, error text, error border |
| `--destructive-foreground` **added** | `#F9FBFD` | `#1B2647` | text on a filled destructive button |
| `--border` | `rgba(32, 41, 68, 0.14)` | `rgba(227, 237, 249, 0.14)` | dividers, card edges, table lines (decorative only) |
| `--input` | `#74829D` | `#8391B6` | edges of inputs, selects, checkboxes, outline buttons (must reach 3:1) |
| `--ring` | `var(--link)` | `var(--link)` | focus ring |
| `--plate` **added** | `#F5F9FD` | `#F5F9FD` | pale plate under the logo, QR code and document preview |
| `--scrim` **added** | `rgba(11, 15, 31, 0.55)` | `rgba(8, 12, 28, 0.62)` | backdrop behind sheets and dialogs |
| `--chart-1` | `#202944` | `#E8F0FB` | chart series 1 |
| `--chart-2` | `#5095AA` | `#6DB2C7` | chart series 2 |
| `--chart-3` | `#B47A0C` | `#F7B73A` | chart series 3 |
| `--chart-4` | `#2F8A5E` | `#4DB383` | chart series 4 |
| `--chart-5` | `#D2553F` | `#EA7A63` | chart series 5 |

- **Use `--accent` as a surface only; write dark-teal text with `--link`.** **Why:** shadcn components read `--accent` as the hover and selected surface, and the text colour needs its own name. **Pass:** no `text-accent` class in the code.
- **Keep the colour namespace one-to-one with the tokens above.** Tailwind's colour utilities (`bg-card`, `text-link`) come from a generated alias for each token in `@theme inline`. **Why:** one alias per token keeps utilities and variables in step. **Pass:** the token check reports zero aliases that do not mirror their base token.
- **Draw charts on `--card` only.** **Why:** light `--chart-2` reaches 3.25:1 on `--card` but only 2.94:1 on `--background`. **Pass:** the contrast tables list every chart mark on `--card`.
- **Reserve `--border` for decoration; give every control a `--input` edge.** **Why:** `--border` is far below 3:1. **Pass:** an input, checkbox or outline button never uses `--border` as its only edge.
- **Never place an input on a fill darker than `--muted`.** **Why:** `--input` reaches 3.13:1 on `--muted` in light mode, with little margin. **Pass:** inputs sit on `--card`, `--background` or `--muted`.

## 4. Status colour system

Colour has a job: yellow means a decision is waiting, and only that has a fill. Finished work is quiet. Every status is a **progress glyph plus the written word**, with no pill (pattern: the status icons of Linear): the glyph's shape tells the state without colour.

| Token | Light | Dark | Meaning and mark |
|---|---|---|---|
| `--status-pending-bg` / `--status-pending-fg` | `#F7B73A` / `#202944` | `#F7B73A` / `#202944` | someone still has to act. A navy half-filled ring on a yellow disc, then the word in the body colour |
| `--status-approved-fg` | `#386876` | `#8CC6D6` | finished well. A teal disc with a check, then the word in teal |
| `--status-rejected-fg` | `#B03A2A` | `#F9A894` | finished badly or sent back. A coral disc with a cross, then the word in coral |
| `--status-neutral-bg` / `--status-neutral-fg` | `#E1E6EF` / `#3D4763` | `#35426F` / `#D5DCEC` | parked, inactive, not started. A grey pill with the label |
| `--status-info-bg` / `--status-info-fg` | `#D6E8EE` / `#2C5A67` | `#24485C` / `#A8D6E3` | under way, or set for later. A teal pill with the label |

- **Show every status as a written label plus a shape.** Pending, approved and rejected are glyphs (half ring, check, cross) beside the word; neutral and info, when first used, are a grey or teal pill. On a navy tile the glyph and the word take the `--on-tile-*` colours (section 4.1). **Why:** colour alone fails people with colour-vision deficiency (WCAG 2.2 criterion 1.4.1 `[VERIFY]`). **Pass:** every status in a screenshot is readable in greyscale.
- **Pick a status colour only through the shared status helper** (`src/shared/lib/status.ts`). **Why:** one mapping keeps the same status the same colour on every page. **Pass:** no component references a status token (the `status` family in the table above) directly.
- **Add a new status to the table below before using it.** **Why:** an unmapped status invites a one-off colour. **Pass:** every status key in the code appears in the table.

Every status in the app, mapped once. Labels follow the SRS; the SRS wins where it names a status differently.

| Area | Pending (yellow) | Approved (teal) | Rejected (coral) | Neutral (grey) | Info (teal pill) |
|---|---|---|---|---|---|
| Applications per department (BR-09, BR-12) | Pending | Approved | Rejected | Spam | |
| Member fee (BR-21, BR-22) | Unpaid, Needs review | Paid | | | |
| Members (FR-07) | | Active | | Deactivated | |
| Tasks (BR-25, BR-26) | Waiting for review | Done | Returned | To do | In progress |
| Workshop proposals (BR-28, BR-29) | Submitted | Approved | Returned, Rejected | Draft | |
| Workshops (FR-69) | | Published | | Draft | Scheduled |
| Emails (FR-37, FR-67, FR-68) | | Sent | Failed | | Scheduled |
| Registration (FR-11) | | Open | | Closed | Opens on a set date |

### 4.1 Tile surfaces

The workspace's brand signature is a navy tile: the navigation bar, the page band on top of a list page, and the header of a detail sheet. A tile is navy in both modes, so it keeps the brand when the page is dark. Inside a tile the `surface-tile` utility (in the stylesheet) points the semantic tokens at the tile family below, so components inside re-theme without a second set of classes.

| Token | Value (both modes) | Use |
|---|---|---|
| `--tile` | `#202944` | the tile itself (shared with the showcase, section 5) |
| `--on-tile` / `--on-tile-soft` | `#E3EDF9` / `#B4BFD6` | text and secondary text on a tile; `--on-tile` is also the fill of an active item, with `--tile` text |
| `--tile-accent` | `#8CC6D6` | focus ring and links on a tile |
| `--tile-raised` **added** | `#2B3659` | tracks and segmented controls on a tile |
| `--tile-hover` **added** | `#2E4963` | hovered item on a tile |
| `--tile-input` **added** | `#7A87A8` | control edges on a tile (3:1) |
| `--tile-line` **added** | `rgba(227, 237, 249, 0.16)` | the tile's own edge and dividers (decorative only) |
| `--on-tile-pending` / `--on-tile-approved` / `--on-tile-rejected` **added** | `#F7B73A` / `#8CC6D6` / `#F9A894` | status marks and status text on a tile (split bars), picked through the status helper |

- **Use tile surfaces only for the navigation bar, a page band and a sheet header.** **Why:** a signature repeated everywhere stops signing anything. **Pass:** no list row, card or form sits on a tile.
- **Give a tile a `--tile-line` edge.** **Why:** in dark mode the tile is close to `--background` (`#202944` on `#1B2647`), so the edge carries the shape. **Pass:** every tile shows its edge in a dark screenshot.

### 4.2 Glass layers

A glass layer is a see-through version of a tile or of the card, with the page blurred behind it. It shows that a layer floats over the work.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--glass-tile` **added** | `rgba(32, 41, 68, 0.88)` | `rgba(32, 41, 68, 0.84)` | the navigation bar (a navy tile, see-through) |
| `--glass-surface` **added** | `rgba(248, 251, 255, 0.90)` | `rgba(37, 49, 90, 0.82)` | menus and toasts (the colour of `--popover`, see-through) |
| `--glass-panel` **added** | `rgba(248, 251, 255, 0.92)` | `rgba(37, 49, 90, 0.92)` | the detail sheet and dialogs, which carry long text (the colour of `--card`, see-through) |
| `--glass-edge` **added** | `rgba(227, 237, 249, 0.32)` | same | the lit edge of a glass tile |
| `--glass-blur` **added** | `18px` | same | the blur radius; the scrim behind a sheet or dialog uses a third of it |
| `--glass-table` **added** | `rgba(245, 249, 253, 0.55)` | `rgba(227, 237, 249, 0.06)` | the panel behind a whole list: a tint with a lit top edge and a soft shadow, no blur |
| `--glass-row` **added** | `rgba(248, 251, 255, 0.78)` | `rgba(37, 49, 90, 0.70)` | a list row lying on that panel |
| `--glass-row-hover` **added** | `rgba(211, 230, 242, 0.88)` | `rgba(43, 74, 102, 0.88)` | a hovered, selected or just-changed row |

Utilities in the stylesheet apply them: `glass-tile`, `glass-surface`, `glass-panel`, `glass-table`, `glass-row`, `glass-row-hover` and `glass-blur` (blur only, for the scrim and toasts). A utility that blurs also has the two fallbacks below.

- **Use glass wherever it helps the design.** It suits layers that float over content (the navigation bar, menus, toasts, sheets and dialogs, with a blurred scrim behind the last two) and a panel behind a list. Keep long text off a see-through colour unless it is measured. **Why:** a floating layer shows what it covers. **Pass:** text on any glass layer passes the glass pairs in section 6.
- **Set every glass alpha so its text passes over the worst colour that can sit behind it.** The checker (section 6) lays each glass colour over the page, a row, a selected row, a track, a navy tile and a yellow mark, and keeps the worst ratio. **Why:** the blur softens what is behind the layer but cannot be trusted to hide it. **Pass:** the glass pairs in section 6 show zero failures; a new glass colour joins that list before it is used.
- **Give every glass layer a solid fallback.** The utilities switch to the solid colour (`--tile`, `--popover`, `--card`) when the browser has no `backdrop-filter`, and drop the blur and the see-through colour under `prefers-reduced-transparency`. **Why:** some people ask for less transparency, and an old browser would otherwise show text on a faint tint. **Pass:** each utility has both fallback rules in the compiled stylesheet.
- **Keep the yellow extrusion of the navigation bar outside the glass.** **Why:** a box shadow is painted outside the box, so it never shows through; the bar keeps its brand signature. **Pass:** the extrusion is visible at rest and the bar is see-through.
- **Keep a sticky cell in a list solid.** Only the column that sticks while the list scrolls sideways (under 58rem wide) is opaque, because a see-through sticky cell shows the cells that scroll under it. **Why:** text over text is unreadable. **Pass:** at 768px the sticky name column is opaque and its neighbours are glass.

## 5. Showcase tokens

The landing page uses every token above plus these. They are for **Showcase** pages (DESIGN.md, "Surfaces and page classes").

| Token | Light | Dark | Use |
|---|---|---|---|
| `--showcase-background` | `#E3EDF9` | `#101528` | landing page canvas, paler and bluer than `--background` |
| `--showcase-band` | `#CFDFF1` | `#1D2644` | alternating section bands |
| `--tile` | `#202944` | `#202944` | dark navy tiles that keep the navy in both modes |
| `--on-tile` | `#E3EDF9` | `#E3EDF9` | text on a tile |
| `--on-tile-soft` | `#B4BFD6` | `#B4BFD6` | secondary text on a tile |
| `--tile-accent` | `#8CC6D6` | `#8CC6D6` | accent text and icons on a tile |

- **Use showcase tokens on Showcase pages only.** The tile tokens (`--tile`, `--on-tile`, `--on-tile-soft`, `--tile-accent`) are shared with the workspace's tile surfaces (section 4.1). **Why:** work screens use the quieter app surfaces. **Pass:** no work-screen component references a showcase token other than the tile tokens, except where a SPEC names the exception.
- **Hold reading text and links on `--showcase-band`; put forms, inputs and error text on `--card`.** **Why:** error text (4.44:1) and input edges (2.85:1) fail on the band in light mode. **Pass:** the forbidden pairs in section 6 stay out of every page.
- **Define decorative landing tokens (grid, grain, duotone) in the landing page SPEC when the page is ported, then add them to the stylesheet and to this file together.** **Why:** the stylesheet must stay the one source. **Pass:** the token check passes once the port is done.

## 6. Contrast

Text needs 4.5:1. Control edges, focus rings, chart marks and the active marker need 3:1. A failing pair blocks the merge. A new colour or background joins the pair list in `docs/tools/theme-check.mjs` before it is used.

<!-- contrast:start (generated by docs/tools/theme-check.mjs, do not edit by hand) -->

Pairs checked: 68 per mode for the app, 32 per mode for glass layers, 11 per mode for the showcase. Failures: 0.

#### Light mode

| Foreground | On | Ratio | Needs | Kind | Result |
|---|---|---|---|---|---|
| `--foreground` #202944 | `--background` #E8F0FB | 12.51 | 4.5 | text | Pass |
| `--foreground` #202944 | `--card` #F8FBFF | 13.84 | 4.5 | text | Pass |
| `--foreground` #202944 | `--muted` #DDE8F6 | 11.59 | 4.5 | text | Pass |
| `--foreground` #202944 | `--accent` #D3E6F2 | 11.20 | 4.5 | text | Pass |
| `--card-foreground` #202944 | `--card` #F8FBFF | 13.84 | 4.5 | text | Pass |
| `--popover-foreground` #202944 | `--popover` #F8FBFF | 13.84 | 4.5 | text | Pass |
| `--secondary-foreground` #202944 | `--secondary` #DDE8F6 | 11.59 | 4.5 | text | Pass |
| `--accent-foreground` #202944 | `--accent` #D3E6F2 | 11.20 | 4.5 | text | Pass |
| `--muted-foreground` #44506E | `--background` #E8F0FB | 6.98 | 4.5 | text | Pass |
| `--muted-foreground` #44506E | `--card` #F8FBFF | 7.73 | 4.5 | text | Pass |
| `--muted-foreground` #44506E | `--muted` #DDE8F6 | 6.47 | 4.5 | text | Pass |
| `--muted-foreground` #44506E | `--accent` #D3E6F2 | 6.25 | 4.5 | text | Pass |
| `--link` #386876 | `--background` #E8F0FB | 5.36 | 4.5 | text | Pass |
| `--link` #386876 | `--card` #F8FBFF | 5.93 | 4.5 | text | Pass |
| `--link` #386876 | `--muted` #DDE8F6 | 4.97 | 4.5 | text | Pass |
| `--link` #386876 | `--accent` #D3E6F2 | 4.80 | 4.5 | text | Pass |
| `--destructive` #B03A2A | `--background` #E8F0FB | 5.25 | 4.5 | text | Pass |
| `--destructive` #B03A2A | `--card` #F8FBFF | 5.81 | 4.5 | text | Pass |
| `--destructive` #B03A2A | `--muted` #DDE8F6 | 4.86 | 4.5 | text | Pass |
| `--destructive` #B03A2A | `--accent` #D3E6F2 | 4.70 | 4.5 | text | Pass |
| `--primary-foreground` #F5F9FD | `--primary` #202944 | 13.58 | 4.5 | text | Pass |
| `--primary-foreground` #F5F9FD | `--primary-hover` #2E3B63 | 10.33 | 4.5 | text | Pass |
| `--destructive-foreground` #F9FBFD | `--destructive` #B03A2A | 5.81 | 4.5 | text | Pass |
| `--status-pending-fg` #202944 | `--status-pending-bg` #F7B73A | 8.06 | 4.5 | text | Pass |
| `--status-neutral-fg` #3D4763 | `--status-neutral-bg` #E1E6EF | 7.35 | 4.5 | text | Pass |
| `--status-info-fg` #2C5A67 | `--status-info-bg` #D6E8EE | 6.02 | 4.5 | text | Pass |
| `--status-approved-fg` #386876 | `--background` #E8F0FB | 5.36 | 4.5 | text | Pass |
| `--status-approved-fg` #386876 | `--card` #F8FBFF | 5.93 | 4.5 | text | Pass |
| `--status-approved-fg` #386876 | `--accent` #D3E6F2 | 4.80 | 4.5 | text | Pass |
| `--status-rejected-fg` #B03A2A | `--background` #E8F0FB | 5.25 | 4.5 | text | Pass |
| `--status-rejected-fg` #B03A2A | `--card` #F8FBFF | 5.81 | 4.5 | text | Pass |
| `--status-rejected-fg` #B03A2A | `--accent` #D3E6F2 | 4.70 | 4.5 | text | Pass |
| `--status-approved-fg` #386876 | `--card` #F8FBFF | 5.93 | 3 | status glyph | Pass |
| `--status-rejected-fg` #B03A2A | `--card` #F8FBFF | 5.81 | 3 | status glyph | Pass |
| `--status-pending-fg` #202944 | `--status-pending-bg` #F7B73A | 8.06 | 3 | status glyph | Pass |
| `--on-tile-approved` #8CC6D6 | `--tile` #202944 | 7.64 | 3 | status glyph | Pass |
| `--on-tile-rejected` #F9A894 | `--tile` #202944 | 7.56 | 3 | status glyph | Pass |
| `--tile` #202944 | `--on-tile-pending` #F7B73A | 8.06 | 3 | status glyph | Pass |
| `--on-tile` #E3EDF9 | `--tile` #202944 | 12.14 | 4.5 | text | Pass |
| `--on-tile` #E3EDF9 | `--tile-raised` #2B3659 | 10.00 | 4.5 | text | Pass |
| `--on-tile` #E3EDF9 | `--tile-hover` #2E4963 | 7.89 | 4.5 | text | Pass |
| `--on-tile-soft` #B4BFD6 | `--tile` #202944 | 7.77 | 4.5 | text | Pass |
| `--on-tile-soft` #B4BFD6 | `--tile-raised` #2B3659 | 6.40 | 4.5 | text | Pass |
| `--on-tile-soft` #B4BFD6 | `--tile-hover` #2E4963 | 5.05 | 4.5 | text | Pass |
| `--tile` #202944 | `--on-tile` #E3EDF9 | 12.14 | 4.5 | text | Pass |
| `--tile-accent` #8CC6D6 | `--tile` #202944 | 7.64 | 4.5 | text | Pass |
| `--on-tile-pending` #F7B73A | `--tile` #202944 | 8.06 | 4.5 | text | Pass |
| `--on-tile-approved` #8CC6D6 | `--tile` #202944 | 7.64 | 4.5 | text | Pass |
| `--on-tile-rejected` #F9A894 | `--tile` #202944 | 7.56 | 4.5 | text | Pass |
| `--on-tile-pending` #F7B73A | `--tile-raised` #2B3659 | 6.64 | 3 | bar segment | Pass |
| `--on-tile-approved` #8CC6D6 | `--tile-raised` #2B3659 | 6.29 | 3 | bar segment | Pass |
| `--on-tile-rejected` #F9A894 | `--tile-raised` #2B3659 | 6.23 | 3 | bar segment | Pass |
| `--tile-input` #8794B3 | `--tile` #202944 | 4.73 | 3 | control edge | Pass |
| `--tile-input` #8794B3 | `--tile-raised` #2B3659 | 3.90 | 3 | control edge | Pass |
| `--tile-accent` #8CC6D6 | `--tile-raised` #2B3659 | 6.29 | 3 | focus ring | Pass |
| `--tile-accent` #8CC6D6 | `--tile-hover` #2E4963 | 4.96 | 3 | focus ring | Pass |
| `--input` #74829D | `--background` #E8F0FB | 3.37 | 3 | control edge | Pass |
| `--input` #74829D | `--card` #F8FBFF | 3.73 | 3 | control edge | Pass |
| `--input` #74829D | `--muted` #DDE8F6 | 3.13 | 3 | control edge | Pass |
| `--ring` #386876 | `--background` #E8F0FB | 5.36 | 3 | focus ring | Pass |
| `--ring` #386876 | `--card` #F8FBFF | 5.93 | 3 | focus ring | Pass |
| `--ring` #386876 | `--muted` #DDE8F6 | 4.97 | 3 | focus ring | Pass |
| `--ring` #386876 | `--accent` #D3E6F2 | 4.80 | 3 | focus ring | Pass |
| `--chart-1` #202944 | `--card` #F8FBFF | 13.84 | 3 | chart mark | Pass |
| `--chart-2` #5095AA | `--card` #F8FBFF | 3.25 | 3 | chart mark | Pass |
| `--chart-3` #B47A0C | `--card` #F8FBFF | 3.53 | 3 | chart mark | Pass |
| `--chart-4` #2F8A5E | `--card` #F8FBFF | 4.11 | 3 | chart mark | Pass |
| `--chart-5` #D2553F | `--card` #F8FBFF | 3.96 | 3 | chart mark | Pass |

**Glass pairs, light mode** (the worst case over every colour that can sit behind the layer)

| Foreground | On | Ratio | Needs | Kind | Result |
|---|---|---|---|---|---|
| `--on-tile` #E3EDF9 | `--glass-tile over --card` #3A425A | 8.40 | 4.5 | text | Pass |
| `--on-tile-soft` #B4BFD6 | `--glass-tile over --card` #3A425A | 5.38 | 4.5 | text | Pass |
| `--tile-accent` #8CC6D6 | `--glass-tile over --card` #3A425A | 5.28 | 4.5 | text | Pass |
| `--on-tile-pending` #F7B73A | `--glass-tile over --card` #3A425A | 5.58 | 4.5 | text | Pass |
| `--on-tile-approved` #8CC6D6 | `--glass-tile over --card` #3A425A | 5.28 | 4.5 | text | Pass |
| `--on-tile-rejected` #F9A894 | `--glass-tile over --card` #3A425A | 5.23 | 4.5 | text | Pass |
| `--tile-accent` #8CC6D6 | `--glass-tile over --card` #3A425A | 5.28 | 3 | focus ring | Pass |
| `--tile-input` #8794B3 | `--glass-tile over --card` #3A425A | 3.27 | 3 | control edge | Pass |
| `--popover-foreground` #202944 | `--glass-surface over --tile` #E2E6EC | 11.48 | 4.5 | text | Pass |
| `--muted-foreground` #44506E | `--glass-surface over --tile` #E2E6EC | 6.41 | 4.5 | text | Pass |
| `--link` #386876 | `--glass-surface over --tile` #E2E6EC | 4.92 | 4.5 | text | Pass |
| `--destructive` #B03A2A | `--glass-surface over --tile` #E2E6EC | 4.82 | 4.5 | text | Pass |
| `--ring` #386876 | `--glass-surface over --tile` #E2E6EC | 4.92 | 3 | focus ring | Pass |
| `--card-foreground` #202944 | `--glass-panel over --tile` #E7EAF0 | 11.93 | 4.5 | text | Pass |
| `--muted-foreground` #44506E | `--glass-panel over --tile` #E7EAF0 | 6.66 | 4.5 | text | Pass |
| `--link` #386876 | `--glass-panel over --tile` #E7EAF0 | 5.11 | 4.5 | text | Pass |
| `--destructive` #B03A2A | `--glass-panel over --tile` #E7EAF0 | 5.00 | 4.5 | text | Pass |
| `--status-approved-fg` #386876 | `--glass-panel over --tile` #E7EAF0 | 5.11 | 4.5 | text | Pass |
| `--status-rejected-fg` #B03A2A | `--glass-panel over --tile` #E7EAF0 | 5.00 | 4.5 | text | Pass |
| `--ring` #386876 | `--glass-panel over --tile` #E7EAF0 | 5.11 | 3 | focus ring | Pass |
| `--input` #74829D | `--glass-panel over --tile` #E7EAF0 | 3.22 | 3 | control edge | Pass |
| `--card-foreground` #202944 | `--glass-table + --glass-row over all fields stacked` #EAF2F7 | 12.70 | 4.5 | text | Pass |
| `--muted-foreground` #44506E | `--glass-table + --glass-row over all fields stacked` #EAF2F7 | 7.09 | 4.5 | text | Pass |
| `--link` #386876 | `--glass-table + --glass-row over all fields stacked` #EAF2F7 | 5.45 | 4.5 | text | Pass |
| `--status-approved-fg` #386876 | `--glass-table + --glass-row over all fields stacked` #EAF2F7 | 5.45 | 4.5 | text | Pass |
| `--status-rejected-fg` #B03A2A | `--glass-table + --glass-row over all fields stacked` #EAF2F7 | 5.33 | 4.5 | text | Pass |
| `--card-foreground` #202944 | `--glass-table + --glass-row-hover over all fields stacked` #D0E4EF | 10.94 | 4.5 | text | Pass |
| `--muted-foreground` #44506E | `--glass-table + --glass-row-hover over all fields stacked` #D0E4EF | 6.11 | 4.5 | text | Pass |
| `--status-approved-fg` #386876 | `--glass-table + --glass-row-hover over all fields stacked` #D0E4EF | 4.69 | 4.5 | text | Pass |
| `--status-rejected-fg` #B03A2A | `--glass-table + --glass-row-hover over all fields stacked` #D0E4EF | 4.59 | 4.5 | text | Pass |
| `--input` #74829D | `--glass-table + --glass-row over all fields stacked` #EAF2F7 | 3.43 | 3 | control edge | Pass |
| `--ring` #386876 | `--glass-table + --glass-row over all fields stacked` #EAF2F7 | 5.45 | 3 | focus ring | Pass |

**Showcase pairs, light mode**

| Foreground | On | Ratio | Needs | Kind | Result |
|---|---|---|---|---|---|
| `--foreground` #202944 | `--showcase-background` #E3EDF9 | 12.14 | 4.5 | text | Pass |
| `--muted-foreground` #44506E | `--showcase-background` #E3EDF9 | 6.78 | 4.5 | text | Pass |
| `--link` #386876 | `--showcase-background` #E3EDF9 | 5.20 | 4.5 | text | Pass |
| `--destructive` #B03A2A | `--showcase-background` #E3EDF9 | 5.09 | 4.5 | text | Pass |
| `--input` #74829D | `--showcase-background` #E3EDF9 | 3.27 | 3 | control edge | Pass |
| `--foreground` #202944 | `--showcase-band` #CFDFF1 | 10.59 | 4.5 | text | Pass |
| `--muted-foreground` #44506E | `--showcase-band` #CFDFF1 | 5.91 | 4.5 | text | Pass |
| `--link` #386876 | `--showcase-band` #CFDFF1 | 4.54 | 4.5 | text | Pass |
| `--on-tile` #E3EDF9 | `--tile` #202944 | 12.14 | 4.5 | text | Pass |
| `--on-tile-soft` #B4BFD6 | `--tile` #202944 | 7.77 | 4.5 | text | Pass |
| `--tile-accent` #8CC6D6 | `--tile` #202944 | 7.64 | 4.5 | text | Pass |

**Forbidden pairs, light mode** (measured, not allowed)

| Foreground | On | Ratio | Needs | Kind | Rule |
|---|---|---|---|---|---|
| `--destructive` #B03A2A | `--showcase-band` #CFDFF1 | 4.44 | 4.5 | text | error text never sits on a showcase band |
| `--input` #74829D | `--showcase-band` #CFDFF1 | 2.85 | 3 | control edge | inputs never sit on a showcase band |

#### Dark mode

| Foreground | On | Ratio | Needs | Kind | Result |
|---|---|---|---|---|---|
| `--foreground` #E8F0FB | `--background` #1B2647 | 12.93 | 4.5 | text | Pass |
| `--foreground` #E8F0FB | `--card` #25315A | 10.98 | 4.5 | text | Pass |
| `--foreground` #E8F0FB | `--muted` #2F3C69 | 9.28 | 4.5 | text | Pass |
| `--foreground` #E8F0FB | `--accent` #2B4A66 | 8.04 | 4.5 | text | Pass |
| `--card-foreground` #E8F0FB | `--card` #25315A | 10.98 | 4.5 | text | Pass |
| `--popover-foreground` #E8F0FB | `--popover` #25315A | 10.98 | 4.5 | text | Pass |
| `--secondary-foreground` #E8F0FB | `--secondary` #2F3C69 | 9.28 | 4.5 | text | Pass |
| `--accent-foreground` #E8F0FB | `--accent` #2B4A66 | 8.04 | 4.5 | text | Pass |
| `--muted-foreground` #BAC5DE | `--background` #1B2647 | 8.57 | 4.5 | text | Pass |
| `--muted-foreground` #BAC5DE | `--card` #25315A | 7.28 | 4.5 | text | Pass |
| `--muted-foreground` #BAC5DE | `--muted` #2F3C69 | 6.15 | 4.5 | text | Pass |
| `--muted-foreground` #BAC5DE | `--accent` #2B4A66 | 5.33 | 4.5 | text | Pass |
| `--link` #8CC6D6 | `--background` #1B2647 | 7.89 | 4.5 | text | Pass |
| `--link` #8CC6D6 | `--card` #25315A | 6.70 | 4.5 | text | Pass |
| `--link` #8CC6D6 | `--muted` #2F3C69 | 5.66 | 4.5 | text | Pass |
| `--link` #8CC6D6 | `--accent` #2B4A66 | 4.91 | 4.5 | text | Pass |
| `--destructive` #F9A894 | `--background` #1B2647 | 7.81 | 4.5 | text | Pass |
| `--destructive` #F9A894 | `--card` #25315A | 6.64 | 4.5 | text | Pass |
| `--destructive` #F9A894 | `--muted` #2F3C69 | 5.61 | 4.5 | text | Pass |
| `--destructive` #F9A894 | `--accent` #2B4A66 | 4.86 | 4.5 | text | Pass |
| `--primary-foreground` #202944 | `--primary` #E8F0FB | 12.51 | 4.5 | text | Pass |
| `--primary-foreground` #202944 | `--primary-hover` #C6D6EA | 9.72 | 4.5 | text | Pass |
| `--destructive-foreground` #1B2647 | `--destructive` #F9A894 | 7.81 | 4.5 | text | Pass |
| `--status-pending-fg` #202944 | `--status-pending-bg` #F7B73A | 8.06 | 4.5 | text | Pass |
| `--status-neutral-fg` #D5DCEC | `--status-neutral-bg` #35426F | 7.07 | 4.5 | text | Pass |
| `--status-info-fg` #A8D6E3 | `--status-info-bg` #24485C | 6.21 | 4.5 | text | Pass |
| `--status-approved-fg` #8CC6D6 | `--background` #1B2647 | 7.89 | 4.5 | text | Pass |
| `--status-approved-fg` #8CC6D6 | `--card` #25315A | 6.70 | 4.5 | text | Pass |
| `--status-approved-fg` #8CC6D6 | `--accent` #2B4A66 | 4.91 | 4.5 | text | Pass |
| `--status-rejected-fg` #F9A894 | `--background` #1B2647 | 7.81 | 4.5 | text | Pass |
| `--status-rejected-fg` #F9A894 | `--card` #25315A | 6.64 | 4.5 | text | Pass |
| `--status-rejected-fg` #F9A894 | `--accent` #2B4A66 | 4.86 | 4.5 | text | Pass |
| `--status-approved-fg` #8CC6D6 | `--card` #25315A | 6.70 | 3 | status glyph | Pass |
| `--status-rejected-fg` #F9A894 | `--card` #25315A | 6.64 | 3 | status glyph | Pass |
| `--status-pending-fg` #202944 | `--status-pending-bg` #F7B73A | 8.06 | 3 | status glyph | Pass |
| `--on-tile-approved` #8CC6D6 | `--tile` #202944 | 7.64 | 3 | status glyph | Pass |
| `--on-tile-rejected` #F9A894 | `--tile` #202944 | 7.56 | 3 | status glyph | Pass |
| `--tile` #202944 | `--on-tile-pending` #F7B73A | 8.06 | 3 | status glyph | Pass |
| `--on-tile` #E3EDF9 | `--tile` #202944 | 12.14 | 4.5 | text | Pass |
| `--on-tile` #E3EDF9 | `--tile-raised` #2B3659 | 10.00 | 4.5 | text | Pass |
| `--on-tile` #E3EDF9 | `--tile-hover` #2E4963 | 7.89 | 4.5 | text | Pass |
| `--on-tile-soft` #B4BFD6 | `--tile` #202944 | 7.77 | 4.5 | text | Pass |
| `--on-tile-soft` #B4BFD6 | `--tile-raised` #2B3659 | 6.40 | 4.5 | text | Pass |
| `--on-tile-soft` #B4BFD6 | `--tile-hover` #2E4963 | 5.05 | 4.5 | text | Pass |
| `--tile` #202944 | `--on-tile` #E3EDF9 | 12.14 | 4.5 | text | Pass |
| `--tile-accent` #8CC6D6 | `--tile` #202944 | 7.64 | 4.5 | text | Pass |
| `--on-tile-pending` #F7B73A | `--tile` #202944 | 8.06 | 4.5 | text | Pass |
| `--on-tile-approved` #8CC6D6 | `--tile` #202944 | 7.64 | 4.5 | text | Pass |
| `--on-tile-rejected` #F9A894 | `--tile` #202944 | 7.56 | 4.5 | text | Pass |
| `--on-tile-pending` #F7B73A | `--tile-raised` #2B3659 | 6.64 | 3 | bar segment | Pass |
| `--on-tile-approved` #8CC6D6 | `--tile-raised` #2B3659 | 6.29 | 3 | bar segment | Pass |
| `--on-tile-rejected` #F9A894 | `--tile-raised` #2B3659 | 6.23 | 3 | bar segment | Pass |
| `--tile-input` #8794B3 | `--tile` #202944 | 4.73 | 3 | control edge | Pass |
| `--tile-input` #8794B3 | `--tile-raised` #2B3659 | 3.90 | 3 | control edge | Pass |
| `--tile-accent` #8CC6D6 | `--tile-raised` #2B3659 | 6.29 | 3 | focus ring | Pass |
| `--tile-accent` #8CC6D6 | `--tile-hover` #2E4963 | 4.96 | 3 | focus ring | Pass |
| `--input` #8391B6 | `--background` #1B2647 | 4.73 | 3 | control edge | Pass |
| `--input` #8391B6 | `--card` #25315A | 4.02 | 3 | control edge | Pass |
| `--input` #8391B6 | `--muted` #2F3C69 | 3.39 | 3 | control edge | Pass |
| `--ring` #8CC6D6 | `--background` #1B2647 | 7.89 | 3 | focus ring | Pass |
| `--ring` #8CC6D6 | `--card` #25315A | 6.70 | 3 | focus ring | Pass |
| `--ring` #8CC6D6 | `--muted` #2F3C69 | 5.66 | 3 | focus ring | Pass |
| `--ring` #8CC6D6 | `--accent` #2B4A66 | 4.91 | 3 | focus ring | Pass |
| `--chart-1` #E8F0FB | `--card` #25315A | 10.98 | 3 | chart mark | Pass |
| `--chart-2` #6DB2C7 | `--card` #25315A | 5.31 | 3 | chart mark | Pass |
| `--chart-3` #F7B73A | `--card` #25315A | 7.08 | 3 | chart mark | Pass |
| `--chart-4` #4DB383 | `--card` #25315A | 4.86 | 3 | chart mark | Pass |
| `--chart-5` #EA7A63 | `--card` #25315A | 4.48 | 3 | chart mark | Pass |

**Glass pairs, dark mode** (the worst case over every colour that can sit behind the layer)

| Foreground | On | Ratio | Needs | Kind | Result |
|---|---|---|---|---|---|
| `--on-tile` #E3EDF9 | `--glass-tile over --status-pending-bg` #424042 | 8.70 | 4.5 | text | Pass |
| `--on-tile-soft` #B4BFD6 | `--glass-tile over --status-pending-bg` #424042 | 5.57 | 4.5 | text | Pass |
| `--tile-accent` #8CC6D6 | `--glass-tile over --status-pending-bg` #424042 | 5.47 | 4.5 | text | Pass |
| `--on-tile-pending` #F7B73A | `--glass-tile over --status-pending-bg` #424042 | 5.78 | 4.5 | text | Pass |
| `--on-tile-approved` #8CC6D6 | `--glass-tile over --status-pending-bg` #424042 | 5.47 | 4.5 | text | Pass |
| `--on-tile-rejected` #F9A894 | `--glass-tile over --status-pending-bg` #424042 | 5.42 | 4.5 | text | Pass |
| `--tile-accent` #8CC6D6 | `--glass-tile over --status-pending-bg` #424042 | 5.47 | 3 | focus ring | Pass |
| `--tile-input` #8794B3 | `--glass-tile over --status-pending-bg` #424042 | 3.39 | 3 | control edge | Pass |
| `--popover-foreground` #E8F0FB | `--glass-surface over --status-pending-bg` #4B4954 | 7.68 | 4.5 | text | Pass |
| `--muted-foreground` #BAC5DE | `--glass-surface over --status-pending-bg` #4B4954 | 5.09 | 4.5 | text | Pass |
| `--link` #8CC6D6 | `--glass-surface over --status-pending-bg` #4B4954 | 4.69 | 4.5 | text | Pass |
| `--destructive` #F9A894 | `--glass-surface over --status-pending-bg` #4B4954 | 4.64 | 4.5 | text | Pass |
| `--ring` #8CC6D6 | `--glass-surface over --status-pending-bg` #4B4954 | 4.69 | 3 | focus ring | Pass |
| `--card-foreground` #E8F0FB | `--glass-panel over --status-pending-bg` #363C57 | 9.45 | 4.5 | text | Pass |
| `--muted-foreground` #BAC5DE | `--glass-panel over --status-pending-bg` #363C57 | 6.27 | 4.5 | text | Pass |
| `--link` #8CC6D6 | `--glass-panel over --status-pending-bg` #363C57 | 5.77 | 4.5 | text | Pass |
| `--destructive` #F9A894 | `--glass-panel over --status-pending-bg` #363C57 | 5.71 | 4.5 | text | Pass |
| `--status-approved-fg` #8CC6D6 | `--glass-panel over --status-pending-bg` #363C57 | 5.77 | 4.5 | text | Pass |
| `--status-rejected-fg` #F9A894 | `--glass-panel over --status-pending-bg` #363C57 | 5.71 | 4.5 | text | Pass |
| `--ring` #8CC6D6 | `--glass-panel over --status-pending-bg` #363C57 | 5.77 | 3 | focus ring | Pass |
| `--input` #8391B6 | `--glass-panel over --status-pending-bg` #363C57 | 3.46 | 3 | control edge | Pass |
| `--card-foreground` #E8F0FB | `--glass-table + --glass-row over all fields stacked` #324468 | 8.42 | 4.5 | text | Pass |
| `--muted-foreground` #BAC5DE | `--glass-table + --glass-row over all fields stacked` #324468 | 5.59 | 4.5 | text | Pass |
| `--link` #8CC6D6 | `--glass-table + --glass-row over all fields stacked` #324468 | 5.14 | 4.5 | text | Pass |
| `--status-approved-fg` #8CC6D6 | `--glass-table + --glass-row over all fields stacked` #324468 | 5.14 | 4.5 | text | Pass |
| `--status-rejected-fg` #F9A894 | `--glass-table + --glass-row over all fields stacked` #324468 | 5.09 | 4.5 | text | Pass |
| `--card-foreground` #E8F0FB | `--glass-table + --glass-row-hover over all fields stacked` #2F4F6A | 7.49 | 4.5 | text | Pass |
| `--muted-foreground` #BAC5DE | `--glass-table + --glass-row-hover over all fields stacked` #2F4F6A | 4.96 | 4.5 | text | Pass |
| `--status-approved-fg` #8CC6D6 | `--glass-table + --glass-row-hover over all fields stacked` #2F4F6A | 4.57 | 4.5 | text | Pass |
| `--status-rejected-fg` #F9A894 | `--glass-table + --glass-row-hover over all fields stacked` #2F4F6A | 4.53 | 4.5 | text | Pass |
| `--input` #8391B6 | `--glass-table + --glass-row over all fields stacked` #324468 | 3.08 | 3 | control edge | Pass |
| `--ring` #8CC6D6 | `--glass-table + --glass-row over all fields stacked` #324468 | 5.14 | 3 | focus ring | Pass |

**Showcase pairs, dark mode**

| Foreground | On | Ratio | Needs | Kind | Result |
|---|---|---|---|---|---|
| `--foreground` #E8F0FB | `--showcase-background` #101528 | 15.77 | 4.5 | text | Pass |
| `--muted-foreground` #BAC5DE | `--showcase-background` #101528 | 10.46 | 4.5 | text | Pass |
| `--link` #8CC6D6 | `--showcase-background` #101528 | 9.62 | 4.5 | text | Pass |
| `--destructive` #F9A894 | `--showcase-background` #101528 | 9.53 | 4.5 | text | Pass |
| `--input` #8391B6 | `--showcase-background` #101528 | 5.77 | 3 | control edge | Pass |
| `--foreground` #E8F0FB | `--showcase-band` #1D2644 | 12.94 | 4.5 | text | Pass |
| `--muted-foreground` #BAC5DE | `--showcase-band` #1D2644 | 8.58 | 4.5 | text | Pass |
| `--link` #8CC6D6 | `--showcase-band` #1D2644 | 7.90 | 4.5 | text | Pass |
| `--on-tile` #E3EDF9 | `--tile` #202944 | 12.14 | 4.5 | text | Pass |
| `--on-tile-soft` #B4BFD6 | `--tile` #202944 | 7.77 | 4.5 | text | Pass |
| `--tile-accent` #8CC6D6 | `--tile` #202944 | 7.64 | 4.5 | text | Pass |

**Forbidden pairs, dark mode** (measured, not allowed)

| Foreground | On | Ratio | Needs | Kind | Rule |
|---|---|---|---|---|---|
| `--destructive` #F9A894 | `--showcase-band` #1D2644 | 7.83 | 4.5 | text | error text never sits on a showcase band |
| `--input` #8391B6 | `--showcase-band` #1D2644 | 4.74 | 3 | control edge | inputs never sit on a showcase band |

<!-- contrast:end -->

- **Keep failures at zero.** **Why:** contrast is a legal and practical floor, not a preference. **Pass:** `node docs/tools/theme-check.mjs contrast` exits 0.
- **Keep every forbidden pair out of the product.** **Why:** the list records measured failures (error text and input edges on a showcase band). **Pass:** no screen places the listed foreground on the listed background.
- **Do not rely on the yellow pill edge for meaning.** The pending pill is 1.72:1 against `--card` in light mode, which is acceptable because its label carries the meaning at 8.06:1. **Why:** the shape is reinforcement, not the signal. **Pass:** the label is always present.

## 7. Typography

| Item | Value | Why |
|---|---|---|
| Font | Be Vietnam Pro, loaded with `next/font/google`, exposed as `--font-be-vietnam-pro` and used through `--font-sans` | designed for Vietnamese; names and answers in Vietnamese appear in the English interface too |
| Weights loaded | 400, 500, 600, 700 | the family ships static weights only, so load only what is used |
| Subsets | `vietnamese`, `latin`, `latin-ext` | diacritics must render |
| Fallback | `ui-sans-serif, system-ui, sans-serif` | readable while the font loads |
| Numbers | `font-variant-numeric: tabular-nums` (the `tabular` class) in tables, figures, dates and money | columns of figures line up |

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `--text-xs` | 12px / 16px | 500 | chip labels, table metadata. Smallest size anywhere |
| `--text-sm` | 13px / 20px | 400 | captions, helper text, timestamps |
| `--text-base` | 14px / 20px | 400 | default interface text: cells, inputs, buttons, menus |
| `--text-md` | 16px / 24px | 400 | long text: applicant answers, notes, proposals |
| `--text-lg` | 18px / 26px | 600 | card and panel titles |
| `--text-xl` | 22px / 28px | 600 | section titles inside a page |
| `--text-2xl` | 28px / 34px | 600 | page title (`h1`) |
| `--text-display` | 64px / 1 | 700 | one large figure per page; never a heading |

- **Keep heading line height at 1.1 or more** (the stylesheet sets 1.25). **Why:** stacked Vietnamese accents clip below 1.1. **Pass:** every heading shows complete diacritics in a Vietnamese screenshot.
- **Limit long text to 70 characters per line.** **Why:** longer lines slow reading. **Pass:** the container of long text has a `max-w` of at most 70ch.
- **Write headings, buttons and labels in sentence case.** **Why:** one convention across the app, and Vietnamese has no title case. **Pass:** no heading capitalises every word.
- **Balance `h1` and `h2` wrapping** with `text-wrap: balance` (set in the stylesheet). **Why:** short orphan words look careless in long Vietnamese titles. **Pass:** no heading ends a line with a single short word.
- **Never set body text below `--text-base` except captions and chips.** **Why:** 12 to 13px text is for metadata only. **Pass:** long text uses `--text-md`.

## 8. Space, size and shape

**Spacing** uses a 4px step: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Tailwind's default scale already matches.

- **Use the spacing scale only.** **Why:** an off-scale value breaks alignment between components. **Pass:** no arbitrary spacing value in components.

**Radius** has three shapes.

| Shape | Token | Value | Used for |
|---|---|---|---|
| Control | `--radius`, `--radius-control` | 10px | buttons, inputs, selects, menu items, small tiles |
| Container | `--radius-box` | 16px | cards, tables, sheets, dialogs, popovers |
| Pill | the `rounded-full` utility | 9999px | status chips, position chips, count badges, avatars, tabs (the navigation bar is a container, 16px) |

shadcn derives its radius scale by multiplication, which yields 6, 8 and 14px. The stylesheet overrides the scale: `--radius-sm`, `--radius-md` and `--radius-lg` equal `--radius`; `--radius-xl`, `--radius-2xl`, `--radius-3xl` and `--radius-4xl` equal 16px.

- **Use only these three shapes.** **Why:** a fixed set keeps the product consistent. **Pass:** a rendered page measures only 10px, 16px and fully round corners.

**Sizes**

| Item | Value |
|---|---|
| Control heights | 24px extra small (icon buttons in dense rows), 32px small, 36px default, 40px large |
| Touch screens (`pointer: coarse`) | every control at least 44px tall |
| Table rows | 44px default, 36px compact |
| Icons | 16px in controls and cells, 20px in the navigation bar and page headers, 40px in empty states |
| Icon family | Phosphor (`@phosphor-icons/react`, MIT); weight `regular`, and `fill` for the active navigation item; server components import from `@phosphor-icons/react/ssr` |

- **Use Phosphor icons in `currentColor`.** **Why:** one family keeps stroke and metaphors consistent. **Pass:** no icon import from another family in `src`.
- **Make every control at least 44px tall on touch screens.** **Why:** WCAG 2.2 sets 24px as the floor (criterion 2.5.8 `[VERIFY]`); 44px is the platform norm for thumbs. **Pass:** measured control height at least 44px with a coarse pointer.

**Elevation** has two shadows, plus one brand shadow.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--shadow-raised` | `0 1px 2px rgba(32, 41, 68, 0.08), 0 2px 8px -2px rgba(32, 41, 68, 0.10)` | `0 1px 2px rgba(0, 0, 0, 0.4)` | floating cards, the active tab, sticky table header |
| `--shadow-overlay` | `0 16px 40px -12px rgba(32, 41, 68, 0.35)` | `0 16px 40px -12px rgba(0, 0, 0, 0.7)` | menus, popovers, sheets, dialogs |
| `--shadow-brand` | `5px 5px 0 var(--brand-yellow), 0 22px 36px -22px rgba(11, 15, 31, 0.55)` | `5px 5px 0 var(--brand-yellow), 0 22px 36px -22px rgba(0, 0, 0, 0.7)` | the logo's yellow extrusion: the navigation bar and the logo plate on hover only |

- **Use `--shadow-brand` on the navigation bar only (and its logo plate on hover).** **Why:** the extrusion is the logo's own shape; repeated, it becomes decoration and dilutes yellow's meaning. **Pass:** one element per page carries it at rest.

## 9. Motion

This section holds the default values and the utilities; a page may add its own motion (DESIGN.md, "Motion").

| Token | Value | Use |
|---|---|---|
| `--duration-fast` | 120ms | colour and background on hover and press |
| `--duration-base` | 160ms | focus ring, switch, checkbox, tab change |
| `--duration-panel` | 200ms | sheet, dialog, popover, toast entering (leaving takes 150ms); navigation bar collapse; the tabs' sliding pill |
| `--duration-enter` | 320ms | one entrance on a page that its class or SPEC allows |
| `--duration-flash` | 800ms | the fade of a "just changed" highlight; nothing waits on it |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | all of the above |

Four CSS utilities exist for entrances and feedback. They animate `transform`, `opacity` or a background colour only.

| Utility | Effect | Reason it exists |
|---|---|---|
| `animate-rise` | fade in and rise 8px over `--duration-enter`, staggered 30ms per `--i` step, capped at 10 steps | hierarchy: the header reads before the rows |
| `animate-settle` | scale from 0.88 to 1 over `--duration-enter` | feedback: a chip or a count has just changed |
| `animate-flash` | background from `--accent` back to `--card` over `--duration-flash` | feedback: this row's decision just changed |
| `animate-grow` | scale from 0 to full width over `--duration-enter`, staggered 60ms per `--i` step | storytelling: a progress bar fills left to right |

- **Prefer `transform`, `opacity` and colour for animation.** **Why:** layout properties force reflow. **Pass:** no long-running animation of `width`, `height`, `top` or `left`.
- **List the properties of a transition; never write `transition: all`.** **Why:** `all` animates properties by accident. **Pass:** no `transition-all` class in `src`.
- **Use the duration tokens for interface feedback; other motion may use its own timing.** The tokens above are the defaults for hover, focus, panels and entrances; ambient or looping motion runs as long as it needs. **Why:** feedback should feel immediate, and decorative motion has no such need. **Pass:** none required.
- **Set all durations to 0ms and every utility to `animation: none` under `prefers-reduced-motion: reduce`.** **Why:** motion can trigger vestibular symptoms. **Pass:** with the system setting on, no element animates and every element is visible.

## 10. Layers and breakpoints

| Token | Value | Layer |
|---|---|---|
| `--z-sticky` | 10 | sticky table header and first column |
| `--z-header` | 20 | navigation bar and page header |
| `--z-overlay` | 50 | menus, popovers, sheets, dialogs and their backdrop |
| `--z-toast` | 60 | toasts |

- **Take every z-index from this table.** **Why:** ad-hoc values start a stacking race. **Pass:** no numeric `z-` class in components.

Breakpoints are Tailwind's defaults: `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px, `2xl` 1536px. Behaviour at each width is in DESIGN.md, "Layout and shells".

## 11. Assets and licences

| Asset | Source | Licence | Rule |
|---|---|---|---|
| Logo mark | `light-logo-only-transparent.png`, the official logo; app copies are `nct-mark-256.png` and `nct-mark-2048.png` | club property | never crop, recolour or redraw; clip the padding with CSS (`object-view-box`), and place it on `--plate` |
| Wordmark | written as text, "NEO Culture Tech" | | the logo file has no wordmark; the text is not translated |
| Be Vietnam Pro | Google Fonts | SIL Open Font License 1.1 | self-hosted through `next/font` |
| Phosphor icons | `@phosphor-icons/react` | MIT | the only icon family |
| Club photos | supplied by the club | to be confirmed with the club | landing page only, in a navy duotone |

- **Show people as initials on `--muted` outside the landing page.** **Why:** photos load slowly and add data-protection duties. **Pass:** no portrait image in a work screen.

## 12. Checklist for a theme change

- [ ] The value changed in `globals.css` and in this file in the same pull request.
- [ ] `node docs/tools/theme-check.mjs contrast --write` ran, with zero failures.
- [ ] `node docs/tools/theme-check.mjs tokens` reports zero differences.
- [ ] A new colour or background has its pairs added to `theme-check.mjs`.
- [ ] Both modes were checked in a browser.
- [ ] Status colours are still chosen only through the shared status helper.
- [ ] Only the three radius shapes are in use.
- [ ] Showcase tokens appear on Showcase pages only.
- [ ] The two `themeColor` literals in the root layout equal `--background`.
