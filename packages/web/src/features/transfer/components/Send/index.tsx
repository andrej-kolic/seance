import { useId, useRef, useState } from 'react';
import { Field, FieldLabel, NativeSelect, NativeSelectOption } from '@repo/ui';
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
import { SendSol } from '../SendSol';
import { SendToken } from '../SendToken';

const SOL = 'SOL';

interface SendProps {
  account: UiWalletAccount;
}

/**
 * The dashboard's send form: a picker of what to send, SOL first, then each
 * token the account has some of, by symbol (`USDC`) or shortened mint
 * (`Es9v…wNYB`), which the SOL or token form for the pick shows beside its
 * amount. SOL can be sent
 * while the tokens load; a token whose load fails is simply not listed. A
 * token stays picked after a send empties it, so its result still shows.
 * Another pick starts with an empty form, so the picker is locked while a
 * send runs, or its result would be lost.
 */
export function Send({ account }: SendProps) {
  const pickerId = useId();
  const [picked, setPicked] = useState(SOL);
  const isPicking = useRef(false);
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

  const asset = (
    <Field>
      <FieldLabel htmlFor={pickerId}>Asset</FieldLabel>
      <NativeSelect
        id={pickerId}
        value={holding ? picked : SOL}
        disabled={isSending}
        // A pick mounts another form, and the picker with it: focus the new
        // picker once, so a keyboard user stays on it.
        ref={(node) => {
          if (node && isPicking.current) {
            isPicking.current = false;
            node.focus();
          }
        }}
        onChange={(event) => {
          isPicking.current = true;
          setPicked(event.target.value);
        }}
      >
        <NativeSelectOption value={SOL}>SOL</NativeSelectOption>
        {choices.map(({ source, mint, info }) => (
          <NativeSelectOption key={source} value={source}>
            {info?.symbol ?? shortenBase58(mint)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );

  return holding ? (
    <SendToken
      key={holding.source}
      account={account}
      holding={holding}
      asset={asset}
    />
  ) : (
    <SendSol account={account} asset={asset} />
  );
}
