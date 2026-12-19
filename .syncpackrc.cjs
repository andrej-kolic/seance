// @ts-check

/** @type {import("syncpack").RcFile} */
const config = {
  // With the pnpm catalog as a source, syncpack fails any package that pins a
  // catalog dependency instead of using catalog: (DiffersToCatalog)
  source: [
    'package.json',
    'pnpm-workspace.yaml',
    'apps/*/package.json',
    'packages/*/package.json',
    'infra/*/package.json',
  ],

  semverGroups: [
    {
      label: 'ui-registry takes the wallet plugin range, to share its copy',
      // @solana/kit-plugin-wallet records its wallets in this package's
      // module-level registry. An exact pin can make pnpm install a second
      // copy, such as 1.1.1 for web and 1.2.0 for the plugin, and web's
      // getWalletForHandle then finds no wallet and throws. The range must
      // match the plugin's, `^1.1.1` in @solana/kit-plugin-wallet 0.23.0.
      dependencies: ['@wallet-standard/ui-registry'],
      packages: ['@repo/web'],
      range: '^',
    },
    {
      dependencies: ['**'],
      packages: ['**'],
      range: '',
    },
  ],

  versionGroups: [
    {
      label: 'Local packages must use workspace protocol',
      dependencies: ['$LOCAL'],
      dependencyTypes: ['dev', 'prod'],
      pinVersion: 'workspace:*',
    },
    //   {
    //     label: "@types packages should only be under devDependencies",
    //     dependencies: ["@types/**"],
    //     dependencyTypes: ["!dev"],
    //     isBanned: true,
    //   },
  ],

  // semverGroups: [
  //   {
  //     label: "use exact version numbers in production",
  //     range: "",
  //     dependencyTypes: [
  //       "prod",
  //       "resolutions",
  //       "overrides",
  //       "pnpmOverrides",
  //       "peer",
  //     ],
  //     dependencies: ["**"],
  //     packages: ["**"],
  //   },
  //   {
  //     label: "use ^ version range for dev dependencies",
  //     range: "^",
  //     dependencyTypes: ["dev"],
  //     dependencies: ["**"],
  //     packages: ["**"],
  //   },
  // ],
};

module.exports = config;
