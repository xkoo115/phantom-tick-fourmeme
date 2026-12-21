import {
  createWalletClient,
  encodeDeployData,
  encodeFunctionData,
  createPublicClient,
  custom,
  http,
  parseAbi,
  parseEventLogs,
  isAddress,
  parseUnits,
} from "viem";
import { bscTestnet as chain } from "viem/chains";
import deployment from "./deployment.json";
import { engine, feed } from "./contracts.json";
const cash = "0xbD875FBC6048461f703691793049Da082CeF9e78",
  usdc = "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC";
const tokens = parseAbi([
  "function mint(address,uint256)",
  "function approve(address,uint256) returns (bool)",
  "function wrap(address,uint256)",
  "function setOperator(address,uint48)",
  "function isOperator(address,address) view returns(bool)",
]);
export const units = (x) => parseUnits(String(x), 6);
export async function connect(notice) {
  const provider = window.ethereum;
  if (!provider) throw Error("wallet");
  notice("unlock");
  // Keep provider errors tied to the actual RPC method, never to the request payload.
  async function request(method, params) {
    try {
      return await provider.request(params ? { method, params } : { method });
    } catch (cause) {
      throw Object.assign(new Error("walletRequest"), {
        code: cause?.code,
        method,
      });
    }
  }
  const [account] = await request("eth_requestAccounts");
  if (!isAddress(account)) throw Error("wallet");
  const chainId = async () => Number(await request("eth_chainId"));
  if ((await chainId()) !== chain.id) {
    try {
      await provider.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0x61" }],
      });
    } catch (error) {
      if (error.code === 4001 || error.code === -32002) throw error;
      if (Number(error.code) !== 4902) throw Error("network");
      await provider.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: "0x61",
            chainName: "BNB Smart Chain Testnet",
            nativeCurrency: { name: "Test BNB", symbol: "tBNB", decimals: 18 },
            rpcUrls: ["https://bsc-testnet.bnbchain.org"],
            blockExplorerUrls: ["https://testnet.bscscan.com"],
          },
        ],
      });
    }
    if ((await chainId()) !== chain.id) throw Error("network");
  }
  const rpc =
    import.meta.env.VITE_RPC_URL || "https://bsc-testnet-rpc.publicnode.com";
  const client = createPublicClient({
    chain,
    transport: http(rpc, { timeout: 12000, retryCount: 1 }),
  });
  const wallet = createWalletClient({
    chain,
    account,
    transport: custom(provider),
  });
  provider.on?.("accountsChanged", () => location.reload());
  provider.on?.("chainChanged", () => location.reload());
  async function reviewAccount() {
    await request("wallet_requestPermissions", [{ eth_accounts: {} }]);
    await guard();
  }
  async function guard() {
    const [current] = await request("eth_accounts");
    if (!current || current.toLowerCase() !== account.toLowerCase()) {
      throw Object.assign(new Error("walletRequest"), {
        code: 4100,
        method: "eth_accounts",
      });
    }
    if (
      (await chainId()) !== chain.id ||
      (await client.getChainId()) !== chain.id
    )
      throw Error("network");
  }
  if ((await client.getChainId()) !== chain.id) throw Error("network");
  // A permission check never submits a transaction. Never retry a refused signature.
  async function submit(data, to) {
    await guard();
    const tx = { from: account, chainId: "0x61", value: "0x0", data };
    if (to) tx.to = to;
    notice("unlock");
    return request("eth_sendTransaction", [tx]);
  }
  let sdk;
  async function fhe() {
    if (sdk) return sdk;
    const [
      { ZamaSDK, MemoryStorage },
      { web },
      { createConfig },
      { bscTestnet },
    ] = await Promise.all([
      import("@zama-fhe/sdk"),
      import("@zama-fhe/sdk/web"),
      import("@zama-fhe/sdk/viem"),
      import("@zama-fhe/sdk/chains"),
    ]);
    const preset = {
      ...bscTestnet,
      network: rpc,
      relayerUrl: import.meta.env.VITE_RELAYER_URL || bscTestnet.relayerUrl,
    };
    sdk = new ZamaSDK(
      createConfig({
        chains: [preset],
        storage: new MemoryStorage(),
        permitTTL: 1,
        publicClient: client,
        walletClient: wallet,
        ethereum: provider,
        relayers: { 97: web({ offloadEncrypt: false }) },
      }),
    );
    return sdk;
  }
  const key = document.title + "-97-" + account;
  const log = [];
  let addr = import.meta.env.VITE_ENGINE_ADDRESS || deployment.engine,
    oracle;
  async function receipt(hash, name, pending) {
    notice("pending");
    const r = await client.waitForTransactionReceipt({
      hash,
      confirmations: 2,
    });
    if (r.status !== "success") {
      if (pending) localStorage.removeItem(pending);
      throw Error("Transaction reverted. Check BscScan.");
    }
    const events = parseEventLogs({ abi: engine.abi, logs: r.logs });
    log.unshift({
      name,
      hash,
      gas: r.gasUsed.toString(),
      events: events.map((e) => e.eventName).join(", "),
      logs: r.logs.length,
      mark: events.find((e) => e.eventName === "Checked")?.args.mark,
    });
    return r;
  }
  async function send(address, abi, functionName, args) {
    await guard();
    notice("pending");
    await client.simulateContract({
      account,
      address,
      abi,
      functionName,
      args,
    });
    const data = encodeFunctionData({ abi, functionName, args });
    return receipt(await submit(data, address), functionName);
  }
  const write = (fn, ...args) => send(addr, engine.abi, fn, args);
  const read = (fn, ...args) =>
    client.readContract({
      address: addr,
      abi: engine.abi,
      functionName: fn,
      args,
    });
  async function verify() {
    if (
      !isAddress(addr) ||
      (await read("asset")).toLowerCase() !== cash.toLowerCase()
    )
      throw Error("Invalid test deployment");
    oracle = await read("adapter");
  }
  if (addr) await verify();
  async function create(part, label, params) {
    // Persist the hash before waiting. A slow receipt or page reload must not cause a duplicate creation.
    const pending = key + "-pending-" + part;
    let hash = localStorage.getItem(pending);
    const data = encodeDeployData(params);
    if (!hash) {
      hash = await submit(data);
      localStorage.setItem(pending, hash);
    }
    const r = await receipt(hash, label, pending);
    const tx = await client.getTransaction({ hash });
    if (
      tx.from.toLowerCase() !== account.toLowerCase() ||
      tx.to != null ||
      tx.input.toLowerCase() !== data.toLowerCase() ||
      !isAddress(r.contractAddress)
    )
      throw Error("Unexpected deployment");
    localStorage.setItem(key + part, r.contractAddress);
    localStorage.removeItem(pending);
    return r.contractAddress;
  }
  async function deploy() {
    if (addr) throw Error("Already connected");
    const f =
      localStorage.getItem(key + "feed") ||
      (await create("feed", "Deploy feed", feed));
    addr = await create("", "Deploy engine", { ...engine, args: [cash, f] });
    await verify();
  }
  async function encrypt(values) {
    notice("pending");
    const { encryptedValues, inputProof } = await (
      await fhe()
    ).encrypt({
      contractAddress: addr,
      userAddress: account,
      values: values.map((value) => ({ type: "euint64", value })),
    });
    return [...encryptedValues, inputProof];
  }
  async function decrypt(handles) {
    const s = await fhe();
    if (!(await s.permits.hasPermit([addr])))
      await s.permits.grantPermit([addr]);
    const result = await s.decryption.decryptValues(
      handles.map((encryptedValue) => ({
        encryptedValue,
        contractAddress: addr,
      })),
    );
    return handles.map((h) => result[h]);
  }
  async function setup(action, n) {
    if (action === "mint") return send(usdc, tokens, "mint", [account, n]);
    if (action === "approve") return send(usdc, tokens, "approve", [cash, n]);
    if (action === "wrap") return send(cash, tokens, "wrap", [account, n]);
    if (action === "operator" || action === "revoke")
      return send(cash, tokens, "setOperator", [
        addr,
        action === "operator" ? Math.floor(Date.now() / 1000) + 900 : 0,
      ]);
  }
  async function fetchRow(id) {
    const r = await read("orders", id);
    return { id, token: r[0], stop: r[1], handles: r.slice(2) };
  }
  async function open(token, d, line, stop) {
    const [limit, n, proof] = await encrypt([line, d]);
    return write("createHiddenOrder", token, limit, n, stop, proof);
  }
  return {
    account,
    get addr() {
      return addr;
    },
    get oracle() {
      return oracle;
    },
    deploy,
    reviewAccount,
    log,
    write,
    read,
    open,
    setup,
    decrypt,
    encrypt,
    fetchRow,
    rows: async () =>
      Promise.all((await read("records", account)).reverse().map(fetchRow)),
    feed: (fn, ...args) =>
      client.readContract({
        address: oracle,
        abi: feed.abi,
        functionName: fn,
        args,
      }),
    update: (...args) => send(oracle, feed.abi, "setWindow", args),
  };
}
