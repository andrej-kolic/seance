import { useId } from 'react';
import { ConnectMenu } from '../../../features/wallet/components/ConnectMenu';

/**
 * The dashboard's sections before a wallet connects, with their controls
 * disabled, so a visitor sees what the app does; one Connect button above
 * them opens the wallet menu.
 */
export function DisconnectedAccount() {
  const sendHeading = useId();
  const signHeading = useId();
  const tokensHeading = useId();
  const transactionsHeading = useId();
  const assetField = useId();
  const recipientField = useId();
  const amountField = useId();
  const messageField = useId();

  return (
    <>
      <ConnectMenu />

      <dl className="AccountSummary">
        <dt>Wallet</dt>
        <dd>Not connected</dd>
        <dt>Balance</dt>
        <dd>–</dd>
      </dl>

      <section aria-labelledby={sendHeading}>
        <h2 id={sendHeading}>Send</h2>
        <label htmlFor={assetField}>Asset</label>{' '}
        <select id={assetField} disabled>
          <option>SOL</option>
        </select>
        <form className="SendForm">
          <label htmlFor={recipientField}>Recipient address</label>
          <input id={recipientField} disabled />
          <label htmlFor={amountField}>Amount in SOL</label>
          <input id={amountField} disabled />
          <button type="submit" disabled>
            Send
          </button>
        </form>
      </section>

      <section aria-labelledby={signHeading}>
        <h2 id={signHeading}>Sign a message</h2>
        <form className="SignMessage">
          <label htmlFor={messageField}>Message</label>
          <input
            id={messageField}
            value="Hello from Séance"
            disabled
            readOnly
          />
          <button type="submit" disabled>
            Sign
          </button>
        </form>
      </section>

      <section aria-labelledby={tokensHeading}>
        <h2 id={tokensHeading}>Tokens</h2>
        <p>Connect a wallet to see its tokens.</p>
      </section>

      <section aria-labelledby={transactionsHeading}>
        <h2 id={transactionsHeading}>Recent transactions</h2>
        <p>Connect a wallet to see its recent transactions.</p>
      </section>
    </>
  );
}
