// Local, disposable Anvil only. Publish neither a mnemonic nor any signing material.
import { ZamaSDK, MemoryStorage, cleartext } from "@zama-fhe/sdk";
import { anvil as host } from "@zama-fhe/sdk/chains";
import { createConfig } from "@zama-fhe/sdk/viem";
import { createPublicClient, createWalletClient, parseAbi, http } from "viem";
import { foundry as chain } from "viem/chains";
import fs from "node:fs";
import assert from "node:assert/strict";
const transport = http("http://127.0.0.1:8545");
const c = createPublicClient({ chain, transport });
assert.equal(await c.getChainId(), 31337);
assert.match(await c.request({ method: "web3_clientVersion" }), /anvil/i);
const [account, auditor] = await c.request({ method: "eth_accounts" });
// Provide only the local gas accounting callbacks required by the test executor.
const meter = JSON.parse(fs.readFileSync("out/Meter.sol/Meter.json"))
  .deployedBytecode.object;
const vm = "0x7109709ecfa91a80626ff3989d68f67f5b1dd12d";
assert.ok(!(await c.getCode({ address: vm })));
await c.request({ method: "anvil_setCode", params: [vm, meter] });
const wallet = createWalletClient({ account, chain, transport });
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
    publicClient: c,
    walletClient: wallet,
    storage: new MemoryStorage(),
    relayers: { 31337: cleartext() },
  }),
);
async function receipt(hash, action) {
  const r = await c.waitForTransactionReceipt({ hash });
  assert.equal(r.status, "success");
  console.log(
    "PASS",
    action,
    "· local block",
    String(r.blockNumber),
    "· gas",
    String(r.gasUsed),
  );
  return r;
}
async function deploy(name, args = [], file = name) {
  const { abi, bytecode } = JSON.parse(
    fs.readFileSync("out/" + file + ".sol/" + name + ".json"),
  );
  const hash = await wallet.deployContract({
    abi,
    bytecode: bytecode.object,
    args,
    gas: 12000000n,
  });
  const { contractAddress: address } = await receipt(hash, name);
  return {
    address,
    read: (functionName, ...args) =>
      c.readContract({ address, abi, functionName, args }),
    async write(functionName, ...args) {
      const request = { address, abi, functionName, account, args };
      return receipt(
        await wallet.writeContract({ ...request, gas: 10000000n }),
        functionName,
      );
    },
  };
}
async function inputs(...numbers) {
  const { encryptedValues, inputProof } = await sdk.encrypt({
    contractAddress: app.address,
    userAddress: account,
    values: numbers.map((value) => ({ type: "euint64", value: BigInt(value) })),
  });
  return [...encryptedValues, inputProof];
}
const token = await deploy("Cash", [], "Fixture");
const feed = await deploy("FourMemeMarketAdapter");
const app = await deploy("PhantomTickEngine", [token.address, feed.address]);
async function inspect(title, handles, expected) {
  const values = await Promise.all(
    handles.map((h) =>
      c.readContract({
        address: host.executorAddress,
        abi: parseAbi(["function plaintexts(bytes32) view returns(uint256)"]),
        functionName: "plaintexts",
        args: [h],
      }),
    ),
  );
  assert.deepEqual(values, expected.map(BigInt));
  console.log("PASS", title, "· local cleartext", values.join(" / "));
}
try {
  await token.write("mint", account, 2000e6);
  await token.write("approve", app.address);
  const ref = token.address;
  await feed.write("setWindow", ref, 1000000, 10000, false);
  await app.write("buy", ref, 1, ...(await inputs(1000)));
  const [line, qty, proof] = await inputs(1000000, 240);
  await app.write("createHiddenOrder", ref, line, qty, true, proof);
  const [id] = await app.read("records", account);
  async function verify(lots, paid) {
    await app.write("executeBatchCheck", [id]);
    await inspect("lots / paid", (await app.read("orders", id)).slice(3), [
      lots,
      paid,
    ]);
  }
  await feed.write("setWindow", ref, 900000, 10000, true);
  await verify(240, 0);
  await feed.write("setWindow", ref, 900000, 10000, false);
  await verify(140, 90e6);
  await verify(140, 90e6);
  await app.write("cancelHiddenOrder", id);
  await inspect(
    "inventory",
    [await app.read("inventory", account, ref)],
    [900],
  );
} finally {
  sdk.terminate();
}
