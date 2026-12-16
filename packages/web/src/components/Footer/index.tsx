import { getEnvironmentVariables } from '../../config/environment';

/**
 * The bar at the bottom of every page: which build is running, such as
 * `v0.2.0 · staging`, and a link to the source.
 */
export function Footer() {
  const { APP_REACT_VERSION, BUILD_ENVIRONMENT } = getEnvironmentVariables();

  return (
    <footer className="border-t" data-testid="app-footer">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-5 py-4 text-sm text-muted-foreground">
        <span>
          v{APP_REACT_VERSION} · {BUILD_ENVIRONMENT}
        </span>
        <a
          href="https://github.com/andrej-kolic/seance"
          className="text-muted-foreground no-underline hover:text-foreground"
        >
          GitHub
        </a>
      </div>
    </footer>
  );
}
