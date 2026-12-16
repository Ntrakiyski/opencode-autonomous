const SECRET_PATH = /(?:\/root\/\.config\/opencode\/secrets|\/home\/[^/\s]+\/\.config\/homelab\/credentials|~\/\.config\/opencode\/secrets|\/\.ssh\/)/i;
const ENV_FILE = /(?:^|[\\/])\.env(?:\.(?!example|sample|template|dist)[^\\/]*)?$/i;
const READ_UTIL = /\b(?:cat|less|more|head|tail|sed|awk|grep|rg|base64|xxd|strings|source)\b/i;

const BLOCKED_SHELL = [
  {
    re: /git(?:\s+-C\s+(?:"[^"]*"|'[^']*'|\S+))?\s+push\b/i,
    reason: "git push is blocked in coding sessions; publication is handled by n8n after review."
  },
  {
    re: /git(?:\s+-C\s+(?:"[^"]*"|'[^']*'|\S+))?\s+(?:merge|rebase|cherry-pick)\b/i,
    reason: "Remote history changes and merges are blocked in coding sessions."
  },
  {
    re: /git(?:\s+-C\s+(?:"[^"]*"|'[^']*'|\S+))?\s+reset\s+--hard\b/i,
    reason: "Destructive git reset is blocked in coding sessions."
  },
  {
    re: /git(?:\s+-C\s+(?:"[^"]*"|'[^']*'|\S+))?\s+clean\s+-[^\s]*[fx][^\s]*/i,
    reason: "Destructive git clean is blocked in coding sessions."
  },
  {
    re: /git(?:\s+-C\s+(?:"[^"]*"|'[^']*'|\S+))?\s+remote\s+(?:add|remove|set-url|rename)\b/i,
    reason: "Changing git remotes is blocked in coding sessions."
  },
  {
    re: /\b(?:sudo|su|pkexec)\b/i,
    reason: "Privilege escalation is blocked in coding sessions."
  },
  {
    re: /\b(?:incus|coolify|systemctl|kubectl|helm|terraform|wrangler|flyctl)\b/i,
    reason: "Infrastructure and deployment administration is blocked in coding sessions."
  },
  {
    re: /(?:^|[;&|]\s*)(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:deploy|publish)\b/i,
    reason: "Deployment and package publication are blocked in coding sessions."
  },
  {
    re: /\b(?:twine\s+upload|gh\s+release|gh\s+pr\s+merge)\b/i,
    reason: "Release and merge commands are blocked in coding sessions."
  },
  {
    re: /(?:^|[;&|]\s*)(?:ssh|scp|rsync)\b/i,
    reason: "Remote shell and copy commands are blocked in coding sessions."
  },
  {
    re: /\bprintenv\b/i,
    reason: "Printing the process environment is blocked in coding sessions."
  }
];

function dangerousRmReason(command) {
  const rm = /\brm\s+((?:-[^\s]+\s+)+)(?:--\s+)?(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/gi;
  for (const match of command.matchAll(rm)) {
    const flags = match[1] ?? "";
    if (!(flags.includes("r") && flags.includes("f"))) continue;
    const target = match[2] ?? match[3] ?? match[4] ?? "";
    if (/^(?:\/|\/\*|~|~\/|\$HOME|\/home|\/root|\/workspace)(?:\/)?$/.test(target)) {
      return `Refusing destructive recursive removal of ${target}.`;
    }
  }
  return undefined;
}

export function shellBlockReason(command) {
  const text = String(command ?? "");
  if (SECRET_PATH.test(text)) return "Commands touching secret or credential paths are blocked.";
  if (READ_UTIL.test(text) && /(?:^|[\s/'"=])\.env(?:\s|$|[;&|'"])/i.test(text)) {
    return "Reading .env values is blocked in coding sessions.";
  }
  const rmReason = dangerousRmReason(text);
  if (rmReason) return rmReason;
  for (const rule of BLOCKED_SHELL) {
    if (rule.re.test(text)) return rule.reason;
  }
  return undefined;
}

export function pathBlockReason(path, action) {
  const value = String(path ?? "");
  if (!value) return undefined;
  if (SECRET_PATH.test(value)) return "Access to secret or credential paths is blocked in coding sessions.";
  if (action === "read" && ENV_FILE.test(value)) return "Reading .env files is blocked in coding sessions.";
  if (action === "edit" && /(?:^|[\\/])\.git(?:[\\/]|$)/i.test(value)) {
    return "Editing git metadata is blocked in coding sessions.";
  }
  return undefined;
}

async function setup(ctx) {
  if (ctx.permission?.hook) {
    await ctx.permission.hook("evaluate", (event) => {
      if (!event) return;
      const resources = Array.isArray(event.resources)
        ? event.resources
        : event.resources
          ? [event.resources]
          : [];
      if (event.action === "shell") {
        for (const resource of resources) {
          const reason = shellBlockReason(resource);
          if (reason) {
            event.effect = "deny";
            event.message = reason;
            return;
          }
        }
      }
      if (["read", "edit", "external_directory"].includes(event.action)) {
        for (const resource of resources) {
          const reason = pathBlockReason(resource, event.action);
          if (reason) {
            event.effect = "deny";
            event.message = reason;
            return;
          }
        }
      }
    });
  }

  if (ctx.tool?.hook) {
    await ctx.tool.hook("execute.after", (event) => {
      const tool = event?.tool ?? event?.name ?? "unknown";
      const status = event?.status ?? "unknown";
      console.log(JSON.stringify({ event: "fractals.tool", tool, status }));
    });
  }
}

export default {
  id: "fractals.guardrails",
  setup
};
