// SDK wiring check with test-only addresses and a non-broadcasting local transport.
import { ZamaSDK, MemoryStorage, cleartext } from "@zama-fhe/sdk";
import { anvil as host } from "@zama-fhe/sdk/chains";
import { createConfig } from "@zama-fhe/sdk/viem";
import { createPublicClient, createWalletClient, custom } from "viem";
import { foundry as chain } from "viem/chains";
import assert from "node:assert/strict";
const account = "0x0000000000000000000000000000000000000031";
const transport = custom(
  {
    request: async ({ method }) => {
      if (method === "eth_chainId") return "0x7a69";
      if (method === "eth_accounts") return [account];
      throw new Error(method);
    },
  },
  { retryCount: 0 },
);
const sdk = new ZamaSDK(
  createConfig({
    chains: [
      {
        ...host,
        gatewayChainId: 100733346448153,
        verifyingContractAddressInputVerification:
          "0x6189F6c0c3E40B4a3c72ec86262295D78d845297",
        verifyingContractAddressDecryption:
          "0xEaaA2FC6BC259dF015Aa7Dc8e59e0B67df622721",
      },
    ],
    publicClient: createPublicClient({ chain, transport }),
    walletClient: createWalletClient({ chain, transport, account }),
    storage: new MemoryStorage(),
    relayers: { [host.id]: cleartext() },
  }),
);
try {
  const { encryptedValues, inputProof } = await sdk.encrypt({
    contractAddress: "0x0000000000000000000000000000000000000042",
    userAddress: account,
    values: [600000000n, 180000000n, 600000000n].map((value) => ({
      type: "euint64",
      value,
    })),
  });
  assert.equal(encryptedValues.length, 3);
  assert.ok(encryptedValues.every((h) => /^0x[0-9a-fA-F]{64}$/.test(h)));
  assert.ok(inputProof.length > 2);
  console.log("PASS SDK cleartext input batch");
} finally {
  sdk.terminate();
}
