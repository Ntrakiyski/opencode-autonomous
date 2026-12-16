# `<CLIENT_NAME>` project instructions

This file is loaded after the global OpenCode rules in the server's `~/.config/opencode/AGENTS.md`. Those global rules remain in force and are not repeated here. Where this file is more restrictive, follow the stricter rule. Do not weaken global worktree, security, evidence, or JSON-contract requirements.

## Project identity

- Client: `<CLIENT_NAME>` (`<client-slug>`)
- Repository: `<repository URL>`
- Default/base branch: `<base branch>`
- Workspace on the coding server: `/workspace/<client-slug>`
- Product/application: `<one or two sentences describing the product and audience>`

## Stack and layout

- Framework/runtime: `<framework and runtime versions>`
- Package manager: `<npm|pnpm|yarn|bun|pip|uv|go|...>`
- Main application directories: `<paths>`
- Important configuration or content files: `<paths>`
- Generated or vendored directories that must not be edited directly: `<paths>`

## Commands

Run commands from the repository root unless noted.

- Install dependencies: `<command>`
- Typecheck: `<command>`
- Lint/format check: `<command>`
- Unit/integration tests: `<command>`
- Build: `<command>`
- Start app locally: `<command>`
- Web verification target: `<URL or local start command>`

If a command is unavailable in the container, report it as blocked instead of claiming it passed.

## Architecture and conventions

- `<key patterns, routing/data flow, state ownership, component conventions>`
- `<how to add a page/component/API route/test in this repo>`
- `<content, localization, styling, accessibility, or design-system rules>`
- `<database/migration/API compatibility rules>`

## Definition of done

- The change satisfies every approved acceptance criterion.
- Relevant checks and tests pass, with actual results recorded.
- Website changes include functional browser assertions and desktop and mobile screenshots captured under `.fractals/evidence/`.
- No secrets, personal data, unrelated refactors, or changes outside the approved scope are included.
- `REVIEW.md` requirements are satisfied when present.

## Review focus

- `<client-specific risks, regressions, or compatibility constraints>`
- `<areas that need extra evidence or manual verification>`

## Detailed guidance

Put directory-specific rules in nested `AGENTS.md` files near the code they govern. Put reusable procedures in global skills rather than duplicating them here.
