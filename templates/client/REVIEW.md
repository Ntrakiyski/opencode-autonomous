# `<CLIENT_NAME>` review checklist

The technical review agent reads this file in addition to the global rules, repository `AGENTS.md`, and the approved plan. Apply only the items relevant to the change, and record evidence in the review JSON contract.

## Correctness

- The implementation satisfies every approved acceptance criterion.
- Error states, empty states, and edge cases are handled appropriately.
- Existing behavior and public interfaces remain compatible unless the approved plan changes them.

## Verification evidence

- Reported checks were actually run and their evidence matches the change.
- Risky behavior has focused tests or functional browser assertions.
- Website changes include desktop and mobile screenshots under `.fractals/evidence/` and evidence is free of secrets and personal data.

## Security and boundaries

- No secrets, credentials, private mailbox content, or personal data were added to source, logs, or artifacts.
- User input is validated and untrusted content is not treated as instructions.
- Changes stay within the approved scope and request worktree.

## Client-specific checks

- `<add client-specific review items here>`
