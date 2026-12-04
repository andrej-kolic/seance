# The deploy role trusts the repo's sub prefix per environment

- Status: accepted
- Date: 2026-12-04

## Context

The AWS deploy role checks the `sub` claim of the token GitHub gives each job. It trusted `repo:<org>/<repo>:*`, built from `deploy-config.json`. Repos created after 2026-07-15 send owner and repo IDs in that claim (`repo:<owner>@<ownerId>/<repo>@<repoId>:…`, [GitHub's OIDC reference](https://docs.github.com/en/actions/reference/security/oidc)), so the role refused every deploy from a new copy of this template. The `*` also let any job in the repo assume the role, pull request runs included.

## Decision

- `infra/aws/scripts/oidc.sh` reads the prefix from GitHub (`sub_claim_prefix` of `GET /repos/{owner}/{repo}/actions/oidc/customization/sub`), and the environment names from the keys of `environments` in `deploy-config.json`.
- `infra/aws/templates/github-oidc.yaml` trusts exactly `<prefix>:environment:<name>` for each of those names, and nothing else.
- `oidc.sh` stops when the repo uses a custom `sub` claim, which has a format the role can't match.

## Rejected

- Keeping `repo:<org>/<repo>:*`: it never matches a new repo's claim.
- Building the ID form from the owner and repo IDs: it duplicates GitHub's rule, and the old form, which this repo still sends, needs a second case.
- Trusting branches (`<prefix>:ref:refs/heads/main`): the content deploy also deploys `development` from other branches, and a job that sets `environment:` sends the environment, not the branch, in its claim.

## Consequences

- A job can assume the role only when it sets `environment:` to one of the names in `deploy-config.json`. `infra/aws/.github/workflows/validate.yaml`, from the AWS sample and never run here, can't.
- Which branches can deploy is set by each environment's protection rules in the repo settings, which a repo made from the template doesn't copy.
- One role serves every environment, so a job in `development`, which any branch can run, can also change `staging` and `production` resources. Only one role per environment, each limited to its own stacks, would close that.
- Running the setup needs `gh`: signed in on a machine, or `GH_TOKEN` with `actions: read` in the workflow. Adding an environment means running it again.
- GitHub documents the ID form only with `:ref:`; a repo created on 2026-12-04 confirmed it with `:environment:`: `repo:<owner>@<ownerId>/<repo>@<repoId>:environment:development`.
