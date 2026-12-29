# NCT Internal Workspace: DESIGN

Version 1.0. Rules for building the interface of every page of the app: the public landing page, the public forms and the signed-in workspace. Values (colour, type, space, shape, motion, layers) are in [THEME.md](THEME.md). Page layouts and page decisions are in `SPEC-<page>.md`.

Every rule states its reason (**Why**) and, where it can be measured, a **Pass** criterion. Other files cite sections of this file by name.

## 1. Purpose, scope and precedence

- **Use these rules as defaults for every page and component, not as limits. Be creative: a page may use more colour, gradients, blur and glass, and richer motion than the defaults show, and is not forced to follow a rule that gets in the way of a better design.** **Why:** one product needs a shared starting point, and the best result sometimes goes beyond it. **Pass:** a deliberate departure is noted in one line in the page SPEC, and never blocks a review. The accessibility floors still hold: contrast (THEME section 6), visible focus and keyboard access, a written label on every status, and the reduced-motion and reduced-transparency settings (section 13).
- **Resolve a conflict in this order: the SRS, the `SPEC-*.md` of the page, this file, THEME.md.** **Why:** the requirement wins over the style. **Pass:** no SPEC contradicts the SRS silently.
- **Keep page-specific decisions (layout, columns, tab names, one-off motion) in the page SPEC.** **Why:** this file must stay valid for pages that do not exist yet. **Pass:** this file names no page except in the surface table.
- **Record every unresolved question in `tasks/design-open-questions.md`, never in a rule.** **Why:** a rule with a hole cannot be tested. **Pass:** no rule here contains a placeholder or a question.
- **Mark an unverified external fact `[VERIFY]`.** **Why:** library and standard behaviour changes. **Pass:** each `[VERIFY]` appears in `tasks/design-open-questions.md`.

## 2. Principles

| Principle | Consequence |
|---|---|
| Quiet by default | Work screens default to hover, focus and state-change motion, and to colour that carries meaning; a page may go further |
| Colour has a job | Yellow marks a waiting decision; teal and coral mark finished work; nothing else is saturated |
| Say it in words | Every status, error and action has a written label; colour and icon reinforce |
| Hide, never tease | A role never sees an action it cannot use |
| The address is the state | Tab, filter, sort, page and open record live in the URL |
| Two languages everywhere | Every string exists in English and Vietnamese; layouts survive the longer one |
| Calm density | Rows and controls are sized for a daily tool, with touch-sized targets on touch screens |

## 3. Surfaces and page classes

### 3.1 Classes

| Class | Motion | Variance |
|---|---|---|
| **Showcase** | whatever its SPEC allows, with any motion library the page needs | high |
| **Bridge** | an entrance on load, hover and focus | medium |
| **Functional** | hover, focus, feedback and state change | low: predictable grids and standard controls |

- **Assign every page one class in its SPEC.** **Why:** the class is the starting point for motion and layout. **Pass:** each SPEC names its class; a page may go beyond it.
- **Call a page Bridge when people read it rather than work in it** (a confirmation, a schedule). **Why:** reading pages tolerate one entrance. **Pass:** Bridge pages have no list, form or board.

### 3.2 Surfaces

| Surface | Audience | Shell |
|---|---|---|
| Public showcase | anyone with the link | landing layout, from its SPEC |
| Public forms | visitors, applicants, people signing in | public shell |
| Workspace | members, Project Leads, managers, Admin | workspace shell |

Screens by surface and class (SRS screen IDs in brackets):

| Screen | Surface | Class |
|---|---|---|
| Landing (SCR-01) | Public showcase | Showcase |
| Registration with email code (SCR-02), sign-in (SCR-04) | Public forms | Functional |
| Submission confirmation, registration closed (SCR-03) | Public forms | Bridge |
| Home, profile, fee payment, projects, task board, proposal editor (SCR-05 to SCR-09, SCR-11) | Workspace | Functional |
| Workshop schedule (SCR-10) | Workspace | Bridge |
| Applicants and detail panel, members, proposal review, settings, fee dashboard, email schedule, audit log (SCR-12 to SCR-19) | Workspace | Functional |
| Access denied, missing page, offline | any | Functional |

## 4. Technology and library rules

- **Use one design system per surface: shadcn/ui (style `new-york`, Radix primitives) for public forms and the workspace.** **Why:** two systems produce two behaviours. **Pass:** `src/shared/ui` holds shadcn components only; none keeps its default zinc look.
- **Use one icon family: Phosphor.** **Why:** mixed stroke styles look unfinished. **Pass:** no `lucide-react` import in `src`. A shadcn component arrives with Lucide icons; swap them when the component is added.
- **Use one motion approach per page and keep it consistent: CSS by default, and a library (GSAP with ScrollTrigger, or Motion) where a page needs richer motion.** **Why:** two animation engines fight over one element. **Pass:** one engine animates any given element.
- **Match the versions of the club monorepo `rmit-nct/hub`** (read with `gh`). **Why:** this app joins it later and two versions of one library must be reconciled. **Pass:** a version change is justified in the pull request.

| Job | Choice | Version (this app, hub) | Notes |
|---|---|---|---|
| Framework | Next.js App Router, React, TypeScript | Next 16.2, React 19.2; TypeScript 5.9 here, 6.0 in hub | fixed by the proposal |
| Styling | Tailwind CSS v4, tokens in `@theme inline` | 4.3 | shadcn's current contract |
| Components | shadcn/ui, `radix-ui` | 1.6 | hub's `packages/ui` uses `new-york` and Radix |
| Data tables | TanStack Table **v8** | hub 8.21 | the shadcn data-table example currently uses the v9 API; follow hub until hub moves |
| Forms | react-hook-form with zod | 7.81, 4.4 | zod schemas are shared with the backend |
| One-time code | `input-otp` through shadcn `InputOTP` | 1.4 | |
| File upload | react-dropzone | 15.0 | |
| Bot check | hub package `@ncthub/turnstile` (client and server entries) | | `[VERIFY]` what it wraps; hub web also lists `@marsidev/react-turnstile` 1.5 |
| QR code | qrcode.react | 4.2 | |
| Drag and drop | dnd-kit core and sortable | 6.3, 10.0 | keyboard sensor on |
| Date picker | shadcn `Calendar` on react-day-picker | 9.14 | |
| Toasts | Sonner | 2.0 | one toast system across hub |
| Charts | Recharts through the shadcn chart wrapper | hub web 2.15, hub `packages/ui` 3.9 | colours from the five chart tokens in THEME section 3 |
| Dark mode | next-themes, `attribute="class"` | 0.4 | |
| Text catalogue | next-intl | 4.13 | `en` and `vi` catalogues |
| Dates | date-fns only | 4.4 | hub also carries dayjs and moment; do not add them here |
| PDF preview | react-pdf | 10.4 (pdfjs-dist 5.4) | the browser's own viewer is the alternative `[VERIFY]` |
| Font | Be Vietnam Pro, `next/font/google` | | |

**Excluded**

| Library or pattern | Why |
|---|---|
| A second design system (MUI, Mantine, Chakra, Ant) | the one-design-system rule |
| Lucide icons | the one-icon-family rule |
| Showcase components from 21st.dev or MotionSites outside the landing page | show-off components slow down work |

- **Take structure and behaviour from a registry component, then rebuild it on the project tokens; add no dependency for a pattern.** **Why:** registry code ships its own styling and dependencies. **Pass:** `package.json` gains no dependency for a copied pattern.

## 5. Layout and shells

### 5.1 Public shell

- **Build public forms as one centred column under a slim header** (logo and wordmark linking to the landing page, language switch) **with a short footer** (privacy link). The column is at most 560px wide, or 720px for the registration form. **Why:** a visitor on a phone has one task. **Pass:** no navigation bar and no horizontal scroll at 390px.

### 5.2 Workspace shell

- **Place a floating navigation bar 12px below the top of the viewport, anchored to the left edge of the content column, and the page below it. Use no sidebar.** The bar holds the logo button (with the wordmark from `lg` up), the navigation items, the language switch, the theme switch and the account avatar. **Why:** a side column steals width from tables and looks templated; anchoring to the column lines the bar up with the page it serves. **Pass:** at 1280px the main column spans the viewport width minus page padding, and the bar's left edge equals the column's left edge.
- **Draw the bar as a navy tile (THEME, "Tile surfaces"): 56px tall, container corners, a `--tile-line` edge and `--shadow-brand`, the logo's yellow extrusion.** Design source: the floating header of `design/landing-page/index-v5.html`, without its scroll morph. **Why:** the bar is the workspace's brand signature and reads the same in both modes. The bar is frosted: the `glass-tile` utility (THEME, "Glass layers") makes it see-through with the page blurred behind it, and its text is measured over the worst colour behind it. **Pass:** the bar is navy in light and dark and shows the content that scrolls under it, blurred; the glass pairs pass.
- **Collapse the bar to the logo alone when the logo is pressed; press again to open.** Store the choice in the `niw_nav` cookie and read it on the server. **Why:** a reload must not flash the bar open. **Pass:** on reload the bar renders in its stored state with no layout shift.
- **Slide the content shut over `--duration-panel` with a grid column going from `0fr` to `1fr`, and mark the content `inert` while collapsed.** **Why:** it avoids measuring the content. **Pass:** collapsed controls are not reachable by keyboard.
- **Keep the page clear of the bar with `scroll-padding-top` on the root.** **Why:** a fixed bar must never cover a focused element. **Pass:** tabbing through a scrolled page never puts focus under the bar.
- **Show no breadcrumb; the active item says where the person is.** **Why:** the bar is the map. **Pass:** exactly one item carries `aria-current="page"`.

### 5.3 Inside the workspace

- **Start each page with a header: title (`--text-2xl`, one `h1`), one sentence of purpose, the page's one primary action on the right.** **Why:** orientation first. **Pass:** the primary action is visible without scrolling at 390px.
- **Give lists, tables and boards the full column up to 1600px; limit forms and settings to one column of at most 720px; limit long text to 70 characters per line.** **Why:** wide forms and long lines slow reading. **Pass:** measured widths match.
- **Use 24px gutters from `md` up and 16px below.** **Why:** density scales with width. **Pass:** measured.

### 5.4 Responsive behaviour

| Width | Navigation bar | Tables | Detail panel | Board |
|---|---|---|---|---|
| 1280 and up | expanded, with labels and wordmark | all columns | sheet from the right, 560px, list stays visible | all columns side by side |
| 1024 to 1279 | expanded, no wordmark | low-priority columns hidden through column visibility | sheet, 480px | columns scroll sideways inside the board |
| 768 to 1023 | expanded, no wordmark | name, status and one key column | sheet, full width minus 48px | as above |
| under 768 | icons only when more than three items; the row scrolls | rows become card items | full-screen sheet with a back button | one column at a time with a column switcher |

- **Keep the page itself from scrolling sideways at any width from 320px.** A wide table or board scrolls inside its own container with the first column sticky. **Why:** sideways page scroll hides content and breaks touch. **Pass:** `document.documentElement.scrollWidth` equals the viewport width at 320, 390, 768, 1024 and 1440px.

### 5.5 Test matrix

- **Check every page and every interface change at 1440x900, 1024x768, 768x1024 and 390x844, in light and dark, in English and Vietnamese.** **Why:** Vietnamese runs longer and breaks layouts that only fit English. **Pass:** no sideways page scroll; the header fits on one line; the primary action is visible; no text is clipped or overlaps; panels and dialogs open and close by keyboard; zero console errors.

## 6. Navigation and address

- **Show each role only the items it can use.** **Why:** hidden beats disabled (section 11). **Pass:** a role's navigation contains no item it would be refused.

| Group | Items | Shown to |
|---|---|---|
| Personal | Home, Fee, Workshops, own proposals, Profile | every account (everyone pays the fee, BR-20) |
| Tech | Projects, Tasks | Tech department members, Project Leads, Tech Manager |
| Department | Applicants, Members; Proposal review (Tech Manager) | managers, for their own department |
| Club | Overview, Applicants, Members, Fees, Emails, Workshops, Settings, Audit log | Admin |

- **At sign-in, land each account on the first item of its role's navigation.** **Why:** one predictable rule. **Pass:** two accounts of one role land on the same page.
- **Mark the active item with the `--on-tile` fill, `--tile` text and the `fill` icon weight.** **Why:** the current page is the one light shape in the navy bar. **Pass:** one item is filled.
- **Show a waiting-work count on an item as a yellow pill with navy text, and include the count in the accessible name** ("Applicants, 12 waiting"). **Why:** yellow means a decision is waiting. **Pass:** apart from the bar's extrusion, the count pill is the only yellow in the shell.
- **Show the semester being viewed on pages that belong to one semester (BR-07), keep it in the address (`?semester=`) and default to the current one.** **Why:** the same list means different rows in different semesters. **Pass:** reloading keeps the semester.
- **Keep tab, filters, search text, sort, page, page size and the open record in the address** (for example `?applicant=<id>`). **Why:** people share links and the back button must undo a filter. **Pass:** pasting the address in a new tab restores the same view.

## 7. Components

Before writing a component, look for it in the shadcn registry, then in the 21st.dev catalogue (structure only), then rebuild it on the tokens. Every component below is tested in the states of section 9.

### 7.1 Button

- **Purpose.** Start an action. **Anatomy.** Label, optional leading icon. **Variants.** `default` (navy; one per view), `secondary`, `outline` (`--input` edge), `ghost`, `destructive`, `destructive-outline`, `link`; sizes extra small 24px, small 32px, default 36px, large 40px, icon sizes to match; 44px minimum on touch screens.
- **States.** Rest, hover (colour only), focus-visible (2px `--ring`, 2px offset), disabled, loading (keeps its width, shows a spinner and a present-participle label such as "Saving").
- **Accessibility.** An icon-only button has an `aria-label` and a tooltip. **Content.** A verb plus an object ("Approve for HR", "Upload proof"). **Do / don't.** Do hide an unavailable action; do not disable it, and do not place two `default` buttons in one view.
- **Why.** One clear main action per view, and a name for every control. **Pass.** One `default` button per view; every icon-only button has an accessible name. **Pattern source.** shadcn `button` (https://ui.shadcn.com/docs/components/button).

### 7.2 Status mark

- **Purpose.** Show where an item stands. **Anatomy.** A progress glyph and the written word, no pill (THEME section 4): a navy half ring on a yellow disc (pending), a teal disc with a check (approved), a coral disc with a cross (rejected). On a navy tile it takes the tile colours. **Variants.** pending, approved, rejected, neutral, info; surface default or tile. **States.** Static; `animate-settle` when it has just changed. Where the viewer may decide, a pending mark is also a menu (section 8, "Multi-party decision").
- **Accessibility.** The icon is `aria-hidden`; the label carries the meaning. **Content.** One label per status, from the SRS. **Do / don't.** Do use the shared helper; do not colour a status by hand or show colour alone.
- **Why.** People scan status first, and colour alone excludes some of them. **Pass.** Every status reads in greyscale. **Pattern source.** The status icons of Linear (progress glyph plus word); Phosphor `CircleHalf`, `CheckCircle`, `XCircle`. Component: `src/shared/components/status-mark.tsx`.

### 7.3 Form field

- **Purpose.** Collect one value. **Anatomy.** Label above, control, helper text below, error below in `--destructive` with an icon. **Variants.** text, textarea, select, checkbox, radio, date, time. **States.** Rest, focus, filled, error, disabled, read-only.
- **Accessibility.** The label is bound to the control; the error is linked with `aria-describedby`; autocomplete attributes are set; paste is never blocked. **Content.** Labels are nouns; errors say how to fix. **Do / don't.** Do keep the field enabled while it is invalid; do not validate on the first keystroke.
- **Why.** A stable label and a reachable error make a form completable. **Pass.** Controls are 36px tall (44px on touch) with a `--input` edge. **Pattern source.** shadcn `field` and `input` (https://ui.shadcn.com/docs/components/field).

### 7.4 File upload

- **Purpose.** Attach a file. **Anatomy.** A drop zone that is also a button, the rule line ("PDF, up to 10 MB"), then a file row with name, size and Remove. **States.** Idle, drag-accept, drag-reject, uploading with progress, done, error with Retry.
- **Accessibility.** The zone is keyboard-operable and announces accepted and rejected files. **Content.** State the rule before the upload; the server checks again. **Do / don't.** Check type and size in the browser; do not rely on the browser alone.
- **Why.** The rule shown first prevents a failed upload. **Pass.** A wrong type or oversize file is refused with a message before any network request. **Pattern source.** 21st.dev "File Dropzone" (https://21st.dev/@joyco/components/file-dropzone and https://21st.dev/@amankaushik481/components/file-dropzone) on react-dropzone.

### 7.5 One-time code

- **Purpose.** Enter an emailed code. **Anatomy.** Six separate boxes, expiry line ("Code valid until 20:05"), Resend once the wait the rate limit allows has passed. **States.** Empty, partial, wrong (clears, message below), expired, locked once the attempt limit is reached.
- **Accessibility.** Paste fills every box; the first box has `autocomplete="one-time-code"`; errors are announced. **Content.** Show the expiry as a clock time. **Do / don't.** Do not auto-submit before the sixth digit.
- **Why.** The code is the one step people cannot retry freely. **Pass.** Pasting six digits fills six boxes. **Pattern source.** shadcn `input-otp` (https://ui.shadcn.com/docs/components/input-otp); 21st.dev "Input OTP" (https://21st.dev/@halaska-studio/components/input-otp).

### 7.6 Tabs with counts

- **Purpose.** Switch between views of one list. **Anatomy.** A segmented pill: a rounded `--muted` track, the active tab a `--card` pill that slides to the chosen tab (one layer under the labels, its `clip-path` transitioned over `--duration-panel`, painted only after it is measured), an outlined tabular count following the label that quietens while inactive and settles when it changes. Under `sm` the row may wrap; the track then takes container corners. **States.** Rest, hover, active, focus-visible.
- **Accessibility.** Arrow keys move between tabs. **Content.** The count is a real number from the data. **Do / don't.** Do not use tabs to move between areas of the app; do not show a count the data cannot back.
- **Why.** A count that matches its rows builds trust in the list. **Pass.** Each count equals the number of rows its tab shows; no tab is clipped at 320px in either language. **Pattern source.** shadcn `tabs` (https://ui.shadcn.com/docs/components/tabs) with the 21st.dev "Tabs with Count Badge" structure (https://21st.dev/@coss.com/components/tabs-count-badge) and the sliding pill of the 21st.dev "Animated Tabs" by SmoothUI (https://21st.dev/@educalvolpz/components/animated-tabs), rebuilt in CSS.

### 7.7 List rows and data table

- **Purpose.** Show one record per row. **Anatomy.** Sticky header on `--muted`; rows of 44px (36px compact); text left, numbers and money right with tabular figures; truncated text with a tooltip. **Variants.** Table; soft card rows on one tinted glass panel (`glass-table` behind the whole list, `glass-row` on each row: THEME, "Glass layers"); card items under 768px.
- **States.** Rest, hover (`--accent`), selected (`--accent` plus a 2px `--link` left edge), focus-visible, loading (skeleton), empty, error.
- **Accessibility.** A sortable header carries `aria-sort`; the whole row opens the record on click and on Enter; controls inside the row stop the click. **Content.** Dates and numbers through the shared formatters. **Do / don't.** Add bulk selection only where a requirement needs a bulk action.
- **Why.** One record per row is the fastest way to scan and compare. **Pass.** Page sizes 25, 50 and 100; the row opens by keyboard. **Pattern source.** shadcn `table` and the data-table guide on TanStack Table (https://ui.shadcn.com/docs/components/data-table); 21st.dev "Table" (https://21st.dev/@originui/components/table).

### 7.8 Toolbar above a list

- **Purpose.** Narrow and export a list. **Anatomy.** Search (debounced 300ms), filters as compact selects or a popover, "Clear filters" only while a filter is on, the result count, then export on the right when a requirement asks for it. **States.** Idle, filtering, no results.
- **Accessibility.** The search field has a label; the result count is announced politely. **Content.** "38 applicants". **Do / don't.** Keep filters in the address.
- **Why.** Narrowing must be fast and shareable. **Pass.** Reloading keeps the filters. **Pattern source.** shadcn data-table guide (https://ui.shadcn.com/docs/components/data-table).

### 7.9 Sheet (detail panel)

- **Purpose.** Show one record beside its list. **Anatomy.** Header (name, status marks, close; a solid navy tile), body in sections with small headings, footer with the actions that stays visible while the body scrolls. The panel is `glass-panel` over a blurred scrim (THEME, "Glass layers"). **Variants.** Right sheet at 560, 480 or full width per section 5.4. **States.** Closed, open, loading, error.
- **Accessibility.** Labelled, traps focus, closes on Escape and returns focus to the row. **Content.** Long text at 70 characters per line. **Do / don't.** Open it over the list, never replace the list.
- **Why.** The list stays in context while one record is read. **Pass.** Escape closes and focus returns to the opening row. **Pattern source.** shadcn `sheet` (https://ui.shadcn.com/docs/components/sheet); 21st.dev "Sheet with Scrollable Content" (https://21st.dev/@shadcnspace/components/sheet-02).

### 7.10 Dialog and alert dialog

- **Purpose.** A dialog holds a short form (one to four fields); an alert dialog confirms a destructive or irreversible action. **Anatomy.** Title, body, footer with Cancel and the action, on `glass-panel` over a blurred scrim. **States.** Closed, open, submitting.
- **Accessibility.** Labelled, focus trapped and returned, Escape cancels. **Content.** The alert dialog names the consequence and the confirm button repeats the verb ("Reject for HR"). **Do / don't.** Do not use hold-to-confirm; do not put a long form in a dialog.
- **Why.** Interruptions are reserved for decisions that need them. **Pass.** Focus starts on Cancel in an alert dialog. **Pattern source.** shadcn `dialog` and `alert-dialog` (https://ui.shadcn.com/docs/components/alert-dialog); 21st.dev "Alert Dialog" (https://21st.dev/@shadcn/components/alert-dialog).

### 7.11 Toast

- **Purpose.** Confirm a finished action. **Anatomy.** One short line, optional Undo, on `glass-surface`. **States.** Entering, visible, leaving.
- **Accessibility.** Announced politely. **Content.** "Proof uploaded". **Do / don't.** Never use a toast for an error that needs a decision; keep that inline.
- **Why.** Feedback should confirm without blocking. **Pass.** Every undoable action offers Undo. **Pattern source.** shadcn `sonner` (https://ui.shadcn.com/docs/components/sonner); 21st.dev "Sonner Toast" (https://21st.dev/@bundui/components/toast1).

### 7.12 Banner

- **Purpose.** Show a page-level state that lasts: registration closed, sample data, offline, unpaid fee, a deadline coming. **Anatomy.** Icon, one sentence, optional action, optional dismiss. **States.** Info, warning, error.
- **Accessibility.** `role="status"` (or `alert` for errors). **Content.** Say what and what to do. **Do / don't.** Never block the page with a banner.
- **Why.** Lasting state needs a place that never hides content. **Pass.** A banner never covers content. **Pattern source.** shadcn `alert`; 21st.dev "Announcement Banner" (https://21st.dev/@cnippet-dev/components/announcement-banner).

### 7.13 Skeleton, empty state and error state

- **Purpose.** Cover loading, nothing-to-show and failure. **Anatomy.** Skeleton: shapes that match the real layout. Empty: a 40px Phosphor icon in an `--accent` circle, one sentence saying why it is empty, one action. Error: inline in the failed area, with what failed, Retry and the request reference.
- **Accessibility.** Loading regions carry `aria-busy`. **Content.** First use says what will appear ("Applicants appear here when registration opens"); no results says "No applicants match these filters" with a Clear filters button. **Do / don't.** No full-page spinner; no error toast for a failed region.
- **Why.** Each non-happy state needs a designed answer. **Pass.** Once loading passes 10 seconds the region offers Retry. **Pattern source.** shadcn `skeleton` and `empty` (https://ui.shadcn.com/docs/components/empty); 21st.dev "Empty State" (https://21st.dev/@serafimcloud/components/empty-state).

### 7.14 Avatar

- **Purpose.** Identify a person without a photo. **Anatomy.** Two initials (first letter of the first and the last word) on a `--muted` tint. **States.** Static.
- **Accessibility.** Decorative next to a name; labelled when alone. **Content.** Initials only. **Do / don't.** Never give a person a colour: colour is reserved for status.
- **Why.** Colour is reserved for status. **Pass.** The same name always gives the same initials. **Pattern source.** shadcn `avatar` (https://ui.shadcn.com/docs/components/avatar).

### 7.15 Navigation bar

- **Purpose.** Move between pages. **Anatomy.** A navy tile: the logo on its pale plate as the collapse button, the wordmark "NEO Culture Tech" with "Internal Workspace" beneath it from `lg` up, a divider, items (icon plus label, icon only under `sm`), a divider, the language switch, the theme switch (an outlined tool button) and the account avatar. **Variants.** Expanded, collapsed. **States.** Item rest (`--on-tile-soft`), hover (`--tile-hover`), active (`--on-tile` fill), focus-visible (`--tile-accent` ring); the logo plate lifts 2px onto the yellow extrusion on hover.
- **Accessibility.** `nav` with a label inside a `header`; the logo button carries `aria-expanded` and `aria-controls`. **Content.** The wordmark is not translated. **Do / don't.** Do not add a second navigation.
- **Why.** One predictable map of the workspace. **Pass.** One `aria-current="page"` item. **Pattern source.** The floating header of `design/landing-page/index-v5.html` (design and components, not its scroll morph or link scramble); structure first taken from 21st.dev "Floating Navbar" (https://21st.dev/@arihantcodes_1f7b8c4d/components/floating-navbar), rebuilt without an animation library.

### 7.16 Language and theme switches

- **Purpose.** Change language or colour mode. **Anatomy.** Language: a two-button segmented switch showing "EN" and "VI", the pressed one filled; each button's accessible name and tooltip is the language's own name, "English" or "Tiếng Việt". Theme: an outlined icon button toggling light and dark (the first visit follows the system). **States.** Per option pressed.
- **Accessibility.** The language switch is a labelled group of buttons with `aria-pressed` and a `lang` attribute; the theme button has an accessible name. **Content.** Language names and codes are not translated. **Do / don't.** Keep the person on the same page, filters and open record when switching.
- **Why.** Switching must never cost people their place, and one tap beats opening a menu for two choices. **Pass.** Switching language keeps the address query. **Pattern source.** The header of `design/landing-page/index-v5.html`; 21st.dev "Theme Switcher" (https://21st.dev/@haydenbleasel/components/theme-switcher).

### 7.17 Summary card

- **Purpose.** Show one real number and link to the list behind it. **Anatomy.** Label, figure (`--text-2xl`, tabular), one line of context, link. **States.** Loading, partial failure, empty.
- **Accessibility.** The whole card is one link with a full name. **Content.** The figure comes from a requirement. **Do / don't.** Add no card whose only job is to fill space; allow at most one chart per page, only where the trend is the point.
- **Why.** A figure without a destination is decoration. **Pass.** The link opens the list already filtered to that number. **Pattern source.** shadcn `card` (https://ui.shadcn.com/docs/components/card).

## 8. Patterns

- **Master and detail.** A list with a side sheet; the open record is in the address. **Why:** work stays in context. **Pass:** closing the sheet leaves the list scroll position unchanged.
- **List filtering by tabs.** Tabs with counts for the common views plus a toolbar for the rest. **Why:** one click for the usual question. **Pass:** the tab is in the address.
- **Multi-party decision.** One block per party that decides, showing the party, its status mark, who made the decision, and the actions for whoever may decide. In a list, a pending mark the viewer may act on is a menu button (status mark plus a caret) offering "Approve for <party>" and "Reject for <party>"; Approve acts with Undo, Reject opens the confirm dialog; the menu is non-modal and its clicks never open the row. **Why:** each party decides independently, and a routine decision should not need the panel. **Pass:** when one party acts for another, the record says so ("Approved for HR by Admin"); a role that may not decide sees a plain mark.
- **Two-step import.** Upload and preview with every problem row marked, then confirm; nothing is saved before confirm. **Why:** a bad file must not half-apply. **Pass:** abandoning the preview changes no data. **Pattern source.** 21st.dev "Stepper" (https://21st.dev/@ebnsina/components/stepper) for the step indicator.
- **Board with a keyboard path.** Cards move by drag and by a "Move to" menu on each card; a move a role cannot make is not offered; a move into a review state asks for the evidence first. **Why:** drag alone excludes people using a keyboard or a phone. **Pass:** every move is possible without a pointer drag. **Pattern source.** 21st.dev "Kanban Board" (https://21st.dev/@diceui/components/kanban) on dnd-kit.
- **Payment by QR.** The QR code at least 200px on `--plate`, with the amount and the transfer reference as copyable text beside it, each with a Copy button. **Why:** scanners need contrast. **Pass:** the code scans in both modes.
- **Reminder without a lock.** A pop-up on sign-in and then a banner on every workspace page until the item is done; closing the pop-up is always allowed and nothing is locked. **Why:** a reminder must not block work. **Pass:** every page remains usable while the banner shows.
- **Versioned submission.** The sections of a template as separate fields, reviewer comments beside each section, every resubmission listed with its date. **Why:** reviewers need to see what changed. **Pass:** each version is retrievable.
- **Staged public form.** Steps in order, shown as "Step 2 of 3"; a conditional field appears only when its trigger is chosen; consent is an unticked checkbox with the notice linked. **Why:** a long form feels shorter in steps. **Pass:** a failed step keeps everything typed.

## 9. States

Design every list, panel, card and form in these states before building it.

| State | Rule | Pass |
|---|---|---|
| Loading | Skeleton in the real layout; no full-page spinner | once loading passes 10 seconds, Retry is offered |
| Empty, first use | Say what will appear and how it gets there | one action or none |
| Empty, no results | Name the filters and offer Clear filters | the button resets the address |
| Error | Inline in the failed area: what failed, Retry, request reference | the rest of the page still works |
| Partial | When one card fails, the others show | one failing request leaves other cards intact |
| Access denied | Shown at the same address without loading the page's data | no data request is sent |
| Signed out | A session ends 3 days from sign-in (BR-03): the next action leads to sign-in and back to the same page, with a short explanation | the person returns to the same address |
| Offline | A banner: "Offline. Changes cannot be saved until the connection returns." Writing actions are explained, not queued silently | no write is attempted while offline |
| Closed | A closed public registration shows the closed page, not a broken form (FR-17) | the form is not rendered |
| Sample data | A visible "Sample data" banner on every screen that shows sample records | the banner is present on every such screen |

- **Show no redirect flash while a role is being checked.** **Why:** a flash of protected layout leaks structure. **Pass:** a recording of an unauthorised visit shows no protected content.

## 10. Forms

- **Show a field's error when the field is left or on Submit; from then on update it as the person types.** **Why:** early errors feel hostile. **Pass:** no error shows on first focus.
- **Keep Submit enabled and focusable.** Pressing it with errors saves nothing, sums them up in one message area ("Check the 2 fields marked below") and moves focus to the first wrong field. **Why:** a disabled button cannot explain itself. **Pass:** focus lands on the first invalid field.
- **Announce the message area with `aria-live="polite"`, one per form.** **Why:** people using a screen reader must hear the summary. **Pass:** one live region per form.
- **Write validation as zod schemas shared with the backend; the backend stays the authority.** **Why:** a client check is a convenience. **Pass:** the same schema file is imported on both sides.
- **Keep what was typed when a step fails** (wrong code, network error). **Why:** retyping an application loses people. **Pass:** the fields still hold their values following a failed submit.
- **Pick dates with the date picker and typed time, always showing the time zone ("ICT, UTC+7").** Every semester date is configured by Admin (BR-07); none is hard-coded. **Why:** ambiguous deadlines cause missed deadlines. **Pass:** each date field shows a zone.
- **Ask before leaving a form with unsaved changes.** **Why:** protect effort. **Pass:** navigating away from a dirty form prompts.

## 11. Roles and hidden actions

- **Hide an action the role cannot use; never disable it.** **Why:** a disabled control raises a question the page cannot answer. **Pass:** the DOM of each role holds no control it cannot use.
- **Serve several roles from one screen by filtering, not by redesigning.** **Why:** one set of screens is tested. **Pass:** a manager's list equals the Admin list filtered to their department.
- **Check roles again on the backend (FR-05, BR-17).** **Why:** frontend checks are for convenience. **Pass:** a forged request from a lower role is refused.
- **Show an access-denied page at the same address.** **Why:** the address stays shareable. **Pass:** the URL does not change.

## 12. Destructive and sensitive actions

- **Confirm every destructive or irreversible action (reject, delete, deactivate, mark as spam, close registration, return a task) in an alert dialog that names the consequence in plain words.** Example: "Reject Nguyễn Văn A for HR? Their application ends for HR. If no department is left, their personal data is deleted." **Why:** people confirm what they read. **Pass:** the dialog states what ends, for whom and what is deleted.
- **Repeat the verb on the confirm button ("Reject for HR").** **Why:** a generic "OK" hides the action. **Pass:** the button text equals the action.
- **Offer Undo in a toast for an action that can be undone (mark as spam, move a task) instead of a dialog.** **Why:** a dialog for a reversible action trains people to click through. **Pass:** Undo restores the previous state.
- **Require typing a name only for actions that cannot be undone and affect many records.** **Why:** friction must match the damage. **Pass:** the rule is applied to bulk deletes only.
- **Record every sensitive action in the audit log (FR-13) and say so in the dialog when the person might not expect it.** **Why:** accountability. **Pass:** each sensitive action creates an audit entry.

## 13. Accessibility

Target: WCAG 2.2 level AA. Criterion numbers cited in this file were not re-fetched while writing `[VERIFY]`.

- **Provide landmarks: `header` and `nav` for the navigation bar, `main` for the page, one `h1` per page, and a "Skip to content" link.** **Why:** keyboard and screen-reader navigation. **Pass:** the landmark list shows one `main` and one `h1`.
- **Make every action a `button` or a link, reachable and usable by keyboard in visual order.** **Why:** WCAG 2.1.1. **Pass:** a full keyboard pass completes each task.
- **Show a visible focus ring on every control: 2px `--ring`, 2px offset, never removed.** **Why:** focus must be seen (2.4.7). **Pass:** every focusable element shows the ring in both modes; a sticky header never covers the focused element (2.4.11 `[VERIFY]`).
- **Make targets at least 24 by 24px, and 44px on touch screens** (2.5.8 `[VERIFY]`). **Why:** small targets cause mis-taps. **Pass:** measured.
- **Offer a non-drag alternative to every drag action** (2.5.7 `[VERIFY]`). **Why:** dragging excludes many people. **Pass:** the "Move to" path works.
- **Meet the contrast tables in THEME section 6; never signal status by colour alone.** **Why:** 1.4.3, 1.4.11, 1.4.1. **Pass:** the contrast check exits 0.
- **Announce toasts and form messages with live regions; label dialogs and sheets, trap focus and return it.** **Why:** 4.1.3. **Pass:** a screen-reader pass hears each message.
- **Honour `prefers-reduced-motion` (THEME section 9).** **Why:** vestibular safety. **Pass:** nothing animates with the setting on.
- **Honour `prefers-reduced-transparency`: glass layers become solid and unblurred (THEME, "Glass layers").** **Why:** some people find see-through layers hard to read. **Pass:** with the setting on, the bar, menus, sheet and dialog show a solid colour and no blur.
- **Set the `lang` attribute to the page language.** **Why:** correct Vietnamese pronunciation. **Pass:** `document.documentElement.lang` follows the language switch.

## 14. Language and formats

- **Offer English and Vietnamese on every page; default to English.** A first visit is in English whatever the browser language; the choice is remembered in a cookie. **Why:** one predictable start, with a one-click switch. **Pass:** a browser set to Vietnamese still opens in English on first visit.
- **Name the languages in their own tongue ("English", "Tiếng Việt") in the switch.** **Why:** each reader finds their own. **Pass:** both names show.
- **Keep the same page, filters and open record when the language changes.** **Why:** switching must not lose work. **Pass:** the address query survives the switch.
- **Take every string from the next-intl catalogues (`en`, `vi`); write none inline.** A key missing in `vi` falls back to English and is reported as a defect. **Why:** a hard-coded string cannot be translated. **Pass:** both catalogues have the same keys.
- **Show typed data as typed:** names, answers, notes and comments are never translated. **Why:** translation corrupts personal data. **Pass:** a Vietnamese name looks identical in both languages.
- **Have a native reader check Vietnamese copy before release.** **Why:** machine-checked Vietnamese misses register and tone. **Pass:** a sign-off is recorded in the page SPEC.
- **Write sentence case; use one label per intent ("Sign in", never also "Log in"; "Apply now" on public pages); let buttons say what happens.** **Why:** a consistent vocabulary. **Pass:** a search finds one label per intent.
- **Use no em dash or en dash in interface text.** **Why:** plain punctuation reads the same in both languages. **Pass:** a search of `src` finds zero.
- **Format through shared helpers that follow the chosen language** (date-fns with the `vi` locale; `Intl` for numbers). **Why:** ad-hoc formats drift. **Pass:** no `toLocaleString` call in components.

| Kind | English | Vietnamese |
|---|---|---|
| Date | `d MMM yyyy` (5 Dec 2026) | `dd/MM/yyyy` |
| Date and time | `d MMM yyyy, HH:mm` plus zone | `HH:mm dd/MM/yyyy` plus zone |
| Relative time (under 24 hours; full date in the tooltip) | 3 hours ago | 3 giờ trước |
| Money | 150,000 VND | 150.000 VND |
| Counts | 1 applicant, 38 applicants | 1 ứng viên, 38 ứng viên |

## 15. Motion

- **Treat motion as open to creativity.** A page may use any motion that serves it: entrances, looping or ambient motion, scroll effects, parallax, page transitions. Typical starting points: a Functional page uses hover, focus, feedback and state change; a Bridge page adds one entrance; a Showcase page tells its story with scroll. **Why:** motion is part of how a product feels, and the right amount differs by page. **Pass:** none required; a departure is noted in the page SPEC.
- **Switch every animation off under `prefers-reduced-motion`, and keep content visible and usable if scripts fail.** **Why:** motion can trigger vestibular symptoms, and a page that depends on a script breaks without it. **Pass:** with the setting on, nothing animates and every section is readable; with scripts blocked, every section is readable.
- **Prefer `transform` and `opacity` for continuous motion.** **Why:** they stay on the compositor and keep a phone smooth. **Pass:** no long-running animation of `width`, `height`, `top` or `left`.

## 16. Brand presence

- **Let the landing page carry the most spectacle, and let any other surface be as expressive as its job allows.** **Why:** the landing page earns attention, and a work screen stays usable first. **Pass:** text stays readable on every surface (the contrast tables pass).
- **Show the logo and wordmark in the public header, with at most one entrance on load.** **Why:** applicants should feel the club's identity without delay. **Pass:** the header shows both.
- **Limit the workspace's brand signatures to three: navy tiles (the navigation bar with the logo, its yellow extrusion and the wordmark; a page band; a sheet header); yellow meaning "a decision is waiting"; careful typography (tabular figures, a clear scale, generous line height for Vietnamese names).** **Why:** restraint keeps status colour meaningful. **Pass:** yellow appears only as a pending mark, a count badge, the edge of a waiting row, or the bar's extrusion.
- **Keep the base quiet and let decoration be a choice: soft rows on a tinted glass panel, thin borders, one shadow for floating layers; add colour, gradients and motion where they help.** **Why:** a quiet base makes the signatures and the status colours count. **Pass:** status colours keep their meaning wherever decoration is added.

## 17. Progressive web app

- **Provide an installable manifest** (name "NCT Workspace", `display: standalone`, theme and background colours equal to `--background`, icons cut from the official logo on `--plate`). **Why:** members use phones. **Pass:** the browser offers installation.
- **Keep the common tasks usable on a phone: apply, sign in, pay the fee, check tasks, review an applicant and decide.** Heavy tasks (roster import, semester setup) are designed for laptops and still work on a phone. **Why:** most use is on phones. **Pass:** each common task completes at 390px.
- **Allow no offline writes in Phase 1.** **Why:** queued writes need conflict handling. **Pass:** offline shows the banner and refuses the write.

## 18. Sample data

- **Make sample records obviously fake:** Vietnamese placeholder names ("Nguyễn Văn A"), emails on `example.com`, phone numbers such as `0900 000 001`, and sample files that say "SAMPLE, not a real person" on their first page. **Why:** a sample must never pass for a person. **Pass:** no real name, email, phone or CV exists in designs, demos or tests.
- **Show a "Sample data" banner on every screen that shows them.** **Why:** nobody should act on fake data. **Pass:** the banner is present.

## 19. Definition of done for a page

A page is done only once it has run in a real browser and its screenshots were inspected. Each item blocks the merge.

- [ ] Built from shadcn components customised to the tokens, with no literal values in components.
- [ ] Every state in section 9 that applies is present.
- [ ] The test matrix in section 5.5 passes in light and dark, in English and Vietnamese, with screenshots kept.
- [ ] Every string is in both catalogues, and Vietnamese is flagged for the native reader.
- [ ] A keyboard pass works and focus is always visible.
- [ ] The browser console shows no error.
- [ ] `node docs/tools/theme-check.mjs contrast` exits 0 and every colour in use is covered.
- [ ] Every status has a written label.
- [ ] A search for em dashes and en dashes finds zero.
- [ ] The `web-design-guidelines` review ran and its problems are listed and fixed.
- [ ] Each role that can open the page was checked, and hidden actions are confirmed hidden.
- [ ] The page SPEC names its class and its page-specific decisions, including any deliberate departure from these rules.
