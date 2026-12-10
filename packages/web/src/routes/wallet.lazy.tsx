/**
 * Wallet page (`/wallet`): the page is in `features/wallet/`, and importing it
 * only here keeps it in its own file. The wallet libraries load with the
 * header, on every page.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { WalletPage } from '../features/wallet/components/WalletPage';

export const Route = createLazyFileRoute('/wallet')({
  component: WalletPage,
});
