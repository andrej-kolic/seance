/**
 * Environments page (`/docs/environments`): what the running build was built
 * with, such as `staging`, `web-vite` and each network's RPC, and a table of
 * Séance's three sites, with the one serving this page marked.
 */

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@repo/ui/shadcn/card';
import { getEnvironmentVariables } from '../../config/environment';
import { REPO_URL } from '../../config/links';

const docsUrl = `${REPO_URL}/blob/main/docs`;

const deployments = [
  {
    stage: 'production',
    url: 'https://seance.andrejkolic.com',
    rpc: "Public devnet and testnet; mainnet through Séance's RPC proxy",
  },
  {
    stage: 'staging',
    url: 'https://seance-staging.andrejkolic.com',
    rpc: 'As production, from the latest commit on main',
  },
  {
    stage: 'development',
    url: 'https://seance-dev.andrejkolic.com',
    rpc: 'Mocked in the browser on every network, with a Demo wallet',
  },
] as const;

// Mainnet's address may be unset: the network dropdown then leaves it out.
function rpcLabel(url: string | undefined) {
  if (!url) return 'Not listed';
  return url === 'mock' ? 'Mocked in the browser' : url;
}

export function EnvironmentsPage() {
  const {
    BUILD_ENVIRONMENT,
    BUNDLER,
    APP_REACT_RPC_URL_DEVNET,
    APP_REACT_RPC_URL_TESTNET,
    APP_REACT_RPC_URL_MAINNET,
  } = getEnvironmentVariables();
  // The same test optional-features.ts uses to load Sentry. Only whether it
  // is set is shown, never the DSN.
  const errorReporting = Boolean(
    import.meta.env.PROD && import.meta.env.APP_REACT_SENTRY_DSN,
  );

  const thisBuild = [
    ['Stage', BUILD_ENVIRONMENT],
    ['Bundler', BUNDLER],
    ['Devnet RPC', rpcLabel(APP_REACT_RPC_URL_DEVNET)],
    ['Testnet RPC', rpcLabel(APP_REACT_RPC_URL_TESTNET)],
    ['Mainnet RPC', rpcLabel(APP_REACT_RPC_URL_MAINNET)],
    ['Error reporting', errorReporting ? 'On' : 'Off'],
  ];

  return (
    <section
      className="space-y-6 sm:pt-4"
      aria-label="Environments"
      data-testid="environments-page"
    >
      <div className="space-y-3">
        <h1 className="sm:text-4xl">Environments</h1>
        <p className="max-w-xl text-lg text-foreground/75">
          What this build runs with, and where each stage is deployed.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>This build</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid max-w-md grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm">
            {thisBuild.map(([term, value]) => (
              <div key={term} className="contents">
                <dt className="text-foreground/75">{term}</dt>
                <dd className="font-medium break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
        <CardFooter className="text-sm text-foreground/75">
          <p>
            To change an RPC address, see{' '}
            <a href={`${docsUrl}/rpc.md`}>Solana RPC addresses</a>.
          </p>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Deployments</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-foreground/75">
              <tr className="border-b">
                <th className="py-2 pr-6 font-normal">Stage</th>
                <th className="py-2 pr-6 font-normal">Address</th>
                <th className="py-2 font-normal">RPC</th>
              </tr>
            </thead>
            <tbody>
              {deployments.map(({ stage, url, rpc }) => (
                <tr key={stage} className="border-b">
                  <td className="py-2 pr-6 font-medium">{stage}</td>
                  <td className="py-2 pr-6">
                    <a href={url}>{new URL(url).host}</a>
                    {new URL(url).host === window.location.host && (
                      <span className="ml-2 text-foreground/75">
                        ← this site
                      </span>
                    )}
                  </td>
                  <td className="py-2">{rpc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
        <CardFooter className="text-sm text-foreground/75">
          <p>
            To deploy a stage, see{' '}
            <a href={`${docsUrl}/template/deploy.md`}>
              Deploy to AWS or Netlify
            </a>
            .
          </p>
        </CardFooter>
      </Card>
    </section>
  );
}
