# OpenCode Autonomous

### From client request to working software — with your team in control

**A self-hosted coding employee for the way an agency actually works.** OpenCode Autonomous provides the coding runtime behind a development loop orchestrated in n8n: understand the request, inspect the project, plan, build, test, review and iterate.

A client can describe an improvement in everyday language. The system can turn that request into a project-specific plan, carry out approved work in a dedicated Git worktree, and bring the right decisions back to the owner.

> **The vision:** let people focus on client conversations and decisions while an autonomous coding system handles the development work between them.

### The delivery loop

```mermaid
flowchart TD
    A["Client request via Gmail"] --> B["n8n identifies the project"]
    B --> C["Create request branch and worktree"]
    C --> D["Plan with OpenCode"]
    D --> E{"Owner reviews plan via Telegram"}
    E -- "Revise" --> D
    E -- "Approve" --> F["Develop and test"]
    F --> G["Technical review"]
    G -- "Fix findings" --> F
    G -- "Ready" --> H{"Owner approves staging"}
    H --> I["Deliver to project staging"]
    I --> J["Client reviews and gives feedback"]
    J --> F
```

Planning, development and technical review have distinct responsibilities. n8n makes the handoffs and decisions visible; OpenCode runs the coding sessions against the project workspace. Follow-up feedback belongs to the same improvement and can continue in its existing worktree.

### Built for an agency with multiple projects

- **Human requests, project context:** connect an incoming request to the right repository and its instructions.
- **A dedicated workspace per improvement:** create a Git branch and worktree before planning, then keep the work together through feedback.
- **A development loop:** plan, implement, run checks, review findings and repeat.
- **Human decisions where they matter:** use n8n to route plan reviews, questions and staging approvals to the owner.
- **A client feedback cycle:** share a staging URL and continue improving the same request as feedback arrives.
- **Project learning:** capture lessons from sessions to inform project instructions, tools and future work.

### What's in this repository

This repository provides the **self-hosted OpenCode V2 runtime**: a Docker image and Compose setup, project workspace mount, model and provider configuration, persistent session data, and instructions for connecting the OpenCode community node in n8n.

**n8n workflows are maintained outside this repository.** The Gmail, Telegram, Git worktree, review, staging and feedback steps shown above describe the intended end-to-end system; they require their own workflows and integrations. A working n8n-to-OpenCode session is the starting point, not evidence that every stage is already deployed.

---

# OpenCode Server for n8n

A self-hosted **OpenCode V2** coding-agent server running in Docker, designed to be triggered from **n8n** with the community node [`n8n-nodes-opencode-v2`](https://github.com/aorizondo/n8n-nodes-opencode-v2). Agents execute inside the container and can only touch one host folder, mounted as `/workspace` (default on macOS: `~/Desktop/projects-opencode`).

```
┌─────────┐   Basic auth over your network   ┌──────────────────────────────┐
│   n8n   │ ───────────────────────────────▶ │  opencode-server (Docker)     │
│ OpenCode│   http://<TAILSCALE_IP>:4096     │  Debian 12 slim               │
│ V2 node │ ◀─────────────────────────────── │  OpenCode 2.4.6 + tools       │
└─────────┘   reply / sessionId / status      └──────────────┬───────────────┘
                                                              │ bind mount
                                              ~/Desktop/projects-opencode ◀▶ /workspace
```

- **n8n** lives outside this repo. It holds the workflow, the OpenCode V2 node and the credential.
- **This repo** owns the OpenCode side: container image, compose file, OpenCode config, secrets and docs.

## Prerequisites

### Required

1. **Docker Desktop** (macOS/Windows) or Docker Engine + Compose v2 (Linux), running.
   - Native architecture only (`arm64` on Apple Silicon); do not use `--platform=linux/amd64`.
   - ~1.2 GB disk for the image; 2 GB RAM is plenty (the container idles at ~175 MB).
   - Host port **4096** must be free.
2. **At least one model provider** inside OpenCode (see [Models and providers](#models-and-providers)):
   - **Free — no key, no subscription:** OpenCode's free models work out of the box with daily usage limits, e.g. `opencode/deepseek-v4.1-flash-free`. Select one in the n8n node under **Options → Model**, or set it as default in `docker/opencode.json`.
   - **OpenCode Go subscription (optional, paid):** API key from the [OpenCode Console](https://opencode.ai/console) in `~/.local/share/opencode/auth.json`. Required only if you want the repo's default model, `opencode-go/deepseek-v4.1-flash` (DeepSeek V4.1 Flash 1214). Without a subscription, change `"model"` in `docker/opencode.json` to a free model such as `opencode/deepseek-v4.1-flash-free`.
   - **LiteLLM / any OpenAI-compatible gateway (optional):** the `providers.litellm` block in `docker/opencode.json` is the author's example gateway (`litellm.gccssofia.com`). Provide `LITELLM_API_KEY` in `.env`, or replace/remove that provider block for your own setup.
3. **A network path from n8n to this host's port 4096.** The container publishes `0.0.0.0:4096`, protected by HTTP Basic auth. Common options:
   - **Tailscale (recommended when n8n is on another machine):** install Tailscale on the Docker host and make sure the n8n machine/container is on the same tailnet. Use `http://<TAILSCALE_IP>:4096` (find it with `tailscale ip -4`).
   - **n8n on the same machine:** `http://127.0.0.1:4096`.
   - **n8n in Docker on the same machine:** `http://host.docker.internal:4096`.
   - **n8n Cloud / elsewhere without a VPN:** put a tunnel (Cloudflare Tunnel, Tailscale Funnel, …) with its own auth in front of `:4096`.
4. **n8n (self-hosted)** with the community node installed: **Settings → Community Nodes → Install** → `n8n-nodes-opencode-v2`.
5. **A GitHub token for `gh` (optional auth for a mandatory tool).** The image always includes the GitHub CLI (`gh`) and `git`; public clones work with no token. For authenticated `gh` commands, private repos, or `git push`, add a token as `GH_TOKEN` in `.env` — a fine-grained PAT limited to the repos the agent should touch, or `gh auth token` from an already logged-in host. Without it, `gh` is simply unauthenticated.
6. **Host folders** (the bind mount source must exist):
   ```bash
   mkdir -p ~/Desktop/projects-opencode/global-rules ~/Desktop/projects-opencode/global-skills ~/Desktop/projects-opencode/global-agents ~/Desktop/projects-opencode/global-commands ~/Desktop/projects-opencode/global-plugins
   cp -Rn global-rules/. ~/Desktop/projects-opencode/global-rules/
   cp -Rn global-skills/. ~/Desktop/projects-opencode/global-skills/
   cp -Rn global-agents/. ~/Desktop/projects-opencode/global-agents/
   cp -Rn global-commands/. ~/Desktop/projects-opencode/global-commands/
   cp -Rn global-plugins/. ~/Desktop/projects-opencode/global-plugins/
   ```
   And the credentials file must exist even if empty (Docker would otherwise create a directory there):
   ```bash
   mkdir -p ~/.local/share/opencode
   echo '{}' > ~/.local/share/opencode/auth.json   # only if you don't use OpenCode Go
   ```
   To use OpenCode Go, write the key into `~/.local/share/opencode/auth.json` instead:
   ```json
   { "opencode-go": { "type": "api", "key": "oc_sk_your_new_key" } }
   ```

### Not required

- No OpenCode CLI on the host — it runs inside the image.
- No Tailscale account strictly needed if n8n runs on the same machine.
- No `@opencode/client`, Bun or Node on the host — the n8n node talks to the server directly over HTTP.

## Repo contents

| Path | Purpose |
| --- | --- |
| `Dockerfile` | Image recipe: `debian:bookworm-slim` + Node 22/npm/npx, Bun, Python 3, git, **gh (GitHub CLI)**, ripgrep, jq, curl, openssh-client, and the pinned OpenCode CLI (`2.4.6`). No secrets baked in. |
| `docker-compose.yml` | Runs `opencode-server` on `0.0.0.0:4096`, injects env, mounts config/credentials/workspace, healthcheck, persistent data volume. |
| `docker/opencode.json` | Container OpenCode config: providers, default model, permissions/policies, MCP servers (Context7, Firecrawl), guardrail plugin, experimental settings, global instructions. |
| `global-rules/` | Shared `RULES.md` and global `AGENTS.md` rules (copied to `~/Desktop/projects-opencode/global-rules/`). |
| `global-skills/` | Curated global skills including `find-skills` and the Fractals skills (copied to `~/Desktop/projects-opencode/global-skills/`). |
| `global-agents/` | Primary role agents (`fractals-planner`, `fractals-developer`, `fractals-reviewer`) and subagents (`code-reviewer`, `web-verifier`, `researcher`, `debugger`) (copied to `~/Desktop/projects-opencode/global-agents/`). |
| `global-commands/` | TUI slash commands `fractals-plan`, `fractals-develop`, `fractals-review` (copied to `~/Desktop/projects-opencode/global-commands/`). |
| `global-plugins/` | Guardrail plugin `fractals-guardrails/` (copied to `~/Desktop/projects-opencode/global-plugins/`). |
| `templates/client/` | Per-client `AGENTS.md` and `REVIEW.md` templates to copy into onboarding client repositories. |
| `TOOLS.md` | Every tool/command included in the image, versions, why, and how to add more. |
| `AGENTS.md` | Machine-oriented instructions for AI agents that set up, operate, verify or extend this repo (bootstrap checklist, API smoke test, recipes, pitfalls). |
| `N8N_UPDATE_PROMPT.md` | Copy-paste prompt for an AI agent that maintains the n8n workflow (skills, roles, models, permissions, subagents). |
| `.env` (gitignored) / `.env.example` | `OPENCODE_SERVER_PASSWORD` (required), `GH_TOKEN` (optional), `LITELLM_API_KEY` (optional). |
| `package.json` | Optional convenience scripts (`bun run docker:up`, etc.). Plain `docker compose` works too. |

## Quick start

```bash
cp .env.example .env          # set OPENCODE_SERVER_PASSWORD (required); GH_TOKEN / LITELLM_API_KEY optional
# copy host folders and create auth.json (see Prerequisites)
docker compose up -d --build  # build image and start (or: bun run docker:up)
docker compose ps             # should show healthy
```

Health check (replace `<TAILSCALE_IP>` with your host IP / `127.0.0.1`):

```bash
curl -u "opencode:$OPENCODE_SERVER_PASSWORD" http://<TAILSCALE_IP>:4096/api/info
```

Day-2 commands:

```bash
docker compose logs -f        # follow server log
docker compose restart opencode
docker compose down           # stop, keep container sessions
docker compose down -v        # stop + wipe container DB/credentials (see notes)
docker compose up -d --build  # rebuild image (Dockerfile / tool changes)
```

## n8n credential (OpenCode V2 API node)

| Field | Value |
| --- | --- |
| Server URL | `http://<TAILSCALE_IP>:4096` (or `http://127.0.0.1:4096` if n8n is on this machine, `http://host.docker.internal:4096` for Docker Desktop containers) |
| Username | `opencode` |
| Password | `OPENCODE_SERVER_PASSWORD` from `.env` |

**Test** calls `GET /api/info`.

## Workspace — `~/Desktop/projects-opencode`

Mounted at `/workspace` in the container (the only host folder the container can see). Use **container paths** as the node's *Working Directory*:

- `/workspace/<project>` — e.g. `/workspace/etera`. Create `~/Desktop/projects-opencode/<project>` on the host before the first session (otherwise OpenCode returns `LocationNotFoundError`).
- `/workspace/global-rules/RULES.md` — global rules (see below).
- A session's working directory is fixed when the session is created; reuse the same conversation key to continue it, or delete the session to start fresh at a new path.
- The mount source is `~/Desktop/projects-opencode` on macOS; on Linux/Windows adjust the path in `docker-compose.yml` (e.g. `${HOME}/projects-opencode`).

### Global rules and skills

**Global rules** — `docker/opencode.json` declares:

```json
"instructions": ["/workspace/global-rules/RULES.md"]
```

So every session — any working directory, agent or model, sync or async, including subagents — gets `global-rules/RULES.md` in its prompt context. `global-rules/AGENTS.md` is also mounted read-only at `/root/.config/opencode/AGENTS.md`, so OpenCode loads the shared global coding rules automatically. Edit the files on the host and they apply before the next model request (no restart/rebuild). A project's own `AGENTS.md`, skills in `.opencode/skills/`, and custom agents in `.opencode/agents/` layer on top. Rules are guidance; hard limits come from permissions.

**Global commands and plugins** — `global-commands/` is mounted read-only at `/root/.config/opencode/commands`, and `global-plugins/` at `/root/.config/opencode/plugins`. The `fractals-guardrails` plugin denies publication, infrastructure, secret-path and destructive shell actions, and blocks edits to git metadata.

**Global skills** — `docker-compose.yml` mounts `~/Desktop/projects-opencode/global-skills` read-only at `/root/.config/opencode/skills`, OpenCode's global skills directory. Every project and agent can discover these skills. Add one folder per skill:

```text
~/Desktop/projects-opencode/global-skills/
└── <skill-id>/
    ├── SKILL.md          # required
    ├── scripts/…         # optional supporting files
    └── references/…      # optional supporting files
```

```markdown
---
name: Site Copy
description: Write website copy in our brand voice. Use for landing pages, emails, product descriptions.
---

Read `references/brand-voice.md`, then draft the copy the user asks for.
```

- The **folder name is the skill ID** (lowercase kebab-case); the agent sees only `name` + `description` and loads the body via the `skill` tool (or `@<skill-id>` in a prompt). Always include a `description` or the skill is not advertised.
- Put **only skill folders / `*.md` skills** in `global-skills/` — do not drop READMEs or other files at that root (a stray `README.txt` there broke discovery in testing; keep docs here instead).
- Changes are picked up live (new session is safest). The discovery mount is read-only, but the skills are also reachable through the writable /workspace parent; see Development skills and browser verification. Project-specific skills go in `<project>/.opencode/skills/`.

**Global subagents** — `docker-compose.yml` mounts `~/Desktop/projects-opencode/global-agents` read-only at `/root/.config/opencode/agents`, OpenCode's global agents directory. Tracked copies live in `global-agents/` in this repo (copy with `cp -Rn global-agents/. ~/Desktop/projects-opencode/global-agents/`). Curated subagents (all `mode: subagent`, model `opencode-go/deepseek-v4.1-flash-fast`):

| Subagent | Permissions | Purpose |
| --- | --- | --- |
| `code-reviewer` | read-only + read-only git commands (`git diff/status/log/show`), no edits | Independent review; loads `fractals-technical-review`; returns `ready` / `changes` / `blocked` |
| `web-verifier` | read, edit (artifacts), shell (Playwright), no subagents | Loads `fractals-web-verification`; runs headless Chromium assertions + desktop/mobile screenshots |
| `researcher` | read/search/web only, no edits/shell | Focused codebase/docs/web lookups, concise answer with sources |
| `debugger` | read + shell (diagnostics), no edits | Loads `fractals-debugging`; reproduces failures, returns root cause + proposed fix |

All four also deny `question`, `external_directory` and `subagent` so they never hang waiting for a human. Add one Markdown file per agent: `global-agents/<name>.md` with frontmatter `description`, `mode: subagent`, `model`, `permissions`; the body is its system prompt.

Primary role agents (`mode: primary`, model `opencode-go/deepseek-v4.1-flash`) mirror the workflow roles and are paired with commands in `global-commands/`:

| Agent | Command | Permissions |
| --- | --- | --- |
| `fractals-planner` | `/fractals-plan` | Read/search/skill plus Context7 and Firecrawl MCP; no edit or shell |
| `fractals-developer` | `/fractals-develop` | Full tools except `question` and `external_directory` |
| `fractals-reviewer` | `/fractals-review` | Read/search/skill/shell plus Context7 and Firecrawl MCP; no edit |

The global `AGENTS.md` and role-agent instructions supplement the n8n prompts; preserve the workflow JSON contracts.

**Using subagents from n8n:**
- The node's **Agent** dropdown only lists non-hidden **primary** agents; `mode: subagent` agents are launched by a primary agent through the `subagent` tool (ask in the prompt: *"Use the code-reviewer subagent to …"*). Use `mode: all` if you need a role directly selectable in n8n.
- The session's **Permissions** preset must allow subagent: `Read Only` denies it; `Workspace Write`/`Full Auto` allow it; `Custom (JSON)` needs `{"action":"subagent","resource":"*","effect":"allow"}` (or named resources). The subagent's own permissions still apply (e.g. `code-reviewer` can never edit).
- Subagents run in background child sessions. A parent may go idle with "I've launched the subagent…" **before** the child reports back, so don't rely on subagent output being included in the same sync `Chat → Send Message` turn. For gated review/verification steps in your workflow, keep them as their own primary sessions (as with the Fractals roles); use subagents for optional side work.

## Development skills and browser verification

The curated `global-skills/` in this repository contain Fractals-specific instructions for high-level planning, autonomous task execution, debugging, verification, technical review, and headless Playwright testing. They are original, focused instructions inspired by [planning-and-task-breakdown](https://github.com/addyosmani/agent-skills/tree/main/skills/planning-and-task-breakdown), [Superpowers](https://github.com/obra/superpowers), and [Playwright CLI](https://github.com/microsoft/playwright-cli). They are not copies or drop-in installs of those upstream skills.

n8n owns the high-level plan approval and staging decision. Once approved, the development role breaks the work into tasks and implements and verifies them without per-task owner approval. Preserve the existing n8n JSON contracts and route blockers to the workflow. Skills are instructions, not a workflow engine or a replacement for validation.

After pulling this repository on the Docker host, copy the curated skills into the existing global skills folder (existing skills are never overwritten by this command):

```bash
mkdir -p ~/Desktop/projects-opencode/global-skills
cp -Rn global-skills/. ~/Desktop/projects-opencode/global-skills/
```

The mount is read-only at `/root/.config/opencode/skills`, but the same host directory is also reachable through the writable `/workspace/global-skills` parent mount. Therefore it is not protected from agent edits by the read-only discovery mount alone.

Rebuild and verify on the host:

```bash
docker compose up -d --build
docker exec opencode-server playwright --version
docker exec opencode-server playwright cli --help
```

The image installs Playwright 1.59.1 and Chromium with OS dependencies. Run a real headless browser smoke test on the target architecture before relying on it; the image build and browser have not been verified by this change. A project may need a different matching browser version for its own pinned Playwright. Keep screenshots and traces under a request-specific worktree artifact directory and return their paths with the check evidence. Functional assertions and visual interpretation are distinct: visual review requires a vision-capable model and an image input path. Never mark blocked browser testing as passed. The mounted skills are discoverable after copying; explicitly tell each n8n role to load its relevant skill, and allow the `skill` and shell tools as needed. n8n workflows are outside this repository.

## Models and providers

- **Free models:** enabled through OpenCode's `opencode` provider, no credentials needed, subject to daily usage limits — e.g. `opencode/deepseek-v4.1-flash-free`, `opencode/muse-ember-1.1-free`, `opencode/flint-v1.1-free`. Verified in this container: a prompt to `opencode/deepseek-v4.1-flash-free` returns normally. Pick one per message in the node (**Options → Model**) or make it default.
- **Default in this repo:** `opencode-go/deepseek-v4.1-flash` (DeepSeek V4.1 Flash 1214, OpenCode Go subscription) for primary agents. Global subagents override the model in their frontmatter to `opencode-go/deepseek-v4.1-flash-fast` (DeepSeek V4.1 Flash 1214 Fast). Change `"model"` in `docker/opencode.json` if you don't have a subscription.
- **OpenCode Go credentials:** `~/.local/share/opencode/auth.json` is mounted read-only. The key is **imported into the container DB on first boot** — a plain restart keeps the old key. After rotating the key: `docker compose down -v && docker compose up -d` (wipes container sessions) or update it via the credential API.
- **LiteLLM models (optional):** `providers.litellm` with `apiKey: "{env:LITELLM_API_KEY}"`; set the key in `.env` or replace the provider block with your own gateway. Selectable per message in the node under **Options → Model**.
- List available models: `GET /api/model?location[directory]=/workspace`; default model: `GET /api/model/default?location[directory]=/workspace`.

## Using the n8n node (cheat sheet)

**Sync — wait for the reply**
- Resource **Chat** → **Send Message**; Conversation Key = raw key (e.g. `opencode-lab-001`; the node derives `ses_n8n_opencode-lab-001`), Message = prompt, Working Directory = `/workspace/<project>`, Permissions = `Workspace Write` or `Full Auto`.
- Output: `reply`, `sessionId`, `status`, `toolsUsed`, `cost`, `tokens`, `agent`, `model`.

**Async — fire and forget**
- Resource **Session** → **Send Prompt**; Session ID = full id or empty for a new session (e.g. `{{ 'ses_n8n_' + $json.conversationKey }}`), **Wait for Completion = OFF**.
- Returns immediately: `{ sessionId, messageId, status: "running" }`.
- Later: **Session** → **Get Result** with `sessionId` + `messageId` (empty messageId = latest prompt). It checks once — loop with a Wait node while `status == "running"`.

**Session operations need a full `ses_…` id** (not the raw conversation key); Chat → Send Message is the only place the raw key is used.

**Permissions presets** (the node applies them as session rules after agent/project rules, last matching wins):

| Preset | Effect |
| --- | --- |
| `Read Only` (default) | read/search/web only |
| `Workspace Write` | edits files, no shell |
| `Full Auto` | everything, but denies `question` and `external_directory` |
| `Agent Defaults` | keep server/agent rules |
| `Custom (JSON)` | your own ruleset (e.g. allow `question` or specific MCP tools) |

**Fetching files created by the agent** — HTTP Request node (not in the OpenCode node):

- Read: `GET http://<TAILSCALE_IP>:4096/api/fs/read/<project>/<file>?location[directory]=/workspace` with **Basic Auth** (`opencode` / `OPENCODE_SERVER_PASSWORD`), Response Format = **File** (binary `data`) or **Text**.
- List: `GET /api/fs/list?location[directory]=/workspace/<project>` → `{ data: [{ path, type }] }`.
- Find: `GET /api/fs/find?location[directory]=/workspace/<project>&query=<name>`.
- The same files are directly on the host under `~/Desktop/projects-opencode/<project>/`.

## Mounts and env at a glance

| Host | Container | Mode | Responsibility |
| --- | --- | --- | --- |
| `~/Desktop/projects-opencode` | `/workspace` | rw | The only host folder visible to the container; agent output lands here |
| `~/Desktop/projects-opencode/global-skills` | `/root/.config/opencode/skills` | ro | Global skills available to every project/agent |
| `~/Desktop/projects-opencode/global-agents` | `/root/.config/opencode/agents` | ro | Global custom agents/subagents (`<name>.md`) |
| `~/Desktop/projects-opencode/global-commands` | `/root/.config/opencode/commands` | ro | Global slash commands (`fractals-plan`, `fractals-develop`, `fractals-review`) |
| `~/Desktop/projects-opencode/global-plugins` | `/root/.config/opencode/plugins` | ro | Guardrail plugin (`fractals-guardrails`) |
| `~/Desktop/projects-opencode/global-rules/AGENTS.md` | `/root/.config/opencode/AGENTS.md` | ro | Shared global coding rules |
| `./docker/opencode.json` | `/root/.config/opencode/opencode.json` | ro | Providers, default model, permissions, MCP servers, plugins, global instructions |
| `~/.local/share/opencode/auth.json` | `/root/.local/share/opencode/auth.json` | ro | OpenCode Go / deepseek keys (imported into DB on first boot) |
| volume `opencode-data` | `/root/.local/share/opencode` | rw | Container DB: sessions, messages, imported credentials, logs |

| Env var | Required | Used for |
| --- | --- | --- |
| `OPENCODE_SERVER_PASSWORD` | yes | Basic-auth password for the API (`opencode` is the fixed username) |
| `GH_TOKEN` | no | GitHub CLI (`gh`) auth inside the container + git HTTPS push/pull (`gh auth setup-git` runs at container start with `gh auth git-credential`). Empty = `gh` unauthenticated; public git clone still works. Rotate in `.env` then `docker compose up -d`. |
| `LITELLM_API_KEY` | no | Substituted into `docker/opencode.json` as `{env:LITELLM_API_KEY}` for the optional `providers.litellm` block |

Port `4096` is published on `0.0.0.0`, so the server is reachable locally, on Tailscale and on the LAN — all gated by Basic auth. Keep `OPENCODE_SERVER_PASSWORD` strong. Docker Desktop must be running; `restart: unless-stopped` brings the container back on login.

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `LocationNotFoundError: Location not found: /workspace/<project>` | Folder missing on host. `mkdir -p ~/Desktop/projects-opencode/<project>` and rerun (delete the broken session if needed). |
| `OpenCode did not accept the message within 300s` | Same as above (location missing) or a project loaded slow plugin prompt hooks. Check `docker compose logs`. |
| `Expected a string starting with "ses" at "id"` | You passed a conversation key to a **Session** operation; use full `ses_…` id. |
| `provider.auth ... API key has expired` for OpenCode Go | New key in `auth.json` then `docker compose down -v && docker compose up -d`. |
| Free model refuses with a rate/usage message | Daily free-tier limit reached — wait for reset or pick another model (`opencode/*-free` or a subscription model). |
| Agent dropdown "Error fetching options" | Expression directory isn't evaluated for option lists; keep `(Keep Current / Default)` or use an expression like `{{ 'build' }}`. |
| n8n can't reach the server | Confirm the credential URL is the Tailscale IP, and n8n's host/container can reach it (`curl` `/api/info` from there → 401 without creds is fine). |
| No models listed | Wait a few seconds after container start for the catalog to load; check `/api/model`. |
| Global skill not listed in `/api/skill` | Wait a few seconds after restart; check the skill folder has `SKILL.md` with a `description`; make sure no non-skill files (README/docs) sit directly in `global-skills/`. |
| `gh: not logged in` | Add `GH_TOKEN` to `.env` and run `docker compose up -d`. |

## Verified setup (author's machine)

- OpenCode `2.4.6` in container, Debian 12 slim, Node 22, Bun, Python 3.11, git, gh 2.23, rg, jq; native arm64.
- OpenCode Go primary default `opencode-go/deepseek-v4.1-flash` answers (`MAIN_OK`); spawned global subagent `code-reviewer` runs on `opencode-go/deepseek-v4.1-flash-fast`; free model `opencode/deepseek-v4.1-flash-free` answers without a subscription (`FREE_OK`); LiteLLM models also available.
- Global subagents `code-reviewer`, `web-verifier`, `researcher`, `debugger` are registered as `subagent` mode and a `subagent` tool call creates their child sessions.
- `gh auth status` in the container reports logged in via `GH_TOKEN`; `gh api user` works; git HTTPS credential helper set.
- Global `RULES.md` loaded into a session in `/workspace/etera` (the model quoted the rules verbatim).
- n8n community node: Chat sync, Send Prompt async, Get Result, session persistence, per-project working dir, file creation + read via `/api/fs/read`.
- Tailscale reachability confirmed from another tailnet host (`HTTP 401` unauthenticated).
