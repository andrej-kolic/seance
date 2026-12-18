import { useId } from 'react';
import {
  Field,
  FieldGroup,
  FieldLabel,
  Input,
  NativeSelect,
  NativeSelectOption,
} from '@repo/ui';
import { SectionCard } from '../../../components/SectionCard';
import { BalanceCard } from '../../../features/account/components/BalanceCard';
import { ConnectMenu } from '../../../features/wallet/components/ConnectMenu';
import { DashboardLayout } from '../DashboardLayout';

/**
 * The dashboard's sections before a wallet connects, so a visitor sees what
 * the app does: the form fields are disabled, and in place of the Send and
 * Sign buttons and in the balance card, a "Connect wallet" button opens the
 * wallet menu; each card's title says what connecting unlocks there. The
 * Tokens and Recent transactions cards say only to connect a wallet.
 */
export function DisconnectedAccount() {
  const assetField = useId();
  const recipientField = useId();
  const amountField = useId();
  const messageField = useId();

  return (
    <DashboardLayout
      summary={
        <BalanceCard
          balance="–"
          account="Not connected"
          action={<ConnectMenu label="Connect wallet" />}
        />
      }
      actions={
        <>
          <SectionCard title="Send">
            <form>
              <FieldGroup className="gap-5">
                <Field>
                  <FieldLabel htmlFor={assetField}>Asset</FieldLabel>
                  <NativeSelect id={assetField} disabled>
                    <NativeSelectOption>SOL</NativeSelectOption>
                  </NativeSelect>
                </Field>
                <Field>
                  <FieldLabel htmlFor={recipientField}>
                    Recipient address
                  </FieldLabel>
                  <Input id={recipientField} disabled />
                </Field>
                <Field>
                  <FieldLabel htmlFor={amountField}>Amount in SOL</FieldLabel>
                  <Input id={amountField} disabled />
                </Field>
                <Field>
                  <ConnectMenu label="Connect wallet" />
                </Field>
              </FieldGroup>
            </form>
          </SectionCard>
          <SectionCard title="Sign a message">
            <form>
              <FieldGroup className="gap-5">
                <Field>
                  <FieldLabel htmlFor={messageField}>Message</FieldLabel>
                  <Input
                    id={messageField}
                    value="Hello from Séance"
                    disabled
                    readOnly
                  />
                </Field>
                <Field>
                  <ConnectMenu label="Connect wallet" />
                </Field>
              </FieldGroup>
            </form>
          </SectionCard>
        </>
      }
      activity={
        <>
          <SectionCard title="Tokens">
            <p>Connect a wallet to see its tokens.</p>
          </SectionCard>
          <SectionCard title="Recent transactions">
            <p>Connect a wallet to see its transactions.</p>
          </SectionCard>
        </>
      }
    />
  );
}
