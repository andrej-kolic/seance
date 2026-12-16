import { useId } from 'react';
import {
  Button,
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
 * The dashboard's sections before a wallet connects, with their controls
 * disabled, so a visitor sees what the app does; the Connect button in
 * the balance card opens the wallet menu.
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
          action={<ConnectMenu />}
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
                  <Button type="submit" disabled>
                    Send
                  </Button>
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
                  <Button type="submit" disabled>
                    Sign
                  </Button>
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
            <p>Connect a wallet to see its recent transactions.</p>
          </SectionCard>
        </>
      }
    />
  );
}
