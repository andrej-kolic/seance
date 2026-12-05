# Séance's Sentry release

Errors are filed under the release `seance@<APP_REACT_VERSION>+<first 7 characters of the commit>`, made by [`release.ts`](../packages/web/src/error-reporting/release.ts), not the template's `turborepo-react-starter@…`. Everything else is as in [error-reporting.md](template/error-reporting.md). Why: [0001-sentry-release-named-seance](decisions/0001-sentry-release-named-seance.md).
