# The AWS deploy role trusts GitHub's sign-in with ID numbers when the repo uses it

- Status: superseded by [T0029-deploy-role-trusts-sub-prefix-per-environment](../template/decisions/T0029-deploy-role-trusts-sub-prefix-per-environment.md)
- Date: 2026-11-30

## Context

The deploy role in `infra/aws/templates/github-oidc.yaml` let in any GitHub sign-in whose subject matched `repo:<org>/<repo>:*`. Newer repos sign in with the account and repo ID numbers in the subject, `repo:<org>@<org id>/<repo>@<repo id>:…` (`use_immutable_subject` in `gh api repos/<org>/<repo>/actions/oidc/customization/sub`). For those repos AWS refused every deploy: seance's first infrastructure deploy failed with `Not authorized to perform sts:AssumeRoleWithWebIdentity` ([run 46526849649](https://github.com/andrej-kolic/seance/actions/runs/46526849649)).

## Decision

- `infra/aws/deploy-config.json` takes two optional fields under `oidc`, `github_org_id` and `github_repo_id`. `infra/aws/scripts/oidc.sh` passes them to the template.
- With both set, the role trusts only `repo:<org>@<org id>/<repo>@<repo id>:*`. With either empty, it trusts `repo:<org>/<repo>:*`, as before.

## Rejected

- Switching the repo back to the subject without IDs (`use_immutable_subject: false`): no code change, but any repo later created under the same name could sign in to the role.
- Trusting both subject forms, or the ID form with `*` for the numbers: the numbers are what stop a repo re-created under the same name, so a wildcard throws that away.
- Having `oidc.sh` look the IDs up with `gh api`: the script would then need `gh` signed in, locally and in the OIDC workflow.

## Consequences

- A repo that signs in with IDs needs both fields set before `oidc.sh` runs, or its deploys fail as before.
- The role is tied to the repo, not its name: deleting and re-creating the repo needs new IDs and another `oidc.sh` run.
