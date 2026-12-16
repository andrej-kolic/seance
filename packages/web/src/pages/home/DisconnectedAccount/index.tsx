import { useId } from 'react';
import { Button, Input, NativeSelect, NativeSelectOption } from '@repo/ui';
import { SectionCard } from '../../../components/SectionCard';
import { accountSummaryClass } from '../../../features/account/account-summary-class';
import { signFormClass } from '../../../features/sign/sign-form-class';
import { sendFormClass } from '../../../features/transfer/send-form-class';
import { ConnectMenu } from '../../../features/wallet/components/ConnectMenu';

/**
 * The dashboard's sections before a wallet connects, with their controls
 * disabled, so a visitor sees what the app does; one Connect button above
 * them opens the wallet menu.
 */
export function DisconnectedAccount() {
  const assetField = useId();
  const recipientField = useId();
  const amountField = useId();
  const messageField = useId();

  return (
    <>
      <ConnectMenu />

      <dl className={accountSummaryClass}>
        <dt>Wallet</dt>
        <dd>Not connected</dd>
        <dt>Balance</dt>
        <dd>–</dd>
      </dl>

      <SectionCard title="Send">
        <form className={sendFormClass}>
          <label htmlFor={assetField}>Asset</label>
          <NativeSelect id={assetField} disabled>
            <NativeSelectOption>SOL</NativeSelectOption>
          </NativeSelect>
          <label htmlFor={recipientField}>Recipient address</label>
          <Input id={recipientField} disabled />
          <label htmlFor={amountField}>Amount in SOL</label>
          <Input id={amountField} disabled />
          <Button type="submit" disabled>
            Send
          </Button>
        </form>
      </SectionCard>

      <SectionCard title="Sign a message">
        <form className={signFormClass}>
          <label htmlFor={messageField}>Message</label>
          <Input
            id={messageField}
            className="max-w-sm"
            value="Hello from Séance"
            disabled
            readOnly
          />
          <Button type="submit" disabled>
            Sign
          </Button>
        </form>
      </SectionCard>

      <SectionCard title="Tokens">
        <p>Connect a wallet to see its tokens.</p>
      </SectionCard>

      <SectionCard title="Recent transactions">
        <p>Connect a wallet to see its recent transactions.</p>
      </SectionCard>
    </>
  );
}
