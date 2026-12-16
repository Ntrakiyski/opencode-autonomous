---
name: fractals-development-loop
description: Execute an approved high-level plan autonomously by breaking it into tasks, implementing and verifying each task until done or blocked.
---
# Development loop
Only begin implementation after the caller supplies an approved plan. Read project instructions, inspect the worktree and approved criteria. Privately break the plan into small ordered tasks with verification steps; track progress in the existing task system or an appropriately scoped request-specific file if writable, otherwise in session context. Never overwrite another request's work.
Execute tasks sequentially or use available delegation when helpful. Implement, run relevant focused checks, fix failures, and repeat until all tasks and acceptance criteria are addressed. No task-by-task approval: n8n owns the high-level plan and staging decisions. Follow project constraints and the approved scope.
For changed web UI, use fractals-web-verification where available. If requirements require a decision, the environment is unavailable, repeated attempts make no progress, or work would exceed the approved scope, report a specific blocker with evidence rather than inventing completion. Respect the caller's exact JSON response contract. Never push, merge, deploy or contact people unless the caller authorizes it.
