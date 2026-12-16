import { useState } from 'react';
import { Button } from '@repo/ui';
import { Copy } from 'lucide-react';

const LABELS = {
  idle: 'Copy address',
  copied: 'Copied',
  failed: 'Could not copy',
} as const;

interface CopyAddressButtonProps {
  address: string;
}

/**
 * The button in the wallet menu that copies `address`, then shows the result in
 * place of its label until the menu closes.
 */
export function CopyAddressButton({ address }: CopyAddressButtonProps) {
  const [status, setStatus] = useState<keyof typeof LABELS>('idle');

  const copy = async () => {
    try {
      // Missing on a plain http:// page, such as the dev server opened from a
      // phone, and then this line throws too.
      await navigator.clipboard.writeText(address);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  };

  return (
    <Button
      variant="ghost"
      className="justify-start"
      onClick={() => void copy()}
    >
      <Copy data-icon="inline-start" />
      <span aria-live="polite">{LABELS[status]}</span>
    </Button>
  );
}
