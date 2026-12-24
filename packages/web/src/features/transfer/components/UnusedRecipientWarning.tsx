import { useId } from 'react';
import { Alert, AlertDescription, Checkbox, Field, FieldLabel } from '@repo/ui';

interface UnusedRecipientWarningProps {
  /** What the form sends, as the warning names it. */
  asset: 'SOL' | 'tokens';
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled: boolean;
}

/**
 * Warns that the recipient address was never used, so it may be mistyped, with
 * the "I checked the address" box the user must tick before the form sends.
 */
export function UnusedRecipientWarning({
  asset,
  checked,
  onCheckedChange,
  disabled,
}: UnusedRecipientWarningProps) {
  const checkboxId = useId();
  return (
    <>
      <Alert variant="destructive">
        <AlertDescription>
          This address has no SOL and no transactions. If it is mistyped, no one
          can ever use the {asset} you send to it.
        </AlertDescription>
      </Alert>
      <Field orientation="horizontal">
        <Checkbox
          id={checkboxId}
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={disabled}
        />
        <FieldLabel htmlFor={checkboxId}>I checked the address</FieldLabel>
      </Field>
    </>
  );
}
