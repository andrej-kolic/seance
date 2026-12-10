import React from 'react';
import type { SolanaNetwork } from '@repo/core';
import { useSettings } from '../../../../stores/settings';
import {
  availableNetworks,
  useSelectedNetwork,
} from '../../../../lib/wallet/network';
import './styles.css';

const LABELS = {
  devnet: 'Devnet',
  testnet: 'Testnet',
  mainnet: 'Mainnet',
} as const satisfies Record<SolanaNetwork, string>;

/**
 * The network dropdown: saves the user's pick as the `network` setting, which
 * rebuilds the wallet client.
 */
export function NetworkPicker(): React.JSX.Element {
  const { network } = useSelectedNetwork();
  const setNetwork = useSettings((state) => state.setNetwork);

  return (
    <label className="NetworkPicker">
      Network
      <select
        value={network}
        onChange={(event) => {
          const picked = availableNetworks.find(
            (candidate) => candidate === event.target.value,
          );
          if (picked) setNetwork(picked);
        }}
      >
        {availableNetworks.map((candidate) => (
          <option key={candidate} value={candidate}>
            {LABELS[candidate]}
          </option>
        ))}
      </select>
    </label>
  );
}
