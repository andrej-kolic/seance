# `pnpm quality-checks` does not run the dependency audit

- Status: accepted
- Date: 2026-12-03

## Context

`pnpm quality-checks` ran `pnpm check:audit` (`pnpm audit --audit-level=high`). Its result depends on GitHub's advisory database, not on the repository: on 2026-12-03 it failed on unchanged code with 19 high advisories, most of them in `tar` through `netlify-cli`, such as [GHSA-9hmx-4f52-v64x](https://github.com/advisories/GHSA-9hmx-4f52-v64x). No workflow runs the audit, so the only thing it stopped was local development.

## Decision

- `quality-checks` no longer runs `check:audit`. The `check:audit` script stays, for running by hand.
- Dependabot reports advisories: alerts, and a security update PR as soon as an advisory has a fix ([dependency-updates.md](../dependency-updates.md#turn-on-security-updates)).

## Rejected

- Ignoring each advisory in `auditConfig.ignoreGhsas` in `pnpm-workspace.yaml`: the next advisory in a dependency the project does not control fails the check again, and the list only grows.

## Consequences

- An advisory without a fix shows only as a Dependabot alert on GitHub, not in any local command.
- A repository made from this template gets no advisory reports until it turns on Dependabot security updates.
