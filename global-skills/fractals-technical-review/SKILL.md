---
name: fractals-technical-review
description: Review project changes independently against an approved plan, acceptance criteria, test results and browser evidence.
---
# Technical review
Inspect the diff and relevant surrounding code without editing. Compare each approved criterion with implementation and actual checks, assess regressions and missing tests, and inspect browser artifacts if the runtime and model support it. Do not infer visual quality from a filename alone. Report actionable findings and evidence; request changes for defects or inadequate evidence and mark blocked when a required check cannot be performed.
When asked for the current n8n review contract, return exactly one JSON object with decision ready|changes|blocked, summary, criteria [{criterion, passed, evidence}], findings as strings, and risks as strings. Each criterion must match the approved text exactly. Never push, merge, deploy or contact people unless explicitly authorized.
