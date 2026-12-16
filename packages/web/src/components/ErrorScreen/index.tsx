import { Button } from '@repo/ui';
import { getErrorMessage } from 'react-error-boundary';
import { getEnvironmentVariables } from '../../config/environment';

// production users get plain text instead of developer messages; not a security
// measure, since the browser console still logs the full error
const showErrorMessage =
  getEnvironmentVariables().BUILD_ENVIRONMENT !== 'production';

// one stable function, so React calls it on mount only, not on every re-render
const focusOnMount = (node: HTMLElement | null) => node?.focus();

interface ErrorScreenProps {
  readonly error: unknown;
  readonly onRetry: () => void;
  readonly 'data-testid': string;
}

/**
 * The "Something went wrong" screen with a "Try again" button, shared by
 * `AppErrorBoundary` and the router's route error screen (`RouteError`). The
 * error message shows in every build except `BUILD_ENVIRONMENT=production`.
 */
export function ErrorScreen({
  error,
  onRetry,
  'data-testid': testId,
}: ErrorScreenProps) {
  return (
    <div
      className="flex flex-col items-start gap-4 p-6"
      role="alert"
      data-testid={testId}
    >
      {/* the button that threw is gone, so move keyboard focus here */}
      <h1 tabIndex={-1} ref={focusOnMount}>
        Something went wrong
      </h1>
      {showErrorMessage && (
        <pre className="whitespace-pre-wrap wrap-anywhere">
          {getErrorMessage(error) ?? String(error)}
        </pre>
      )}
      <Button onClick={onRetry}>Try again</Button>
    </div>
  );
}
