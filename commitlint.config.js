/**
 * commitlint configuration: Conventional Commits, checked by the
 * `.husky/commit-msg` hook and the `Verify: Commits` workflow.
 * https://commitlint.js.org/reference/configuration.html
 */

// A squash merge appends ` (#<PR number>)` to the header, so a header that
// passed in its PR would fail once on `main`; the limit leaves that part out:
// `feat: add x (#299)` counts as `feat: add x`.
// https://github.com/conventional-changelog/commitlint/issues/2335
const PR_NUMBER_SUFFIX = / \(#\d+\)$/;

const headerMaxLengthWithoutPrNumber = (parsed, _when, maxLength) => {
  const header = (parsed.header ?? '').replace(PR_NUMBER_SUFFIX, '');
  return [
    header.length <= maxLength,
    `header must not be longer than ${maxLength} characters, not counting a trailing (#<PR number>); current length is ${header.length}`,
  ];
};

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'header-max-length-without-pr-number': headerMaxLengthWithoutPrNumber,
      },
    },
  ],
  // Dependabot's headers name every path and group, often past 72 characters,
  // and can't be shortened; .github/dependabot.yml sets this prefix, and the
  // scope is `deps` or, for dev dependencies, `deps-dev`:
  // `chore(deps-dev): bump @tanstack/router-cli from 1.168.0 to 1.168.1 …`.
  ignores: [(message) => /^chore\(deps(-dev)?\): bump /.test(message)],
  rules: {
    'header-max-length': [0],
    // Hard limit; aim for 50. GitHub truncates longer subjects.
    'header-max-length-without-pr-number': [2, 'always', 72],
  },
};
