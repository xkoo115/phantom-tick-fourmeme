# PhantomTick

[Web app](https://phantom-tick-fourmeme.vercel.app/) · BNB Privacy Hackathon · Four.meme · xkoo115

> **Security notice** — MetaMask displayed a potential phishing or wallet-draining warning on this site. Do not connect or sign while the warning is active. The [review request for the original GitHub Pages origin](https://github.com/MetaMask/eth-phishing-detect/issues/325066) is open. Use the public receipt viewer without connecting. The tests ran from an isolated testnet account outside the hosted sites.

PhantomTick tests confidential exits during token launches. An operator quotes a market, a participant buys internal lots with cUSDCMock, and a keeper can process limited buybacks without receiving an individual fill flag.

[BSC deployment record](DEPLOYMENT.md) · [Check the receipts without a wallet](https://phantom-tick-fourmeme.vercel.app/#receipts) · [Video walkthrough](https://phantom-tick-fourmeme.vercel.app/technical.mp4)

## Explore without a wallet

Choose a stop or take-profit order and enter the whole lots and trigger price. **Preview order** shows the gross value at that price. A fill depends on inventory, migration status, depth and reserve liquidity. The market panel stays empty until a market is configured. The original violet phantom illustration was generated for this application. No transaction is created by the preview. Inputs stay in the current page and are not persisted.

## On-chain workflow after safety review

Follow the wallet steps below. The adapter deployer can publish a reference contract address, a price in cUSDCMock per lot, depth in whole lots and a migration flag. A fresh deployment has no listed market. This shared instance uses USDCMock as its reference identifier. Publish a window with depth of at least 100 to enable a nonzero slice. Quotes expire in one hour. Reference addresses are identifiers only. Verify their provenance separately.

Buy lots from a current, unpaused window. The engine checks the epoch before taking payment. Decrypt available lots, then reserve lots in a stop or take-profit order. A check sells at most floor(depth / 100) lots per order per window. Check a second time in the same window, publish a paused window, then a new active one. Compare the remaining lots and cumulative proceeds. Cancelling releases unsold inventory. The batch action checks up to three displayed records.

## Four.meme integration scope

The [OpenFour builder guide](https://github.com/four-meme-community/openfour-docs/blob/main/docs/developer-guide.md) describes modular launches and liquidity migration. This implementation uses a separate operator-published lifecycle. The lots are native accounting units backed by a limited pool of test payments. They convey no ownership of the reference token. No OpenFour endorsement, DEX routing or live Stock Meme liquidity is claimed.

[Darkstop](https://www.hackquest.io/projects/Darkstop) already explores hidden stops and epoch aggregates. Our focus is a public migration interlock, encrypted partial inventory, per-window replay limits and payment-based issuance. An authenticated OpenFour lifecycle adapter is the next milestone. It should bind deployed token and pool addresses to the canonical launch, verify migration finality and derive conservative depth from an independent price window. Apply market-wide limits before considering external assets.

## Run locally

Use Node 22.12+ and Foundry 1.7.1. The generated web/contracts.json bundles the ABI and deployment bytecode. Rebuild it after changing contracts.

```sh
npm ci
forge soldeer install
npm run artifacts
npm test
npm run build
npm run preview
```

The default language is English. Change the language selector to use simplified or traditional Chinese, Japanese, Korean, Russian, French, German, Arabic, Italian, Spanish or Portuguese. Arabic switches the reading direction. Local storage remembers the locale. The default engine is pinned in web/deployment.json. The build contains no sample balances, trades, charts, prefilled financial inputs or fallback quote. Test cases live under test/.

## BSC testnet setup after safety review

1. Use a dedicated test wallet on chain 97 with [test BNB](https://www.bnbchain.org/en/testnet-faucet). Check every transaction in the wallet. No mainnet deployment is supported.
2. The shared testnet instance is listed in [DEPLOYMENT.md](DEPLOYMENT.md). Use the read-only receipt viewer to inspect the confirmed calls. The connected wallet path remains unverified. Do not accept a risk override. Only use the wallet setup steps below after the alert has been resolved.
3. Enter an amount in wallet setup. Mint [USDCMock](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC), approve the wrapper for that amount, then wrap into [cUSDCMock](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78). These steps are public. Skip them if the wallet is funded.
4. Check the engine address and source before granting it 15 minutes of operator access to the entire test balance. Revoke the operator when finished. Trigger checks are permissionless, so an external keeper or a person must call them.
5. A confirmed transaction may have moved encrypted zero. Decrypt the current record to check the result. The relayer and coprocessor may take time to synchronize. Refresh the records before retrying any transaction.

Wallet mode uses the SDK BSC testnet preset. Optional VITE_RPC_URL and VITE_RELAYER_URL are public endpoints. If authentication is needed, use a private server-side proxy and point the browser at its public URL. Keep secrets out of frontend settings.

## Provenance and verification

The original application code is MIT licensed. Dependencies retain their licenses. Tooling follows the [Zama Foundry template](https://github.com/zama-ai/fhevm-foundry-template). The project uses [Zama Solidity and SDK](https://docs.zama.org/protocol), viem, Lucide, Vite and Fontsource. The two entries by xkoo115 share the ConfidentialThresholdEngine, test token double, wallet infrastructure, localization and parts of the interface. Their business contracts, markets, workflows and tests differ. AI assistance was used for implementation and documentation.

See [test evidence](VERIFICATION.md) and [privacy assumptions](THREAT-MODEL.md). These prototypes have no security audit. Use test assets only.
