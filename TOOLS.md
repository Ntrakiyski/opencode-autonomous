# Tools inside the OpenCode container

Everything the agent can execute lives in the image built from `Dockerfile` (base: `debian:bookworm-slim`). This file lists what is installed, where it comes from, and what it is for.

## Installed

### From Debian apt (`RUN apt-get install ...`)

| Package | Command(s) | Installed version | Why it is there |
| --- | --- | --- | --- |
| `ca-certificates` | — | — | TLS roots for `curl`, git, npm, Bun, OpenCode API calls |
| `curl` | `curl` | 7.88.1 | HTTP from the agent; also used by the healthcheck and the OpenCode installer |
| `git` | `git` | 2.39.5 | Clone/commit/diff projects (HTTPS; no SSH keys mounted) |
| `gh` | `gh` | 2.23.0 | **Mandatory.** GitHub CLI: repos, PRs, issues, Actions. Authenticated from env via `GH_TOKEN` (see below) |
| `openssh-client` | `ssh`, `scp`, `ssh-keygen` | OpenSSH 9.2p1 | SSH/SCP/`ssh-keyscan` if a project needs it (add keys to use auth) |
| `ripgrep` | `rg` | 13.0.0 | Fast code search (agent's search tooling, installs deps) |
| `jq` | `jq` | 1.6 | JSON processing in shell pipelines |
| `python3` | `python3` | 3.11.2 | Python scripts/tools |
| `python3-pip` | `pip3` | 23.0.1 | Install Python packages on demand |
| `python3-venv` | `python3 -m venv` | — | Isolated Python environments per project |
| `bash` | `bash`, `sh` | 5.2.15 | Default shell for the agent's shell tool |
| `tar` | `tar` | 1.34 | Archives (also required by the OpenCode installer) |
| `unzip` | `unzip` | 6.00 | Zip archives (used by tools/installers) |
| `procps` | `ps`, `top`, `free`, `kill` | 4.0.2 | Inspect/manage processes |
| `coreutils` / `grep` / `sed` / `awk` / `find` | standard utilities | Debian 12 base | Everyday shell commands |

Exact apt list (also in `Dockerfile`):

```sh
apt-get update && apt-get install -y --no-install-recommends \
  ca-certificates curl git gh ripgrep jq bash tar unzip procps \
  python3 python3-pip python3-venv openssh-client \
  && rm -rf /var/lib/apt/lists/*
```

### GitHub CLI authentication (env)

`gh` authenticates from the environment — no `gh auth login` needed inside the container:

- `GH_TOKEN` in `.env` is passed into the container by `docker-compose.yml`.
- On start the CMD runs `gh auth setup-git`, which registers `gh auth git-credential` as the credential helper for `https://github.com` — so `git clone/push/pull` over HTTPS use the same token.
- `GH_TOKEN` takes precedence over `GITHUB_TOKEN`; `gh` also accepts `GH_HOST`, `GH_ENTERPRISE_TOKEN` for GitHub Enterprise.

Add/rotate the token (from this Mac: `gh auth token` → paste into `.env`), then:

```bash
docker compose up -d     # recreate so the new env value is applied
docker exec opencode-server gh auth status
docker exec opencode-server gh api user --jq .login
```

Recommended token: a fine-grained PAT limited to the repos/orgs the agent needs (scopes like the host token: `repo`, `workflow`, `read:org`, `gist`). The token is **not** baked into the image — it lives only in `.env` (gitignored) and the container env.

### Copied binaries

| Tool | Path | Version | Source | Purpose |
| --- | --- | --- | --- | --- |
| Node.js | `/usr/local/bin/node` | 22.24.0 | `COPY --from=node:22-bookworm-slim` | JS/TS runtime for projects, MCP servers, agent tooling |
| npm | `/usr/local/bin/npm` | 10.9.9 | same stage (`npm-cli.js` symlink) | Install JS dependencies (`npx` available too) |
| npx | `/usr/local/bin/npx` | 10.9.9 | same stage (`npx-cli.js` symlink) | One-off JS CLIs (e.g. `npx -y <mcp-server>`) |
| Bun | `/usr/local/bin/bun` (and `bunx`) | 1.4.5 | `COPY --from=oven/bun:1` | Fast JS/TS runtime, package manager, test runner |

### Installed by the OpenCode V2 installer

| Tool | Path | Version | Purpose |
| --- | --- | --- | --- |
| OpenCode CLI | `/root/.opencode/bin/opencode` (on `PATH`) | 2.4.6 (pinned via `ARG OPENCODE_VERSION`) | The agent runtime / server (`opencode serve`). Installed with `curl -fsSL https://opencode.ai/v2/install \| bash -s -- --version 2.4.6 --no-modify-path` |

Useful OpenCode commands inside the container:

```sh
docker exec -it opencode-server opencode --version
docker exec -it opencode-server opencode models
docker exec -it opencode-server opencode mcp list
```

## Not included (add if a project needs them)

The image is intentionally lean. Common additions to the apt list in `Dockerfile`:

- Build tools: `build-essential` (`gcc`, `make`), `python3-dev`, `pkg-config`
- Extra CLIs: `wget`, `gh` (GitHub CLI), `sqlite3`, `ffmpeg`, `imagemagick`, `vim`/`nano`
- `yarn` / `pnpm` (or `corepack enable` for Node-managed package managers)
- SSH keys / dotfiles — mount only the specific files needed, never all of `~`

After editing `Dockerfile`, rebuild and recreate:

```bash
docker compose up -d --build
```

## Verify what is installed

```bash
docker exec opencode-server sh -c '
  for c in opencode node npm npx bun python3 pip3 git rg jq curl ssh tar unzip ps bash; do
    printf "%-10s %s\n" "$c" "$(command -v $c 2>/dev/null || echo missing)"
  done'
```

## Headless browser verification

The Dockerfile adds pinned `playwright@1.59.1`, Chromium and its Linux dependencies via `playwright install --with-deps chromium`. Use `playwright --version` and `playwright cli --help` to inspect the installed CLI. This is a global browser utility; individual projects should use their own test dependencies and matching browser revisions. The image build and real browser launch require verification on the host. See the README for setup and skills.
