# NIW interface patterns

Use [Khang’s design rules](DESIGN.md) and [theme](THEME.md) for the underlying tokens. The landing page reviewed for this pass is `frontend/admin-pages@131ab659`, especially its header, hero and sign-in card. The reference pairs a compact identity bar with a large sentence-case headline, navy grid, pale logo plate and yellow accent. Keep transactional controls on quiet surfaces.

## Constructing a screen

All paths below are under `packages/frontend/src`. Use the Be Vietnam Pro family from the root layout. Reserve tightly tracked display type for the page title. Use 1rem body text and visible, sentence-case labels. Give related controls roughly 1rem separation. Read foreground, card, input, link, focus and tile colours from `app/globals.css` so both themes follow their measured contrast pairs.

- Compose `shared/components/entry-panel.tsx` with a localized title and a short paragraph. It renders the shared BrandMark, grid and page heading. Use one per entry page. The application receipt uses the same panel with the reference ID beneath it.
- For short sign-in flows, place EntryPanel beside one form. For long forms, follow `app/apply/page.tsx`: link a section index to semantic fieldsets, keep controls mounted, and use native form validation. On phones, put the guide before the fields and keep section links reachable. Keep the sticky guide for wide screens with enough height.
- Reuse `shared/ui/button.tsx`, `input.tsx` and `shared/components/email-code-input.tsx`. The code input supports pasting, leading zeros, mobile keyboards and browser autofill. Pass the length allowed by the relevant API. Applicant proof and member sessions use separate endpoints.
- Use native radio groups for exclusive choices. Present the optional second choice separately. For a PDF upload, keep a real, focusable file input over its drop target and show the selected filename. The server owns file validation.
- Use LanguageSwitch and ThemeSwitch in standalone navigation. Workspace routes inherit the existing navigation. Put strings in both locale catalogs.
- For asynchronous work, keep the action in place, announce progress and disable duplicate actions. Use inline status for receipt and closed states, alert text near failed actions, and the existing Sonner provider for transient notifications. Use shared/ui/skeleton.tsx for an existing content shape and shared/ui/alert-dialog.tsx when a decision genuinely needs confirmation.

## Review

Keep motion brief and respect reduced motion. Use the existing entry transition for a panel appearing. Background refreshes, typing and OTP entry should stay still. Native anchor navigation lets people move between sections without clearing their answers.

Check keyboard focus, native input labels, long Vietnamese text, both themes, zoom, 320px and 390px phone widths, tablet and desktop. A section marker shows the current section, never proof of verification. Capture changed form states and verify auth, upload and submission separately from visual screenshots.
