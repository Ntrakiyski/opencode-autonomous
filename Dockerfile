# Node 22 binaries for the build (same Debian release / glibc as the runtime below).
FROM node:22-bookworm-slim AS node

# Runtime: plain Debian 12 slim + OpenCode V2 server + tools an agent needs.
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates curl git gh ripgrep jq bash tar unzip procps \
      python3 python3-pip python3-venv openssh-client \
 && rm -rf /var/lib/apt/lists/*

# Node.js 22 + npm/npx copied from the Node stage
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -sf /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# Bun for JS/TS projects (self-contained binary)
COPY --from=oven/bun:1 /usr/local/bin/bun /usr/local/bin/bun

# Official OpenCode V2 installer, pinned to the same version as the host
ARG OPENCODE_VERSION=2.4.6
RUN curl -fsSL https://opencode.ai/v2/install | bash -s -- --version "${OPENCODE_VERSION}" --no-modify-path
ENV PATH="/root/.opencode/bin:${PATH}"

# Headless browser for web verification; version is deliberately pinned.
ARG PLAYWRIGHT_VERSION=1.59.1
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN npm install -g "playwright@${PLAYWRIGHT_VERSION}" \
 && playwright install --with-deps chromium \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace
EXPOSE 4096

# Configure git to authenticate GitHub HTTPS operations through gh (uses GH_TOKEN from env).
# No-op when GH_TOKEN is unset; agents can still use unauthenticated public git.
CMD ["sh", "-c", "gh auth setup-git >/dev/null 2>&1 || true; exec opencode serve --hostname 0.0.0.0 --port 4096"]
