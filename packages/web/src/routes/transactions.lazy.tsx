/**
 * Transactions page (`/transactions`): its component is in
 * `pages/transactions/`, and importing it only here keeps it in its own file.
 */

import { createLazyFileRoute } from '@tanstack/react-router';
import { TransactionsPage } from '../pages/transactions';

export const Route = createLazyFileRoute('/transactions')({
  component: TransactionsPage,
});
