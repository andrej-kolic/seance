/**
 * Wallet page (`/wallet`): the page is in `features/wallet/`, and importing it
 * only here keeps it, with the wallet libraries, in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { WalletPage } from '../features/wallet/components/WalletPage';

export const Route = createLazyFileRoute('/wallet')({
  component: WalletPage,
});
