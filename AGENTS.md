# Working in NIW

1. Run `git branch --show-current` and `git status --short` before editing. Use the owner’s branch in the [README](README.md).
2. Read the applicable sections of [Requirements](docs/REQUIREMENTS.md) and [Architecture](docs/ARCHITECTURE.md). Follow the latest lead-approved Excel task allocation. Resolve conflicts with the lead before implementing.
3. Inspect the existing routes, services, components and schema before adding functionality. Extend the existing page or service where it meets the need. Avoid redundant pages, parallel authentication systems and duplicate functionality.
4. Follow Khang’s [design rules](docs/DESIGN.md), [theme](docs/THEME.md), shared components and bilingual workspace conventions. Do not restore or extend the temporary `/staff` interface.
5. Keep changes in the assigned module. Coordinate shared contracts with consumers first. Avoid unnecessary dependencies and unrelated edits.
6. Enforce authorization in the backend for every protected read and write. Check department, ownership and project scope as applicable. Read semester dates from settings. Never hard-code dates, credentials or secrets.
7. Keep secrets, dependencies, uploaded private files and local databases out of Git. Use sample data only on isolated staging.
8. Obtain approval before merging, force-pushing or performing destructive Git operations. Preserve other developers’ branches.
9. Test the affected functionality before declaring it complete. Report commands, failed tests, limitations, unverified behavior and unresolved issues. Claim only what was verified.
10. For frontend work, follow [the shared design system](docs/DESIGN_SYSTEM.md). Reuse its components and check changed states in both languages and at phone widths.
