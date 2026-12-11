# Sync a repo made from the template

A repo made with "Use this template" shares no history with the template repo, [`andrej-kolic/turborepo-react-starter`](https://github.com/andrej-kolic/turborepo-react-starter), so it takes the template's later changes by asking an agent to sync. Its `AGENTS.md` records the last sync in one line:

```
Last sync from turborepo-react-starter: commit `<short commit>`, <commit time>.
```

To sync:

1. Read the template repo's commits since that commit.
2. Group them into features and mark each one: take, skip (dependency bumps, which the repo's own Dependabot handles, and changes to files or features the repo deleted), or already in the repo.
3. Show them in a numbered table: #, feature, commits, mark, reason.
4. Wait for the user's choice before changing anything.
5. File an issue in the repo, titled `Sync from turborepo-react-starter to <short commit>`, whose body is the table with the chosen marks. The sync PR closes it with `Closes #<issue>` in its body. Follow-up work that a taken feature leaves in the repo gets its own issue.
6. Apply the chosen commits. In `docs/template/`, keep the template's text even where the repo replaced the code it describes; the repo's own version goes in the rest of `docs/`. Delete the text about code the repo removed, and turn a link to a file it deleted into plain text. [T0033-no-project-text-in-template-docs](decisions/T0033-no-project-text-in-template-docs.md).
7. Update the commit and time in the `AGENTS.md` line.
