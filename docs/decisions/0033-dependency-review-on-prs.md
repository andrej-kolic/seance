# PRs get GitHub's dependency review, failing from high severity

- Status: accepted
- Date: 2026-12-03

## Context

Since [0032](0032-audit-outside-quality-checks.md) no check runs the dependency audit. Dependabot reports an advisory only once the package is on `main`, so nothing stopped a PR that adds a vulnerable package. A check that audits the whole tree fails on advisories already on `main`, such as the netlify-cli `tar` ones, so it has to look only at what the PR changes.

## Decision

- The **Dependency review** job in `.github/workflows/verify-code.yml` runs `actions/dependency-review-action` on every PR. It fails when the PR adds or changes a package with a `high` or `critical` advisory, the threshold `pnpm check:audit` used.
- It reads `pnpm-lock.yaml` through GitHub's dependency graph, which labels every lockfile entry `runtime`, so dev-only packages are checked too.
- It writes no PR comment: Dependabot's PRs get a read-only token, and writing one would fail the job on them.
- It is not a required check of the "Protect main" ruleset yet.

## Rejected

- Google's OSV-Scanner PR workflow (`google/osv-scanner-action`): runs in any private repository, but scans the whole tree twice and fails on any severity.
- `pnpm audit`: it cannot report only what a PR adds.

## Consequences

- A private repository made from this template can run it only in an organization with GitHub Advanced Security; otherwise it deletes the job ([dependency-updates.md](../template/dependency-updates.md#block-prs-that-add-a-vulnerable-package)).
- A Dependabot bump that moves `tar` to another version below 8 fails the job. Before making it required, add those advisories to its `allow-ghsas`, a second copy of `ignoreGhsas` in `pnpm-workspace.yaml`.
