# AGENTS.md — instructions for AI agents working with this repo

This repository provisions and runs a self-hosted **OpenCode V2** agent server in Docker, meant to be triggered from **n8n** (community node `n8n-nodes-opencode-v2`). You are probably an AI agent asked to set it up, run it, verify it, extend it, or debug it. Follow this file instead of asking a human for step-by-step instructions.

If a required secret is missing (see [Secrets you cannot invent](#secrets-you-cannot-invent)), stop and ask for that one value. Everything else is yours to do.

## Components

| Component | What it is | Responsibility |
| --- | --- | --- |
| `opencode-server` container | `debian:bookworm-slim` + OpenCode CLI `2.4.6` + Node 22/npm, Bun, Python 3, git, `gh`, ripgrep, jq, curl, openssh-client (see `TOOLS.md`) | Runs `opencode serve` on `0.0.0.0:4096`; executes agents and tools; owns sessions/permissions |
| Host folder `~/Desktop/projects-opencode` | bind-mounted to `/workspace` | The **only** host folder the container can see; agents read/write projects here |
| `docker/opencode.json` | OpenCode config mounted read-only at `/root/.config/opencode/opencode.json` | Providers, default model for primary agents (`opencode-go/deepseek-v4.1-flash`), permissions, `instructions: ["/workspace/global-rules/RULES.md"]` |
| Host folder `~/Desktop/projects-opencode/global-skills` | bind-mounted read-only at `/root/.config/opencode/skills` | Global skills (`<skill-id>/SKILL.md`) discoverable by every project/agent |
| Host folder `~/Desktop/projects-opencode/global-agents` | bind-mounted read-only at `/root/.config/opencode/agents` | Global primary role agents (`fractals-planner`, `fractals-developer`, `fractals-reviewer`) and subagents (`<name>.md`); tracked copies in `global-agents/` |
| Host folder `~/Desktop/projects-opencode/global-commands` | bind-mounted read-only at `/root/.config/opencode/commands` | Global slash commands (`fractals-plan`, `fractals-develop`, `fractals-review`); tracked copies in `global-commands/` |
| Host folder `~/Desktop/projects-opencode/global-plugins` | bind-mounted read-only at `/root/.config/opencode/plugins` | Guardrail plugin (`fractals-guardrails/`); tracked copies in `global-plugins/` |
| Host file `~/Desktop/projects-opencode/global-rules/AGENTS.md` | bind-mounted read-only at `/root/.config/opencode/AGENTS.md` | Shared global coding rules; tracked copy in `global-rules/AGENTS.md` |
| `~/.local/share/opencode/auth.json` | bind-mounted read-only into container | OpenCode Go / deepseek API keys; imported into container DB on first boot |
| `opencode-data` volume | mounted at `/root/.local/share/opencode` | Container DB (sessions, messages, imported credentials), logs |
| `.env` (gitignored) | compose environment | `OPENCODE_SERVER_PASSWORD` (required), `GH_TOKEN` (optional), `LITELLM_API_KEY` (optional) |
| n8n | outside this repo | Calls `http://<HOST>:4096` with Basic auth `opencode:<OPENCODE_SERVER_PASSWORD>` |

## Hard rules

- **Never commit or print secrets.** `.env`, real tokens and keys stay out of git, logs and chat. Use `{env:VAR}` in `docker/opencode.json` and `${VAR}` in `docker-compose.yml`; never inline a key into a tracked file.
- **Never delete user data.** Do not remove files in `~/Desktop/projects-opencode` unless explicitly asked. Delete only the test sessions you created (`DELETE /api/session/{id}`).
- **Do not run `docker compose down -v`** unless rotating OpenCode Go credentials / explicitly asked — it wipes the container DB and all session history.
- **No architecture emulation.** Do not add `--platform=linux/amd64`; the image must stay native (`arm64` on Apple Silicon).
- **Keep ports/mounts stable**: `0.0.0.0:4096:4096`, host `~/Desktop/projects-opencode` → `/workspace`, container user root, Basic-auth username is always `opencode`.
- **When adding a tool:** add it to `Dockerfile` apt list (pin where practical), update `TOOLS.md`, rebuild with `docker compose up -d --build`, verify inside the container.
- **When changing behaviour:** update `README.md` / `TOOLS.md` in the same change. Keep `OPENCODE_VERSION` pinned.
- **The global rules files** (`~/Desktop/projects-opencode/global-rules/RULES.md` and `AGENTS.md`) are guidance for agent sessions, not a sandbox; hard limits belong in permissions and the `fractals-guardrails` plugin.

## Development-loop skills

The tracked `global-skills/` contains curated skills. Copy with `cp -Rn global-skills/. ~/Desktop/projects-opencode/global-skills/` without overwriting existing skills. The host skills folder is also reachable via the writable `/workspace/global-skills`; the read-only discovery mount alone does not enforce immutability. The Dockerfile provides a pinned Playwright CLI and Chromium; rebuild and verify browser launch on the target host before claiming success. n8n grants high-level plan approval, and the development agent autonomously breaks the approved work into tasks; no approval per task. Preserve the n8n response schema and report blockers honestly.

## Bootstrap (idempotent checklist)

1. **Docker running:** `docker info` succeeds; otherwise start Docker Desktop (`open -a Docker` on macOS) and wait until it responds.
2. **Environment:** in the repo root, if `.env` is missing copy `.env.example`. Fill `OPENCODE_SERVER_PASSWORD` with a long random value (`openssl rand -base64 32`). `GH_TOKEN` and `LITELLM_API_KEY` may stay empty.
3. **Workspace + rules:**
   ```bash
   mkdir -p ~/Desktop/projects-opencode/global-rules ~/Desktop/projects-opencode/global-skills ~/Desktop/projects-opencode/global-agents ~/Desktop/projects-opencode/global-commands ~/Desktop/projects-opencode/global-plugins
   cp -Rn global-rules/. ~/Desktop/projects-opencode/global-rules/
   [ -f ~/Desktop/projects-opencode/global-rules/RULES.md ] || printf '# Global Rules\n\n- Rules every agent session must follow.\n' > ~/Desktop/projects-opencode/global-rules/RULES.md
   cp -Rn global-skills/. ~/Desktop/projects-opencode/global-skills/
   cp -Rn global-agents/. ~/Desktop/projects-opencode/global-agents/
   cp -Rn global-commands/. ~/Desktop/projects-opencode/global-commands/
   cp -Rn global-plugins/. ~/Desktop/projects-opencode/global-plugins/
   ```
   `global-skills/`, `global-agents/`, `global-commands/`, `global-plugins/` and `global-rules/AGENTS.md` must exist because they are bind-mount sources. Keep only skill folders / `*.md` skills in `global-skills/` — a stray non-skill file at that root (e.g. `README.txt`) breaks skill discovery. Docs about skills belong in this repo, not inside `global-skills/`. `global-agents/*.md` are Markdown agent definitions (frontmatter `description`, `mode`, `model`, `permissions` + system prompt body). Per-client templates live in `templates/client/` and are copied into client repos during onboarding, not into the global config directory.
4. **Credentials file must exist** (even empty) or Docker creates a directory at the mount point:
   ```bash
   mkdir -p ~/.local/share/opencode
   [ -f ~/.local/share/opencode/auth.json ] || echo '{}' > ~/.local/share/opencode/auth.json
   ```
   With an OpenCode Go key it must be `{ "opencode-go": { "type": "api", "key": "oc_sk_..." } }`.
5. **Choose the model.** `docker/opencode.json` defaults primary agents to `opencode-go/deepseek-v4.1-flash` (DeepSeek V4.1 Flash 1214); the curated global subagents in `global-agents/` override their own model to `opencode-go/deepseek-v4.1-flash-fast` (1214 Fast). If there is no `opencode-go` key in `auth.json`, change `"model"` to a free model such as `opencode/deepseek-v4.1-flash-free` and update the subagent frontmatter models too (free tier has daily limits; no key required). Leave the LiteLLM provider alone unless replacing it with the user's own gateway.
6. **Start:** `docker compose up -d --build`, then wait for `healthy`:
   ```bash
   for i in $(seq 1 40); do [ "$(docker inspect -f '{{.State.Health.Status}}' opencode-server 2>/dev/null)" = healthy ] && break; sleep 1; done
   ```
7. **Verify with a real prompt** (below) and clean up the test session.
8. **Report the n8n credential:** Server URL `http://$(tailscale ip -4 2>/dev/null | head -1):4096` (or `http://127.0.0.1:4096` if n8n is on this host), Username `opencode`, Password = `OPENCODE_SERVER_PASSWORD`.

## Verify (API smoke test)

```bash
set -a; source .env; set +a
U="http://127.0.0.1:4096"; A="opencode:$OPENCODE_SERVER_PASSWORD"
curl -s -u "$A" "$U/api/info"                                   # {"version":"2.4.6",...}
curl -s -u "$A" "$U/api/agent?location[directory]=/workspace"   # agents: build, plan, explore, general...
curl -s -u "$A" "$U/api/model?location[directory]=/workspace"   # includes opencode/*-free and opencode-go/*

# prompt → wait → read (returns once queued; wait blocks until idle)
SID=$(curl -s -u "$A" -H 'content-type: application/json' -X POST "$U/api/session" \
  -d '{"title":"agent smoke","location":{"directory":"/workspace"}}' | jq -r .data.id)
MID=$(curl -s -u "$A" -H 'content-type: application/json' -X POST "$U/api/session/$SID/prompt" \
  -d '{"text":"Reply with exactly: SMOKE_OK"}' | jq -r .data.id)
curl -s -u "$A" -X POST "$U/api/experimental/session/$SID/wait" -o /dev/null -w "wait HTTP %{http_code}\n"
curl -s -u "$A" "$U/api/session/$SID/message?order=desc&limit=20" | jq -r '.data[] | select(.type=="assistant") | .content[]? | select(.type=="text") | .text' | head -3
curl -s -u "$A" -X DELETE "$U/api/session/$SID" -o /dev/null -w "cleanup %{http_code}\n"
```

Success = `wait HTTP 204`, reply contains `SMOKE_OK`, cleanup `204`. If the model fails with `provider.auth`/401, the key is missing/expired; with `provider.no-route`/unavailable, wait ~3 s after start for the model catalog or pick another model. Free-tier rate limits return a usage error — pick another `opencode/*-free` or a subscription model.

## API quick reference (Basic auth `opencode:$OPENCODE_SERVER_PASSWORD`)

| Action | Request |
| --- | --- |
| Server info / credential test | `GET /api/info` |
| Create session (custom `id` is idempotent, must start `ses`) | `POST /api/session` `{id?, title?, agent?, model?, location:{directory}, permissions?, metadata?}` |
| Send prompt (returns when queued) | `POST /api/session/{id}/prompt` `{text}` → user message with `id` |
| Wait until idle | `POST /api/experimental/session/{id}/wait` → `204` |
| Read messages (newest first) | `GET /api/session/{id}/message?order=desc&limit=50` — assistant text in `content[].text`, turn outcome in the `idle` message |
| Switch agent / model / permissions | `POST /api/session/{id}/agent` `{agent}` · `POST /api/session/{id}/model` `{model}` · `PATCH /api/session/{id}` `{permissions:[...]}` |
| Interrupt | `POST /api/session/{id}/interrupt` |
| Delete session | `DELETE /api/session/{id}` |
| Pending permissions / reply | `GET /api/session/{id}/permission` · `POST /api/session/{id}/permission/{requestId}/reply` `{decision:"once"\|"always"\|"reject"}` |
| Files: read / list / find | `GET /api/fs/read/<path>?location[directory]=/workspace` (raw bytes) · `GET /api/fs/list?location[directory]=/workspace[/<project>]` · `GET /api/fs/find?location[directory]=/workspace/<project>&query=<name>` |
| Models / default / agents / providers | `GET /api/model` · `/api/model/default` · `/api/agent` · `/api/provider` (all accept `?location[directory]=...`) |
| Credentials stored in container DB | `GET /api/credential` |

**n8n node facts:** `Chat → Send Message` uses the raw Conversation Key and derives session id `ses_n8n_<key>`; every **Session** operation (`Send Prompt`, `Get Result`, `Interrupt`, …) needs the full `ses_…` id. Working Directory must be a **container path** (`/workspace/<project>`); the folder must already exist on the host or `LocationNotFoundError` is raised. `Send Prompt` with *Wait for Completion* OFF returns `{sessionId, messageId, status:"running"}` immediately; `Get Result` is a single check (`status:"running"` if not finished), so poll it.

## Recipes

- **Add a project folder:** `mkdir -p ~/Desktop/projects-opencode/<name>` → n8n working directory `/workspace/<name>`. Sessions keep the directory they were created with; delete/recreate the session to move it.
- **Change default model:** edit `"model"` in `docker/opencode.json` → `docker compose restart opencode` → confirm `GET /api/model/default?location[directory]=/workspace`.
- **Add/edit global rules:** edit `~/Desktop/projects-opencode/global-rules/RULES.md` or `AGENTS.md` (no restart; applied before the next model request). Project rules go in `<project>/AGENTS.md`; skills in `<project>/.opencode/skills/<id>/SKILL.md`; custom agents in `<project>/.opencode/agents/<name>.md`.
- **Add a global command or plugin:** add Markdown command files under `global-commands/` or plugin packages under `global-plugins/`, copy with `cp -Rn` to `~/Desktop/projects-opencode/global-commands/` or `global-plugins/`, and verify with `opencode debug config` / the `/api/command` API or container logs. Plugin entry points are referenced explicitly in `docker/opencode.json` under `plugins`.
- **Add a global skill:** create `~/Desktop/projects-opencode/global-skills/<id>/SKILL.md` (folder name = skill ID, include frontmatter `name` + `description`; supporting files go beside `SKILL.md`). It is mounted read-only at `/root/.config/opencode/skills`, so every project sees it. Verify: `curl -u "opencode:$OPENCODE_SERVER_PASSWORD" "http://127.0.0.1:4096/api/skill?location[directory]=/workspace"` lists the ID after a short warm-up; ask an agent to use it and expect a `skill` tool call. Do not place README/notes files directly in `global-skills/`.
- **Add a global subagent:** create `global-agents/<name>.md` in this repo with frontmatter `description`, `mode: subagent`, `model`, `permissions` and the system prompt as body; copy to `~/Desktop/projects-opencode/global-agents/` (mounted read-only at `/root/.config/opencode/agents`). Verify: `GET /api/agent?location[directory]=/workspace` lists `<name>` with `mode: subagent` (allow a few seconds warm-up after restart); prompt a primary agent to "use the `<name>` subagent" and check a child session appears (`GET /api/session?parentID=<parent>`). n8n notes: the node's Agent dropdown hides subagent-mode agents; the session permission preset must allow `subagent` (`Workspace Write`/`Full Auto`, or Custom JSON); subagents run in background child sessions and the parent may go idle before their report arrives, so don't gate a sync n8n turn on subagent output.
- **Add an MCP server:** add under `mcp.servers` in `docker/opencode.json` (`type:"remote"` preferred; local commands must exist in the container, e.g. `npx`/`bunx`/`python3`). Secrets via `{env:VAR}` + compose `environment:`. Restart the container.
- **Rotate `GH_TOKEN`:** update `.env` → `docker compose up -d` (recreate applies env) → `docker exec opencode-server gh auth status`. The container CMD runs `gh auth setup-git` so git HTTPS uses `gh auth git-credential` with `GH_TOKEN`.
- **Rotate OpenCode Go key:** update `~/.local/share/opencode/auth.json` → `docker compose down -v && docker compose up -d` (the key is imported into the DB on first boot; a plain restart keeps the old key) → re-verify with a prompt. This wipes container sessions.
- **Add a tool:** edit apt list in `Dockerfile` → update `TOOLS.md` → `docker compose up -d --build` → check `docker exec opencode-server <cmd> --version`.

## Known pitfalls

| Symptom | Cause / fix |
| --- | --- |
| `LocationNotFoundError: Location not found: /workspace/<project>` | Folder missing on host. Create it; delete the broken session and retry. |
| `OpenCode did not accept the message within 300s` (n8n) | Usually the missing folder above, or slow plugin prompt hooks in a project folder. |
| `Expected a string starting with "ses" at "id"` | Passed a conversation key to a **Session** operation — use the full `ses_…` id. |
| `provider.auth ... API key has expired` | New key in `auth.json`, then `docker compose down -v && docker compose up -d`. |
| LiteLLM receives literal `{env:...}` / `{file:...}` | `{env:VAR}` is substituted once; the env value must be the real key, not another template. `LITELLM_API_KEY` in `.env` holds the real key. |
| Agent/model dropdown "Error fetching options" in n8n | Load-options can't evaluate expressions; keep `(Keep Current / Default)` or type an expression like `{{ 'build' }}`. |
| Models list empty right after start | Catalog still loading — wait a few seconds; `GET /api/model`. |
| Global skills not listed in `/api/skill` | Wait a few seconds after restart; ensure `global-skills/<id>/SKILL.md` has frontmatter `description`; remove any non-skill files (README/notes) directly at the `global-skills/` root. |
| Global subagent missing from `/api/agent` | Wait a few seconds after restart; check the file is in `~/Desktop/projects-opencode/global-agents/<name>.md`, has YAML frontmatter with `description` and `mode: subagent`, and the `global-agents` mount is present in `docker-compose.yml`. |
| Subagent output not in the n8n reply | Subagents finish in background child sessions; the parent can go idle first. Poll the child or keep gated steps as separate primary sessions. |
| n8n can't reach server | Credential URL must be reachable from the n8n host/container: `curl -u opencode:<pw> http://<host>:4096/api/info` (401 without creds = reachable). Check Tailscale on both sides. |

## Secrets you cannot invent

Ask the user only for these when needed: **`OPENCODE_SERVER_PASSWORD`** can be generated by you (`openssl rand -base64 32`); **`GH_TOKEN`** is optional (user must supply a PAT if authenticated GitHub is needed); **OpenCode Go API key** is optional (user must supply from OpenCode Console; otherwise use free models); **`LITELLM_API_KEY`** is optional (user's own gateway key, or replace/remove the litellm provider); **n8n access** (n8n is outside this repo).
