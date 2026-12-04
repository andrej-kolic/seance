# Starter records carry a T prefix; each copy numbers its own from 0001

- Status: accepted
- Date: 2026-12-04

## Context

A repo made from the starter keeps the starter's records in `docs/template/decisions/` and writes its own in `docs/decisions/`. With plain `NNNN` names both folders can hold a 0010, so "decision 10" is ambiguous.

## Decision

- The starter's records are named `T0001-<slug>.md` onward; a new decision about the starter goes in `docs/template/decisions/` as the next T number.
- A record is cited by its number and slug, never by its number alone: a Markdown link shows `T0025-package-dependency-rules`, and a code comment gives the full path `docs/template/decisions/T0025-package-dependency-rules.md`. The slug tells the reader what was decided before they open the record.
- A project's own records go in `docs/decisions/`, named `0001-<slug>.md` onward.
- `AGENTS.md` states this, and it replaces the decisions rule's record names and link format, here and in every copy.

## Rejected

- Date prefixes, as log4brains uses (`20261204-<slug>.md`): unique, but nobody says "decision 20261204".
- A copy continuing the starter's numbers: it clashes with the starter's next records.

## Consequences

- Records 0001–0030 were renamed to T0001–T0030, and every link and reference to them changed with them, including links inside other records' Decision sections. Those edits changed only link targets and link text, and turned bare numbers into links; no decision changed.
- A link to an old `0001-…` path from outside this repo no longer resolves.
- A copy made before the rename takes it as a change from the starter, and renumbers its own records from 0001.
