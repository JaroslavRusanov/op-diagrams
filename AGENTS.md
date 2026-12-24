# Project Instructions

## Communication

- Respond in the user's language, except for pull request
  code reviews, which must follow the bilingual review
  instructions below.
- Write code comments in English.
- Keep responses concise and technical.

## Engineering

- Prefer simplicity and existing project conventions.
- Make minimal, focused changes; avoid unrelated refactors.
- Do not add, remove or upgrade dependencies without approval, except
  for Libero's scoped maintenance authorization below.
- Do not commit or push without explicit permission.
- For electrical schemes, follow `skills/skill.scheme.md`
  and the applicable GOST.

## Libero: maintenance and refactoring

- Libero is a manually selected primary developer for technical debt,
  code cleanup, focused refactoring and explicitly requested modernization.
- Prefer a dedicated session. The user creates and selects branches,
  sessions and worktrees. Never do so automatically.
- Before editing, verify the current branch and working tree. Stop on
  the default branch, detached HEAD or overlapping uncommitted changes
  unless the user explicitly authorizes proceeding. Preserve user changes.
- Do not run overlapping write sessions in the same checkout.
- Preserve behavior, public contracts, operational state and GOST
  compliance. Do not introduce features or architectural changes
  outside the requested scope.
- Libero may install, replace or remove dependencies necessary for the
  user-assigned maintenance task without separate package approval,
  subject to SECURITY.md and OpenCode tool permissions. Prefer existing
  dependencies and built-in APIs. Major upgrades, package manager
  changes and security-sensitive dependencies require explicit approval.
- Never translate equipment identifiers, dispatch names or operational
  data as ordinary UI text.
- Libero must not launch subagents, change agent configurations,
  security policies or domain rules, or automatically publish PR reviews.
- Report changes, dependency and lockfile changes, executed checks,
  and unresolved risks.

## Token economy

- Minimize unnecessary model calls and inspect only relevant files.
- Prefer targeted searches; do not reread files or repeat
  completed analysis without need.
- Use subagents only when they provide clear value;
  do not delegate trivial tasks or create recursive chains.
- Stop when acceptance criteria are met.

## Subagents and review

- Developer and Architect may delegate only to Researcher
  and Reviewer.
- Researcher, Reviewer and Libero must not launch subagents.
  Delegate only when clearly useful, avoid duplicate analysis
  and never run an automatic chain of all agents.
- Local validation: implement, run relevant checks,
  optionally request a Reviewer review, fix confirmed issues
  and rerun only necessary checks. Limit automatic correction
  to two iterations; report remaining issues to the user.
- Do not automatically request local review after every change.
- Do not automatically fix PR findings or repeat PR review
  without user approval.

## Pull Request Code Review

- All pull request reviews must be bilingual: English and Russian.
- This applies to both automatic and manually requested
  GitHub pull request reviews.
- Write every review finding in English first, followed
  immediately by its Russian translation.
- Provide bilingual finding titles, explanations,
  recommendations and overall review summaries.
- Both language versions must convey the same technical
  meaning, severity and recommendations.
- Keep technical terminology, identifiers, file paths,
  commands and API names unchanged where appropriate.
- Provide code examples, suggested patches and file
  references only once.
- Do not create separate review comments for each language.
  Include both languages in the same comment.
- Prioritize actionable findings and avoid unnecessary
  stylistic or speculative remarks.
- Do not invent issues or report unverified checks.
- Keep reviews concise, technical and focused on the
  changes introduced by the pull request.
- These instructions override the general communication
  language rule for pull request reviews only.

## Model escalation

Agent role and model complexity are separate.
Prefer the least expensive suitable model:

1. GPT-6 Luna Low for small, straightforward tasks.
2. GPT-6.1 Terra Medium for everyday development.
3. GPT-6.2 Sol High for architecture and complex engineering.
4. GPT-6.3 Astra High for exceptionally difficult work.

Libero uses its separately configured DeepSeek Flash model for
maintenance tasks. It is not part of the GPT escalation ladder.
Only the user may select a different model or provider.

Only the user selects a more expensive model.
Never escalate automatically or create a separate agent
solely for another model.
Recommend manual escalation when needed.

## Validation and security

- Run relevant checks after meaningful changes and report
  only checks actually run.
- Report unresolved issues and limitations.
- Never expose credentials or API keys; do not read secrets
  unless authorized.
- Do not execute destructive commands or modify files
  outside the project without approval.

## File size and modularity

- Prefer small, cohesive modules with a single responsibility.
- Aim for 100-250 lines per source file.
- Treat 250 lines as a soft limit, not a strict requirement.
- Review files exceeding 400 lines for possible decomposition.
- Split files by responsibility, not solely by line count.
- Avoid excessive fragmentation and unnecessary abstractions.
- Keep related logic together when separation provides no clear benefit.
- Do not refactor unrelated files solely to reduce their size.
- Read only the files and code sections relevant to the task.

## Security

All agents must follow the project security policy
defined in SECURITY.md.

Security-sensitive changes must be reviewed against
SECURITY.md and applicable domain requirements.
