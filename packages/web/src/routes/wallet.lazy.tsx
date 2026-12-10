/**
 * Wallet page (`/wallet`): its component is in `pages/wallet/`, and importing
 * it only here keeps it in its own file. The wallet libraries load with the
 * header, on every page.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { WalletPage } from '../pages/wallet';

export const Route = createLazyFileRoute('/wallet')({
  component: WalletPage,
});
