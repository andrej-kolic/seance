# zizmor checks workflows in Verify: Code

- Status: accepted
- Date: 2026-12-04

## Context

actionlint checks that the workflows are valid, not that they are safe. zizmor 1.33.1 found 81 security findings in `.github/`, such as `${{ }}` values pasted into scripts and checkouts that saved the job's token, and every project made from this template copies those workflows. [T0014-one-required-check-per-workflow](T0014-one-required-check-per-workflow.md) keeps one required check per workflow.

## Decision

- The **Audit workflow security** step in the `Static checks + unit tests` job of `.github/workflows/verify-code.yml` runs `zizmorcore/zizmor-action`, pinned by hash, with zizmor's `version` pinned too.
- It audits `.github` and `infra/aws/.github/actions/deploy`, the AWS action the deploy workflows use, with the settings in `.github/zizmor.yml`.
- It runs the offline audits only, shows findings as annotations, and uploads nothing to code scanning (`advanced-security: false`).
- `.github/zizmor.yml` sets the Dependabot cooldown to 3 days ([T0017-exact-pins-updated-by-dependabot](T0017-exact-pins-updated-by-dependabot.md)) and turns off `self-repository`, whose `uses: $/...` actionlint rejects ([rhysd/actionlint#711](https://github.com/rhysd/actionlint/issues/711)).
- A finding that is safe is ignored inline, with the reason in a comment above it: `capture-browser-trace.yml`'s `issue_comment` trigger, which only the owner, members and collaborators can start.

## Rejected

- A separate job or workflow: a second required check, against [T0014-one-required-check-per-workflow](T0014-one-required-check-per-workflow.md).
- Online audits in CI (impostor commits, known-vulnerable actions): they make the required check depend on GitHub's API on every run.
- Uploading results to code scanning: it needs `security-events: write`, and a private repository needs GitHub Advanced Security.

## Consequences

- A PR that adds a finding fails the required check: fix it, or ignore it inline with a reason.
- Dependabot updates the action's hash but not zizmor's `version`. Raise it by hand, after running zizmor locally with its online audits, since a new version can add audits.
- `self-repository` stays off until actionlint accepts `$/`.
- `infra/aws/.github/workflows/`, from the AWS sample and never run here, is not audited.
