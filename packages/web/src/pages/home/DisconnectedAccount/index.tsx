import { useId } from 'react';
import { TRANSACTION_PAGE_SIZE } from '@repo/core';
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
import { SHOWN_TOKENS } from '../../../features/account/token-rows';
import { ConnectMenu } from '../../../features/wallet/components/ConnectMenu';
import { DashboardLayout } from '../DashboardLayout';

/**
 * The dashboard's sections before a wallet connects, so a visitor sees what
 * the app does: the form fields are disabled, and in place of the Send and
 * Sign buttons and in the balance card, a "Connect wallet" button opens the
 * wallet menu; each card's title says what connecting unlocks there. The
 * Tokens and Recent transactions cards say what they will list.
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
            <p>
              Connect a wallet to see up to {SHOWN_TOKENS} of its tokens and the
              amount of each.
            </p>
          </SectionCard>
          <SectionCard title="Recent transactions">
            <p>
              Connect a wallet to see its {TRANSACTION_PAGE_SIZE} latest
              transactions: what each sent or received, how much, and when.
            </p>
          </SectionCard>
        </>
      }
    />
  );
}
