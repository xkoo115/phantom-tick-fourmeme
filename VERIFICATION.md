# Verification record

2026-12-21 · Foundry 1.7.1 · solc 0.8.27 · Zama Foundry 0.14.1 · Solidity library 0.14.9 · SDK 3.9.2

Run npm ci and forge soldeer install first. The testnet fork needs an archive-capable public RPC. Fork cases intentionally skip in the default local run.

```sh
forge test -vv
forge test --fork-url https://bsc-testnet-rpc.publicnode.com --fork-block-number 149721660 --match-contract '.*ForkTest' -vv
npm run build
```

The fork uses official USDCMock and cUSDCMock bytecode and the Foundry cleartext stack. Only the pre-existing encrypted aggregate supply is assigned a synthetic baseline so local arithmetic can run. No account balance is injected. Mint, approval, wrapping, operator consent and settlement run on the fork. This produces no public transaction. Wallet signing, public relayer, live FHE finality, verification on BscScan and shared deployment are separate checks.

For the SDK test start a fresh isolated Anvil on localhost port 8545. Run the following only on that disposable local node. The first command mirrors the test FHEVM into Anvil. The JS test uses its corresponding gateway domain.

```sh
forge test --fork-url http://127.0.0.1:8545 --match-contract SDKTest
node test/sdk-check.mjs
```

Browser validation covers initial English with a Chinese browser locale, all 12 languages, Arabic RTL, preference persistence, all three main pages, missing-wallet handling and horizontal viewport overflow at 390 and 1440 px. Translation quality has not had a native-speaker review for every language.

## Local benchmark

The meter resets immediately before each measured call. HCU includes a confidential token test double. Gas is measured with gasleft inside the test runner. These are matched local examples, not BSC receipts. State-dependent gas changes on subsequent calls. The suite checks measured calls against 20 million transaction HCU and 5 million maximum handle HCU.

13 local tests passed, including 256 randomized quantity examples. One fork test passed, checking issuance, a hold and a partial payment. The measured first stop checks have identical local readings. Take-profit compares in the opposite direction.

| Call | Gas | HCU | Max handle |
| --- | ---: | ---: | ---: |
| First order | 780,042 | 366,064 | 366,000 |
| First check above stop | 760,578 | 2,082,128 | 1,489,000 |
| First check at stop | 760,578 | 2,082,128 | 1,489,000 |
| Batch of three | 2,182,844 | 6,252,384 | 2,685,000 |
