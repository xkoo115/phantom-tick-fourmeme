# PhantomTick on BSC Testnet

Chain 97 · 2026-12-21

## Deployment

| Contract | Address | Creation | Verification |
| --- | --- | --- | --- |
| FourMemeMarketAdapter | [0xBFF95689c086Cf4E45bD912c5AF5D0C87f087d27](https://testnet.bscscan.com/address/0xBFF95689c086Cf4E45bD912c5AF5D0C87f087d27) | [0xd4fc726ff3…](https://testnet.bscscan.com/tx/0xd4fc726ff33324c30ee18a08274f9d5ce2d2f8715bf50f5a05f040e553c29a8d) | [Sourcify match](https://repo.sourcify.dev/97/0xBFF95689c086Cf4E45bD912c5AF5D0C87f087d27) |
| PhantomTickEngine | [0xedE06c4eF4AC187313Fe02A4781B86836d64e415](https://testnet.bscscan.com/address/0xedE06c4eF4AC187313Fe02A4781B86836d64e415) | [0xa4bf959b54…](https://testnet.bscscan.com/tx/0xa4bf959b54d9faa79e6bacc215fd8f78106e8311f47992e55a509b9f85f1ed46) | [Sourcify match](https://repo.sourcify.dev/97/0xedE06c4eF4AC187313Fe02A4781B86836d64e415) |

## Live flow

The operator listed USDCMock as the reference contract. This is an internal launch-lot market. The test verified payment-based issuance, migration pause, a partial redemption, replay prevention, cancellation, take profit and inventory conservation. No DEX swap or external liquidity is claimed.

The transaction receipts below are public. Personal decryption was performed by the test runner with a dedicated account and the Zama SDK. Readers can independently check public calls and events. Encrypted values are not disclosed in this report.

| Operation | Result | Block | Gas | Logs | Receipt |
| --- | --- | ---: | ---: | ---: | --- |
| USDCMock.mint | success | 149744281 | 52575 | 1 | [0x9a4da434b1…](https://testnet.bscscan.com/tx/0x9a4da434b15feb06ef7807b895f1228f5a44e89907cc4fa1431037883a42ec84) |
| USDCMock.approve | success | 149744287 | 46892 | 1 | [0xc495deb510…](https://testnet.bscscan.com/tx/0xc495deb5108b487e8ab0a529afb7a3777c53f68059470a176a0fa78e7733fa6e) |
| cUSDCMock.wrap | success | 149744294 | 374961 | 16 | [0x5f9c731110…](https://testnet.bscscan.com/tx/0x5f9c731110fec98b62dada25cf4a77124d75d2f043702609cdb2d66e22dfbdab) |
| B.initialMarket | success | 149744741 | 116844 | 1 | [0x3a014e59c6…](https://testnet.bscscan.com/tx/0x3a014e59c6ec11edd2a5b057bb5646e847438b06faa5b05bf9c008933bd666af) |
| B.operator-19 | success | 149744782 | 51210 | 1 | [0xe5cfaf07d6…](https://testnet.bscscan.com/tx/0xe5cfaf07d6a0fe2b6c748a07042d095cc324d812fe2b7a36086e13ea9ddd7f5c) |
| B.buy | success | 149744788 | 982720 | 38 | [0xf10c575e2e…](https://testnet.bscscan.com/tx/0xf10c575e2eb3db4a87d618d15bd220f60a9afb2e6b873f2d9662c7c3c7daed66) |
| B.revoke-21 | success | 149744796 | 29262 | 1 | [0xa5f6d07f24…](https://testnet.bscscan.com/tx/0xa5f6d07f241f675ec7716479d439194f83a677df8b7fb65eb98a3ac2a5547f8c) |
| B.sell | success | 149744826 | 750330 | 16 | [0xacd860d048…](https://testnet.bscscan.com/tx/0xacd860d0488dbfb3cc95e1abb05b797d6fc6f62354a172325dc422c3968d18c8) |
| B.take | success | 149744841 | 733218 | 16 | [0xa0d81b7446…](https://testnet.bscscan.com/tx/0xa0d81b7446fba55e291fea8e273949a84219daa64f4bb0074c66dffa5f00770b) |
| B.pausedWindow | success | 149744849 | 38382 | 1 | [0xab0226d350…](https://testnet.bscscan.com/tx/0xab0226d35019bf9b7b08bccf80f3f4bf6a9813e199cf2364311482575eb1a97b) |
| B.pause | success | 149744855 | 1520528 | 68 | [0x23a50b17f2…](https://testnet.bscscan.com/tx/0x23a50b17f2536135c5ba35aba92d1064a0361a73d0883aa89cf79de919704d5b) |
| B.activeWindow | success | 149744884 | 38370 | 1 | [0x8124fcb1ad…](https://testnet.bscscan.com/tx/0x8124fcb1ad4a1d3c5952f8e728fb2394444431b57959c0bea7a217aba6ac2193) |
| B.partial | success | 149744892 | 1486952 | 68 | [0x1849e46e41…](https://testnet.bscscan.com/tx/0x1849e46e4161da4d07abece59629a402277ba68ab6a15368c5c27aae1f4c315c) |
| B.repeat | success | 149744922 | 1481122 | 68 | [0xecb009dd8b…](https://testnet.bscscan.com/tx/0xecb009dd8bdcffb550bccc4b7e03c40f5dfaa6dad1caf5ed4b4d8d45d828b880) |
| B.cancel | success | 149744950 | 220165 | 7 | [0x48b1cef5ed…](https://testnet.bscscan.com/tx/0x48b1cef5edb9c7249519fa3f3c6f94b86fcf7f9ed9946a57f92ee0816890cf61) |
| B.takeWindow | success | 149744969 | 38370 | 1 | [0x6f1cc730c3…](https://testnet.bscscan.com/tx/0x6f1cc730c3788561909d964740ac07518a6fe0c2dccb969106a55cde4c1cbd14) |
| B.profit | success | 149744975 | 799245 | 34 | [0xeaf024773f…](https://testnet.bscscan.com/tx/0xeaf024773f675f9c73cf38eff4db9b54aaf8aee2f129a10421177a2e77a666e6) |

The two prototypes share one isolated test account and a single batch of wrapped test tokens. The wrapper allowance and both operator grants were checked after revocation. Gas is state dependent.

MetaMask flagged the hosted interfaces during earlier testing. Do not connect or sign while a warning is active. The above transactions used locally compiled source and a dedicated test runner. These results do not validate the MetaMask browser flow.

## Reproduce the public checks

Use the transaction links above, or open [the receipt viewer](https://phantom-tick-fourmeme.vercel.app/#receipts). The client reads a list of transaction hashes and expected destinations from web/deployment.json. It queries the live chain for receipt status and gas usage on demand. A dash means the check is unavailable or did not pass. The three token preparation transactions appear in both reports.

Sourcify reported `match` for creation and runtime, not `exact_match`. The build omits CBOR metadata. We also compared the local compiled bytecode, constructor inputs and on-chain runtime, accounting for immutable fields. Explorer links point to the public transactions. We do not claim a BscScan source verification badge.

## Observations

The paused check retained 240 lots. The next window redeemed 100 lots for 90 test units, leaving 140. Repeating the batch preserved those figures. Cancellation restored the remaining lots to inventory. The second order redeemed 40 lots for 48 units, leaving a final inventory of 360. These are test-run observations, not real asset prices. Quotes expire one hour from the operator update.
