# `pnpm quality-checks` does not run the dependency audit

- Status: accepted
- Date: 2026-12-03

## Context

`pnpm quality-checks` ran `pnpm check:audit` (`pnpm audit --audit-level=high`) first. Its result depends on GitHub's advisory database, not on the repository: on 2026-12-03 it failed on unchanged code with two new high `tar` advisories, such as [GHSA-9hmx-4f52-v64x](https://github.com/advisories/GHSA-9hmx-4f52-v64x). They come from the same netlify-cli chain whose 16 advisories `auditConfig.ignoreGhsas` in `pnpm-workspace.yaml` already ignores. No workflow runs the audit, so the only thing it stopped was local development.

## Decision

- `quality-checks` no longer runs `check:audit`. The `check:audit` script stays, for running by hand.
- Dependabot reports advisories: alerts, and a security update PR as soon as an advisory has a fix ([dependency-updates.md](../template/dependency-updates.md#turn-on-security-updates)).

## Rejected

- Adding each new advisory to `ignoreGhsas`: the check fails again with the next `tar` advisory, until netlify-cli ships `tar` 8.

## Consequences

- An advisory without a fix shows only as a Dependabot alert on GitHub, not in any local command.
- A repository made from this template gets no advisory reports until it turns on Dependabot security updates.
