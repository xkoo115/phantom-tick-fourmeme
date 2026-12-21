# PhantomTick privacy and trust

## Protected data

The engine receives Zama proof-bound euint64 values. It stores inventory, thresholds, quantity and proceeds as handles. The engine and record owner may access the corresponding fields. An owner may grant permanent access to a snapshot of an order through the contract. The quote, market, side, epoch, migration flag, timing and cancellation requests are public. No encrypted trigger is published as a bit. A payment occurs even for a zero slice.

## Economic and operational limitations

Only the adapter deployer controls quotes, depth and migration. False depth, unilateral repricing, refusal to publish or a depleted pool can block exits. The operator can trade against its own prices, which can disadvantage participants. Reference token addresses receive no transfers. Their mere presence does not prove a relationship with Four.meme. Lots are internal, non-transferable and redeemable only through the conditional mechanism. Cancellation returns lots rather than cash. Use valueless test assets only.

The maximum per-wallet lifetime purchase is 100 million lots per market. The maximum quote is 10 billion micro-units per lot, bounding the product below the euint64 range. A failed payment issues zero. Only an actual payment consumes the corresponding slice. Replay protection is per order. Splitting orders or wallets can evade the per-order cap. Anyone can use a quote window before additional liquidity arrives. Mixed batches revert on invalid or stale markets. A later window requires another check. No keeper liveness guarantee exists.

## Observable information and verification

The public can replay call order, review Solidity, compare receipt gas and events, and check the oracle or market window. The public cannot independently inspect a user's secret plaintext. Operators rely on the Zama coprocessor, gateway and KMS, token implementation, trusted wallet and frontend. A compromised endpoint, malicious extension, screenshots or an authorized reader can disclose inputs. Network metadata and timing, approval scope, wrapping, addresses and interactions are observable. No anonymity, universal constant gas, full MEV resistance or economic safety is promised. The frontend keeps SDK credentials in memory. Disconnecting reloads the page and does not revoke allowances. Explicitly revoke the token operator.
