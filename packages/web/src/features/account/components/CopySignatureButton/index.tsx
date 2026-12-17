import { useState } from 'react';
import { Button } from '@repo/ui';
import { Check, Copy } from 'lucide-react';

const LABELS = {
  idle: 'Copy signature',
  copied: 'Copied',
  failed: 'Could not copy',
} as const;

interface CopySignatureButtonProps {
  signature: string;
}

/**
 * An icon button that copies `signature`, then names the result in its label,
 * which screen readers announce, until the row unmounts.
 */
export function CopySignatureButton({ signature }: CopySignatureButtonProps) {
  const [status, setStatus] = useState<keyof typeof LABELS>('idle');

  const copy = async () => {
    try {
      // Missing on a plain http:// page, such as the dev server opened from a
      // phone, and then this line throws too.
      await navigator.clipboard.writeText(signature);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon-xs"
      aria-label={LABELS[status]}
      title={LABELS[status]}
      onClick={() => void copy()}
    >
      {status === 'copied' ? <Check /> : <Copy />}
      <span className="sr-only" aria-live="polite">
        {status === 'idle' ? '' : LABELS[status]}
      </span>
    </Button>
  );
}
