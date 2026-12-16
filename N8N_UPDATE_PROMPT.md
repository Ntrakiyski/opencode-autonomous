# n8n workflow update prompt

Paste the text below to the n8n agent that controls and updates the n8n workflow.

---

Update our n8n OpenCode workflow(s) to use the new OpenCode server capabilities. You have access to n8n — make the changes directly, then report exactly what changed and the result of a test run.

## OpenCode connection (already configured — do not change or expose secrets)

- Community node: OpenCode V2 (n8n-nodes-opencode-v2). Use the existing credential (OpenCode V2 API, "OpenCode Mac Doker"); do not print, duplicate or rotate the password.
- Server URL: http://100.95.245.60:4096, username opencode.
- Working Directory on every OpenCode node must be a container path: `/workspace/<project>` (for this project `/workspace/etera`). Never use a macOS path. The folder must already exist on the host.
- Chat → Send Message takes the raw `conversationKey` (the node derives `ses_n8n_<key>`). Every Session operation (Send Prompt, Get Result, Interrupt, Switch Agent, Get/Delete session) requires a full `ses_…` id, e.g. `{{ 'ses_n8n_' + $json.conversationKey }}`. Send Prompt with Wait for Completion OFF returns `{sessionId, messageId, status:"running"}` immediately; Get Result returns `status:"running"` or the final reply.

## Models

- New server default for primary agents: `opencode-go/deepseek-v4.1-flash` (DeepSeek V4.1 Flash 1214).
- For every primary session role (planning, development, review, verification): either clear Options → Model so the server default applies, or set it explicitly to `opencode-go/deepseek-v4.1-flash`. Change any primary-agent node still pinned to `opencode-go/deepseek-v4.1-flash-fast`.
- Existing persistent sessions keep the model they were created with. After updating, switch them to the new model by setting Options → Model to `opencode-go/deepseek-v4.1-flash` for the next message, or reset/recreate the session (new conversation key or delete session).
- Subagents already override their own model to `opencode-go/deepseek-v4.1-flash-fast` — do not assign that model to primary nodes.

## Global skills available on the OpenCode server (load via the skill tool)

`fractals-plan`, `fractals-development-loop`, `fractals-debugging`, `fractals-verification`, `fractals-technical-review`, `fractals-web-verification`.

The `skill` tool must be permitted (Full Auto or Custom permissions). `Workspace Write` and `Read Only` do not allow everything development/verification need.

## Changes per role

1. **Planning role** — add to its instructions:
   "Load and follow the fractals-plan skill before planning. Inspect the project and prepare the high-level plan, questions and acceptance criteria. Return the existing workflow JSON contract unchanged. Do not implement changes."

2. **Development role** — add to its instructions:
   "Load and follow the fractals-development-loop and fractals-verification skills. Use fractals-debugging when checks fail. For website changes, also use fractals-web-verification: Playwright CLI and Chromium are preinstalled in the container — run real functional browser assertions and capture desktop and mobile screenshots. Break the approved high-level plan into implementation tasks and complete and verify them autonomously. Do not request approval for individual tasks — high-level plan approval already happened in n8n. Return the exact JSON format requested by this workflow. Report blockers honestly and never claim a check passed unless it actually ran."
   Permissions for the development step: must allow edit, shell and skill. Use Full Auto (recommended; it denies question and external_directory) or Custom (JSON). Do NOT use Read Only or Workspace Write for development — Read Only blocks edit/shell, Workspace Write blocks shell.

3. **Technical review role** — add:
   "Load and follow the fractals-technical-review skill. Review the changes against the approved plan and acceptance criteria and return ready, changes or blocked with file and line references in the existing JSON contract."
   Permissions: needs read and shell (git diff/status inspection) — use Full Auto, or Custom JSON that allows read, skill and shell (and git commands) while denying edit if you want it read-only.

4. **Verification / web-verification role(s)** — add:
   "Load and follow the fractals-verification and/or fractals-web-verification skills. Use the preinstalled Playwright CLI and Chromium to run functional assertions and capture desktop and mobile screenshots. Return evidence paths and actual results in the existing JSON contract."
   Permissions: needs read, edit (for screenshot/artifact files), shell and skill — use Full Auto or Custom JSON.

If a role is combined into one session, combine the corresponding instructions for it.

## Optional subagents

The server exposes four global subagents that primary agents can call with the `subagent` tool (they are NOT in the node's Agent dropdown):

- `code-reviewer` — read-only review, returns ready / changes / blocked
- `debugger` — read-only failure investigation (shell allowed, no file edits)
- `researcher` — read-only code/web research
- `web-verifier` — Playwright functional assertions + screenshots

You may add to the development role prompt: "You may delegate focused side work to the code-reviewer, debugger, researcher or web-verifier subagents when useful."

Subagent permission must be allowed on the primary session (Full Auto or Workspace Write allow it; Read Only denies it). Important: subagents run in background child sessions and the parent may go idle ("I launched the subagent…") before the child's report arrives — do NOT make workflow gating depend on subagent output. Keep plan approval, technical review and final verification as their own primary sessions in n8n.

## Constraints and verification

- Preserve the existing n8n JSON response contracts and existing workflow structure/routing unless a change is required.
- Do not change credentials or print secrets.
- After updating, validate the workflow, run a test execution of the changed path, and report: nodes changed, model setting per node, permissions preset per node, any sessions reset, and the test result.
