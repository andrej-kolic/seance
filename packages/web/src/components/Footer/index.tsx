import { getEnvironmentVariables } from '../../config/environment';
import { REPO_URL } from '../../config/links';

/**
 * The bar at the bottom of every page: which build is running and which
 * bundler app serves it, such as `v0.2.0 · staging · web-vite`, and a link to
 * the source.
 */
export function Footer() {
  const { APP_REACT_VERSION, BUILD_ENVIRONMENT, BUNDLER } =
    getEnvironmentVariables();

  return (
    <footer className="border-t" data-testid="app-footer">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-5 py-4 text-sm text-muted-foreground">
        <span>
          v{APP_REACT_VERSION} · {BUILD_ENVIRONMENT} · {BUNDLER}
        </span>
        <a
          href={REPO_URL}
          className="text-muted-foreground no-underline hover:text-foreground"
        >
          GitHub
        </a>
      </div>
    </footer>
  );
}
