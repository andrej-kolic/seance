import { readBuildProfile } from '@repo/dev-tools/config/environment';

/**
 * The build profile the tests run on: `BUILD_PROFILE`, or `bare` when it is
 * unset (docs/template/build-profiles.md).
 * Set here, not in the `e2e` script, because `playwright test` run directly
 * skips that script: it would run both profiles' tests on a single build, one
 * made with the developer's `.env.local`.
 * Set in a module, not in `playwright.config.ts`, because `rpc-urls.ts` needs
 * it too and its imports run before that file's body.
 */
export const PROFILE = readBuildProfile() ?? 'bare';
