import type { SolanaNetwork } from '@repo/core';
import { connections } from '../../../../config/rpc';
import {
  availableNetworks,
  useNetwork,
  useSelectedConnection,
} from '../../../../lib/wallet/network';
import './styles.css';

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
            {connections[candidate]?.mocked
              ? `${LABELS[candidate]} (mock)`
              : LABELS[candidate]}
          </option>
        ))}
      </select>
    </label>
  );
}
