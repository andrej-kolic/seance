# A repo made from the template adds no text to docs/template/

- Status: accepted
- Date: 2026-12-05

## Context

A repo made from the template repo, `andrej-kolic/turborepo-react-starter`, keeps the template's docs in `docs/template/` and takes the template's later changes by syncing them in. `AGENTS.md` said where such a repo puts its own new docs, but not that it must keep its text out of `docs/template/`. One such repo ended up with eleven files in `docs/template/` that differ from the template's, several carrying its own project's text, so every sync had to merge around them.

Some edits there are still needed: removing the demos deletes `demo:`-marked lines in `docs/template/`, deleting a bundler app or component leaves links and registry rows to it, and `routing.md` told a new page to add its `data-testid` to the registry in `docs/template/`.

## Decision

- A repo made from the template never adds its own text to files in `docs/template/`, records in `docs/template/decisions/` included.
- It changes them only by syncing them from the template repo, and by deleting the text about code it removed: the `demo:`-marked lines ([`remove-demos.md`](https://github.com/andrej-kolic/turborepo-react-starter/blob/13664bd/docs/template/remove-demos.md)), and the links and registry rows of a bundler app or component it deleted.
- Its own docs go in the rest of `docs/`: `docs/<topic>.md`, records in `docs/decisions/`, and its `data-testid` rows in `docs/test-ids.md`, with the columns of the [registry](../component-validation-contract.md#registry). [`routing.md`](../routing.md) step 4 points there.
- A decision every such repo needs is made in the template repo.
- `AGENTS.md` and `README.md` state this.

## Rejected

- Letting such a repo add its own paragraphs to files in `docs/template/`: every sync then merges by hand, and the template's later edits can overwrite the text.
- Forbidding every edit: removed code would leave links that fail `pnpm check:links`, and only a sync, which brings them back, would be allowed.
- "Should not" in place of "never": an agent following a doc step that writes to `docs/template/` still does it, which is how project text got there.

## Consequences

- A sync conflicts only where the repo deleted text, and the deletion is kept.
- A repo that already added text to `docs/template/` moves it into `docs/` and restores the template's text once.
- An agent looking up a test ID in a repo made from the template reads two tables: the registry and `docs/test-ids.md`.
- Nothing enforces the rule yet; a check that compares `docs/template/` with the template repo at the last sync would.
