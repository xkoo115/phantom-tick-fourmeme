import {
  createWalletClient,
  createPublicClient,
  custom,
  http,
  parseAbi,
  parseEventLogs,
  isAddress,
  parseUnits,
} from "viem";
import { bscTestnet as chain } from "viem/chains";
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
  const [account] = await provider.request({ method: "eth_requestAccounts" });
  if (!isAddress(account)) throw Error("wallet");
  const chainId = async () =>
    Number(await provider.request({ method: "eth_chainId" }));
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
  async function guard() {
    if (
      (await wallet.getChainId()) !== 97 ||
      (await client.getChainId()) !== 97
    )
      throw Error("network");
  }
  await guard();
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
  let addr = import.meta.env.VITE_ENGINE_ADDRESS || localStorage.getItem(key),
    oracle;
  async function receipt(hash, name) {
    notice("pending");
    const r = await client.waitForTransactionReceipt({
      hash,
      confirmations: 2,
    });
    if (r.status !== "success")
      throw Error("Transaction reverted. Check BscScan.");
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
    const { request } = await client.simulateContract({
      account,
      address,
      abi,
      functionName,
      args,
    });
    return receipt(await wallet.writeContract(request), functionName);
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
  async function deploy() {
    if (addr) throw Error("Already connected");
    await guard();
    let f = localStorage.getItem(key + "feed");
    if (!f) {
      f = (await receipt(await wallet.deployContract(feed), "Deploy feed"))
        .contractAddress;
      localStorage.setItem(key + "feed", f);
    }
    await guard();
    addr = (
      await receipt(
        await wallet.deployContract({ ...engine, args: [cash, f] }),
        "Deploy engine",
      )
    ).contractAddress;
    localStorage.setItem(key, addr);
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
