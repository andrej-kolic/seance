# Storybook shows web's components whole, with fake data

- Status: accepted
- Date: 2026-12-26

## Context

Some states of Séance's own components, such as a send that may still land, are hard to reach in the live app. The template keeps only `@repo/ui` components in Storybook ([browser-validation.md](../template/browser-validation.md)).

## Decision

- Storybook also shows `@repo/web` components, unchanged. The decorator [`withFakeData`](../../apps/ui-storybook/src/with-fake-data.tsx) gives them cached data, a fake wallet and a fake RPC.
- `@repo/ui` stays generic, with no Solana code.

## Rejected

- Splitting each component into a props-only view in `ui` and a wrapper in `web`: more code, and fake data already reaches every state.
- Faking the network with MSW: core's fake RPC already answers in memory.

## Consequences

- `ui-storybook` depends on `@repo/web` and `@repo/core`, so a change there can break a story.
- Stories show only how a component looks; unit tests cover what it does.
