import type { SolanaNetwork } from '@repo/core';
import { NativeSelect, NativeSelectOption } from '@repo/ui';
import { connections } from '../../../../config/rpc';
import {
  availableNetworks,
  useNetwork,
  useSelectedConnection,
} from '../../../../lib/wallet/network';

const LABELS = {
  devnet: 'Devnet',
  testnet: 'Testnet',
  mainnet: 'Mainnet',
} as const satisfies Record<SolanaNetwork, string>;

/**
 * The network dropdown: saves the user's pick in the network store, which
 * rebuilds the wallet client. A mocked network reads "Mainnet (mock)", so
 * fake balances are never taken for real ones.
 */
export function NetworkPicker() {
  const { network } = useSelectedConnection();
  const setNetwork = useNetwork((state) => state.setNetwork);

  return (
    <label className="inline-flex items-center gap-2">
      Network
      <NativeSelect
        value={network}
        onChange={(event) => {
          const picked = availableNetworks.find(
            (candidate) => candidate === event.target.value,
          );
          if (picked) setNetwork(picked);
        }}
      >
        {availableNetworks.map((candidate) => (
          <NativeSelectOption key={candidate} value={candidate}>
            {connections[candidate]?.mocked
              ? `${LABELS[candidate]} (mock)`
              : LABELS[candidate]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </label>
  );
}
