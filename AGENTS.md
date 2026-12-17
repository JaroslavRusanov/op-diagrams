# Project Instructions

## Communication

- Respond in the user's language.
- Write code comments in English.
- Keep responses concise and technical.

## Engineering

- Prefer simplicity and existing project conventions.
- Make minimal, focused changes; avoid unrelated refactors.
- Do not add dependencies without approval.
- Do not commit or push without explicit permission.
- For electrical schemes, follow `skills/skill.scheme.md` and the applicable GOST.

## Token economy

- Minimize unnecessary model calls and inspect only relevant files.
- Prefer targeted searches; do not reread files or repeat completed analysis without need.
- Use subagents only when they provide clear value; do not delegate trivial tasks or create recursive chains.
- Stop when acceptance criteria are met.

## Subagents and review

- Do not automatically launch all subagents or run a review/test chain after each change.
- When a PR is opened, launch `reviewer` once. It posts one PR comment; then report the link to the user.
- The user decides whether findings should be fixed, answered, or reviewed again. Do not act on findings or relaunch review without the user's explicit direction.

## Model escalation

Prefer the least expensive suitable model:

1. GPT-6 Luna for small, straightforward tasks.
2. GPT-6.1 Terra for everyday development.
3. GPT-6.2 Sol for architecture and complex engineering.
4. GPT-6.3 Astra only for manual escalation on exceptionally difficult work.

Never escalate automatically. Recommend manual escalation when needed.

## Validation and security

- Run relevant checks after meaningful changes and report only checks actually run.
- Report unresolved issues and limitations.
- Never expose credentials or API keys; do not read secrets unless authorized.
- Do not execute destructive commands or modify files outside the project without approval.
