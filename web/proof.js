import deployment from "./deployment.json";
import { createPublicClient, http, fallback, parseAbi } from "viem";
import { bscTestnet } from "viem/chains";
const urls = [
  ...new Set(
    [
      import.meta.env.VITE_RPC_URL,
      "https://bsc-testnet-rpc.publicnode.com",
      "https://bsc-testnet.bnbchain.org",
    ].filter(Boolean),
  ),
];
const rpc = createPublicClient({
  chain: bscTestnet,
  transport: fallback(
    urls.map((url) =>
      http(url, {
        timeout: 12500,
        retryCount: 0,
        batch: { batchSize: 6, wait: 30 },
      }),
    ),
    { retryCount: 0 },
  ),
});
const explorer = "https://testnet.bscscan.com";
const compact = (x) => x.slice(0, 8) + "…" + x.slice(-6);
const fmt = (n) =>
  new Intl.NumberFormat(document.documentElement.lang).format(n);
const link = (url, label) =>
  `<a target="_blank" rel="noreferrer" href="${url}"><bdi>${label}</bdi> ↗</a>`;
export function proofPanel(t) {
  return `<section class="proof">
 <div class="split"><h2>BSC Testnet · 97</h2><button type="button" class="mini" data-do="chainRefresh">${t("refresh")}</button></div>
 <p class="proofNote">${t("publicTests")}</p>
 <div class="explorers">${deployment.contracts.map(({ name, address }) => `<div><strong>${name}</strong>${link(explorer + "/address/" + address, compact(address))}${link("https://repo.sourcify.dev/97/" + address, "Sourcify")}</div>`).join("")}</div>
 <div class="list-head"><span>${t("receipts")}</span><span>Gas</span><span>Tx</span></div>
 <div id="chainRows">${deployment.transactions.map(({ hash, method }, i) => `<div class="proof-row" data-index="${i}"><code>${method}</code><span>…</span>${link(explorer + "/tx/" + hash, compact(hash))}</div>`).join("")}</div>
 <p id="receiptCount" class="proofNote" role="status"></p>
 </section>`;
}
export async function refreshProof() {
  const list = document.querySelector("#chainRows");
  if (!list || list.getAttribute("aria-busy") === "true") return;
  list.setAttribute("aria-busy", "true");
  const refresh = document.querySelector('[data-do="chainRefresh"]');
  refresh.disabled = true;
  let count = 0;
  try {
    if ((await rpc.getChainId()) !== 97) throw Error("Chain mismatch");
    await Promise.all(
      deployment.transactions.map(async ({ hash, target }, index) => {
        const row = list.children[index];
        try {
          const r = await rpc.getTransactionReceipt({ hash });
          if (
            r.transactionHash !== hash ||
            (r.contractAddress ?? r.to)?.toLowerCase() !==
              target.toLowerCase() ||
            r.status !== "success"
          )
            throw Error("Receipt mismatch");
          row.children[1].textContent = fmt(r.gasUsed);
          row.dataset.confirmed = "true";
          row.title = "Block " + r.blockNumber.toString();
          count++;
        } catch {
          row.children[1].textContent = "—";
          delete row.dataset.confirmed;
        }
      }),
    );
  } catch {
    for (const row of list.children) {
      row.children[1].textContent = "—";
      delete row.dataset.confirmed;
    }
  } finally {
    list.removeAttribute("aria-busy");
    refresh.disabled = false;
    if (list.isConnected)
      document.querySelector("#receiptCount").textContent =
        "BSC RPC · " + count + " / " + deployment.transactions.length + " ✓";
  }
}
const feedAbi = parseAbi([
  "function markets() view returns (address[])",
  "function window(address token) view returns ((uint64 epoch,uint64 depth,bool migrating,uint64 mark,uint64 updated))",
]);
export const publicAdapter = {
  addr: deployment.engine,
  feed: (functionName, ...args) =>
    rpc.readContract({
      address: deployment.feed,
      abi: feedAbi,
      functionName,
      args,
    }),
};
