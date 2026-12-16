import { useId, useState } from 'react';
import { NativeSelect, NativeSelectOption } from '@repo/ui';
import { useIsMutating, useQuery } from '@tanstack/react-query';
import {
  accountQueries,
  hasTokensToSend,
  transferMutationKeys,
} from '@repo/core';
import {
  accountAddress,
  type UiWalletAccount,
} from '../../../../lib/wallet/client';
import { useWalletClient } from '../../../../lib/wallet/hooks/use-wallet-client';
import { shortenBase58 } from '../../../../utils/base58';
import { sendFormClass } from '../../send-form-class';
import { SendSol } from '../SendSol';
import { SendToken } from '../SendToken';

const SOL = 'SOL';

interface SendProps {
  account: UiWalletAccount;
}

/**
 * The dashboard's send form: a picker of what to send, SOL first, then each
 * token the account has some of, by symbol (`USDC`) or shortened mint
 * (`Es9v…wNYB`), above the SOL or token form for the pick. SOL can be sent
 * while the tokens load; a token whose load fails is simply not listed. A
 * token stays picked after a send empties it, so its result still shows.
 * Another pick starts with an empty form, so the picker is locked while a
 * send runs, or its result would be lost.
 */
export function Send({ account }: SendProps) {
  const pickerId = useId();
  const [picked, setPicked] = useState(SOL);
  const { connection } = useWalletClient();
  const owner = accountAddress(account);
  const { data: tokens = [] } = useQuery(
    accountQueries.tokens(connection, owner),
  );
  const holding = tokens.find(({ source }) => source === picked);
  const isSending =
    useIsMutating({
      mutationKey: holding
        ? transferMutationKeys.sendToken(
            connection.network,
            owner,
            holding.mint,
          )
        : transferMutationKeys.sendSol(connection.network, owner),
    }) > 0;
  const choices = tokens.filter(
    (token) => token === holding || hasTokensToSend(token),
  );

  return (
    <div className="space-y-2">
      <div className={sendFormClass}>
        <label htmlFor={pickerId}>Asset</label>
        <NativeSelect
          id={pickerId}
          value={holding ? picked : SOL}
          disabled={isSending}
          onChange={(event) => setPicked(event.target.value)}
        >
          <NativeSelectOption value={SOL}>SOL</NativeSelectOption>
          {choices.map(({ source, mint, info }) => (
            <NativeSelectOption key={source} value={source}>
              {info?.symbol ?? shortenBase58(mint)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {holding ? (
        <SendToken key={holding.source} account={account} holding={holding} />
      ) : (
        <SendSol account={account} />
      )}
    </div>
  );
}
