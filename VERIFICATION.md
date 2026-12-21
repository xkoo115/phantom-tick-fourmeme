# Verification record

2026-12-21 · Foundry 1.7.1 · solc 0.8.27 · Zama Foundry 0.14.1 · Solidity library 0.14.9 · SDK 3.9.2

Run npm ci and forge soldeer install first. The testnet fork needs an archive-capable public RPC. Fork cases intentionally skip in the default local run.

```sh
forge test -vv
forge test --fork-url https://bsc-testnet-rpc.publicnode.com --fork-block-number 149721660 --match-contract '.*ForkTest' -vv
npm run build
```

The fork uses official USDCMock and cUSDCMock bytecode and the Foundry cleartext stack. Only the pre-existing encrypted aggregate supply is assigned a synthetic baseline so local arithmetic can run. No account balance is injected. Mint, approval, wrapping, operator consent and settlement run on the fork. This produces no public transaction. The separate [live test](DEPLOYMENT.md) used a local test-only signer, the Zama public relayer, and real BSC transactions. Sourcify returned a match for both contracts. Browser signing and BscScan source verification have not been demonstrated.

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

## Multi-transaction SDK integration

Start a fresh, disposable Anvil on loopback only. Use chain 31337 with the default local development accounts. In a second terminal run the commands below after installing dependencies. Stop and discard this Anvil instance afterwards.

```sh
forge build
forge test --fork-url http://127.0.0.1:8545 --match-contract SDKTest
node test/integration.mjs
```

The JS driver uses the Zama cleartext SDK and independent local transactions. It verifies that the node is Anvil on the local chain, then installs only two gas-metering callbacks at the Foundry VM address. These callbacks are required by the local arithmetic library and do nothing on Anvil. They do not supply prices, balances or comparison results. The cash contract is a test double. The driver reads cleartext results only from the disposable executor. The proof domain matches the local Foundry bootstrap configuration. These gas readings include fixture overhead, have no HCU interpretation, and can vary.

```text
PASS Cash · local block 2 · gas 784357
PASS FourMemeMarketAdapter · local block 3 · gas 485824
PASS PhantomTickEngine · local block 4 · gas 1928568
PASS mint · local block 5 · gas 287919
PASS approve · local block 6 · gas 43941
PASS setWindow · local block 7 · gas 116844
PASS buy · local block 8 · gas 2225903
PASS createHiddenOrder · local block 9 · gas 1272795
PASS setWindow · local block 10 · gas 38382
PASS executeBatchCheck · local block 11 · gas 2016222
PASS lots / paid · local cleartext 240 / 0
PASS setWindow · local block 12 · gas 38370
PASS executeBatchCheck · local block 13 · gas 2116025
PASS lots / paid · local cleartext 140 / 90000000
PASS executeBatchCheck · local block 14 · gas 1993719
PASS lots / paid · local cleartext 140 / 90000000
PASS cancelHiddenOrder · local block 15 · gas 396819
PASS inventory · local cleartext 900
```
