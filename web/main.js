import {
  createElement,
  Wallet,
  LockKeyhole,
  Activity,
  ShieldCheck,
  Layers,
  Eye,
  EyeOff,
  ArrowRight,
  RefreshCw,
  ScanLine,
  X,
  Radio,
  ExternalLink,
} from "lucide";
import { isAddress, parseUnits, formatUnits, zeroAddress } from "viem";
import locales from "./locale.json";
import { quotes } from "./quotes.js";
import "./style.css";
const V = false;
const name = V ? "AegisVault" : "PhantomTick",
  logo = V ? "aegis" : "phantomtick";
const $ = (s) => document.querySelector(s);
const languages = Object.keys(locales);
let lang = localStorage.getItem("language");
if (!languages.includes(lang)) lang = "en";
const t = (k) => locales[lang][k];
const i = (icon, size = 16) =>
  createElement(icon, { width: size, height: size, "stroke-width": 1.8 })
    .outerHTML;
const btn = (action, title, cls = "", disabled = false) =>
  `<button type="button" class="${cls}" data-do="${action}" ${disabled ? "disabled" : ""}>${title}</button>`;
const short = (s) => (s ? `<bdi>${s.slice(0, 7)}…${s.slice(-5)}</bdi>` : "—");
const fmt = (n) =>
  new Intl.NumberFormat(lang, { maximumFractionDigits: 6 }).format(n);
const date = (n) => new Date(n).toLocaleString(lang);
const units = (n) => fmt(Number(formatUnits(n, 6)));
const addr = (a) =>
  `<a href="https://testnet.bscscan.com/address/${a}" target="_blank" rel="noreferrer"><bdi>${a}</bdi> ↗</a>`;
const input = (id, label, unit = "", step = "0.000001") =>
  `<label>${t(label)}<span class="field"><input type="number" id="${id}" dir="ltr" step="${step}" min="${step}" required autocomplete="off"><b>${unit}</b></span></label>`;
const cash = "cUSDCMock";
let net,
  page = 0,
  rows = [],
  charts = [],
  tokens = [],
  token,
  operator,
  handle,
  inventory,
  privateAmount,
  selected,
  busy = false,
  loading = true,
  stop = true;
const modal = $("dialog");
function notify(key, bad = false) {
  let e = $("#notice");
  e.textContent = t(key);
  e.className = bad ? "bad" : "";
  e.hidden = false;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => (e.hidden = true), bad ? 9000 : 4500);
}
function close() {
  document.body.append($("#notice"));
  modal.close();
}
modal.oncancel = close;
function show(title, body) {
  close();
  modal.innerHTML = `<div class="split"><h3>${title}</h3>${btn("exit", i(X), "mini")}</div>${body}`;
  modal.append($("#notice"));
  modal.showModal();
}
const current = () => charts.at(-1);
const stale = () =>
  !current() || Date.now() - current().time > (V ? 7200000 : 3600000);
const list = () => rows.filter((r) => V || r.token === token);
const view = () => list().find((r) => r.id === selected) || list()[0];
function lineChart() {
  if (charts.length < 2) return "";
  let prices = charts.map((c) => c.price),
    lo = Math.min(...prices),
    hi = Math.max(...prices);
  const coords = prices
    .map((n, j) => [
      (j * 780) / (prices.length - 1),
      hi === lo ? 100 : 175 - (145 * (n - lo)) / (hi - lo),
    ])
    .map((c) => c.join(","))
    .join(" ");
  return `<svg class="chart" viewBox="0 0 780 200" preserveAspectRatio="none" role="img" aria-label="Chainlink BNB / USD"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="var(--green)" stop-opacity=".3"/><stop offset="1" stop-color="var(--green)" stop-opacity="0"/></linearGradient><pattern id="grid" width="65" height="40" patternUnits="userSpaceOnUse"><path d="M65 0H0V40" fill="none" stroke="#829bbb" opacity=".2"/></pattern></defs><rect width="780" height="200" fill="url(#grid)"/><polygon fill="url(#fade)" points="0,200 ${coords} 780,200"/><polyline fill="none" stroke="var(--green)" stroke-width="2.8" points="${coords}"/></svg><div class="split axis"><bdi>${date(charts[0].time)}</bdi><bdi>${date(current().time)}</bdi></div>`;
}
function diagram() {
  const cell = (icon, k, contents) =>
    `<div>${i(icon, 32)}<b>${t(k)}</b>${contents.map((s) => "<span>" + s + "</span>").join("")}</div>`;
  return `<div class="diagram">${cell(Radio, "public", V ? ["BNB / USD", t("address")] : [t("market"), t("depth"), t("window"), t("stop") + " / " + t("take")])}${i(ShieldCheck, 24)}${cell(LockKeyhole, "private", (V ? ["line", "debt", "coll"] : ["threshold", "lots", "proceeds"]).map(t))}</div>`;
}
function graph() {
  const q = current(),
    w = q?.window;
  return `<section class="graph"><div class="split"><small>${V ? "CHAINLINK   /   BNB · USD" : t("market") + "   /   " + cash}</small>${btn("refresh", i(RefreshCw, 13) + t("refresh"), "mini")}</div>
 ${!V && tokens.length ? `<select id="market" dir="ltr" aria-label="${t("market")}">${tokens.map((a) => `<option ${token === a ? "selected" : ""}>${a}</option>`).join("")}</select>` : ""}
 ${!stale() ? `<div class="price" dir="ltr">${V ? "$" : ""}${fmt(q.price)}</div><div class="axis">${t("fresh")} · ${date(q.time)}</div>` : `<div class="empty">${i(Activity)}${loading ? "…" : !V && !token ? t("empty") : t("unavailable")}</div>`}
 ${V && !stale() ? lineChart() : diagram()}
 ${w ? `<div class="strip">${t("window")} ${w.epoch} · ${t("depth")} ${fmt(w.depth)} · ${w.migrating ? t("pause") : "1% / " + t("window")}</div>` : ""}
 <div class="strip">${i(ShieldCheck)}${t(V ? "credit" : "native")}</div>
 ${handle ? `<p>${t("coll")} · ${t("handle")} <code>${short(handle)}</code></p>` : ""}
 ${!V && net?.addr ? `<div class="row help">${token ? btn("buy", t("buy"), "mini", stale() || w?.migrating) : ""}${inventory ? btn("balance", t("lots") + " · " + (privateAmount ?? t("decrypt")), "mini") : ""}${operator?.toLowerCase() === net.account.toLowerCase() ? btn("quote", t("publish"), "mini") : ""}</div>` : ""}</section>`;
}
function form() {
  return `<section class="entry"><h3>${i(V ? LockKeyhole : ScanLine, 19)}${t(V ? "open" : "sell")}</h3><form id="order">
 ${V ? input("c", "coll", cash) : `<div class="switch">${btn("stop", t("stop"), stop ? "active" : "")}${btn("take", t("take"), stop ? "" : "active")}</div>`}
 ${input("n", V ? "debt" : "lots", V ? cash : "", V ? "0.000001" : "1")}
 ${input("p", V ? "line" : "threshold", V ? "USD" : cash)}
 <div class="split"><span>${V ? "LTV" : t("depth")}</span><strong>${V ? "≤ 50%" : "≤ 1%"}</strong></div>
 ${net?.addr ? `<button class="primary wide" ${stale() ? "disabled" : ""}>${i(LockKeyhole)}${t("encrypt")}${i(ArrowRight)}</button>` : btn("wallet", i(Wallet) + t(net ? "setup" : "connect"), "primary wide")}
 <div class="hint">Zama FHE · ERC-7984</div></form></section>`;
}
function records() {
  const data = list();
  return `<section class="records table"><div class="split"><h3>${i(Layers)}${t(V ? "positions" : "orders")}${net?.addr ? `<span class="count">${data.length}</span>` : ""}</h3>${btn("refresh", i(RefreshCw, 14) + t("refresh"), "text")}</div>
 ${
   !data.length
     ? `<div class="empty">${i(LockKeyhole, 20)}${t(net?.addr ? "empty" : net ? "setup" : "connect")}</div>`
     : data
         .map(
           (
             r,
             j,
           ) => `<div class="block"><div class="split"><code>${short(r.id)} ${V ? "" : t(r.stop ? "stop" : "take")}</code>${btn("reveal:" + j, i(r.values ? EyeOff : Eye) + t(r.values ? "hide" : "decrypt"), "mini")}</div>
 <div class="info">${(V ? ["line", "debt", "coll"] : ["threshold", "lots", "proceeds"]).map((key, a) => `<p>${t(key)} &nbsp; <code>${r.values ? (!V && a === 1 ? fmt(r.values[a]) : units(r.values[a])) : short(r.handles[a])}</code></p>`).join("")}</div>
 <div class="row">${btn("check:" + j, t("check"), "mini", stale())}${V ? btn("top:" + j, t("top"), "mini") + btn("share:" + j, t("access"), "mini") : ""}${btn("return:" + j, t(V ? "close" : "cancel"), "mini")}</div></div>`,
         )
         .join("")
 }
 ${!V && data.length > 1 ? btn("batch", t("check") + " × " + Math.min(3, data.length), "wide") : ""}</section>`;
}
function audit() {
  return `<div class="columns"><section><h3>${i(ShieldCheck)}${t("access")}</h3>${
    rows.length
      ? `<label>${t("positions")}<select id="choose" dir="ltr">${rows.map((r) => `<option ${r === view() ? "selected" : ""} value="${r.id}">${r.id}</option>`).join("")}</select></label>
 <label>${t("reader")}<input id="reader" dir="ltr"></label>${btn("bit", t("bit"), "wide primary")}${btn("full", t("full"), "wide")}`
      : `<div class="empty">${t("empty")}</div>`
  }</section><section><h3>${i(LockKeyhole)}${t("handle")}</h3><textarea id="handles" dir="ltr" aria-label="${t("handle")}"></textarea>${btn("read", t("decrypt"), "wide", !net?.addr)}<p id="answer"></p></section></div>`;
}
function receipts() {
  return `<section class="events"><h3>${i(Activity)}${t("receipts")}</h3>${net?.log.length ? net.log.map((l) => `<div class="block"><a href="https://testnet.bscscan.com/tx/${l.hash}" target="_blank" rel="noreferrer">${short(l.hash)} ↗</a> · <bdi>${l.name} · ${l.gas} gas · ${l.events} ${l.mark ? units(l.mark) : ""}</bdi></div>`).join("") : `<p>${t("empty")}</p>`}</section>`;
}
function render() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  const nav = V
    ? ["vault", "access", "receipts"]
    : ["trade", "risk", "receipts"];
  $("#app").innerHTML =
    `<header><div class="wrap bar"><a class="brand" href="./" dir="ltr"><img src="./${logo}-logo.svg" alt="">${name}</a>
 <nav>${nav.map((s, n) => btn("tab:" + n, t(s), n === page ? "current" : "")).join("")}</nav>
 <div class="right"><select id="lang" aria-label="Language" dir="ltr">${languages.map((l) => `<option value="${l}" ${l === lang ? "selected" : ""}>${locales[l].lang}</option>`).join("")}</select>${btn("wallet", i(Wallet) + (net ? short(net.account) : t("connect")), "wallet")}</div></div></header>
 <main class="wrap"><div class="split heading"><div><small class="eyebrow">${V ? "ZAMA   /   ERC-7984" : "FOUR.MEME   //   STOCK MEME"}</small><h1>${t(nav[page])}</h1></div><span class="pill">${i(Activity)} BSC Testnet · 97</span></div>
 <div class="context">${t("warning")}</div>
 ${page === 0 ? `<div class="mainGrid">${graph()}${form()}</div>${records()}` : page === 1 ? (V ? audit() : `<section><h3>${i(ScanLine)}${t("risk")}</h3>${diagram()}<p>${t("native")}</p></section>${records()}`) : receipts()}
 <footer><bdi>${name}</bdi>${net?.addr ? addr(net.addr) : ""}${btn("privacy", t("risk"), "text")}${net ? btn("leave", t("disconnect"), "text") : ""}</footer></main>`;
}
async function sync() {
  loading = true;
  if (net?.addr) {
    rows = await net.rows();
    if (V) handle = await net.read("locked");
    else {
      tokens = await net.feed("markets");
      operator = await net.feed("operator");
      if (!tokens.includes(token)) token = tokens[0];
      if (token) {
        inventory = await net.read("inventory", net.account, token);
        if (/^0x0+$/.test(inventory)) inventory = null;
      }
      privateAmount = null;
    }
  }
  charts = await quotes(net, token).catch(() => []);
  loading = false;
  render();
}
function setup(deniedMethod) {
  if (!net) return;
  const step = (a, k) => btn("setup:" + a, t(k), "wide");
  show(
    t("setup"),
    `<p>${addr(net.account)}</p><p>${t("warning")}</p>
    ${deniedMethod ? `<div role="alert"><strong>4100 · ${deniedMethod}</strong><p>${t("unauthorized")}</p></div>` : ""}
    <p>${t("checkAccount")}</p>${btn("reviewAccount", t("reviewAccount"), "wide")}
    <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">tBNB ↗</a>
 ${
   !net.addr
     ? btn("deploy", t("deploy"), "primary wide")
     : `<p>${name} · ${addr(net.addr)}</p><p>${V ? "Chainlink" : t("market")} · ${addr(net.oracle)}</p>
 ${input("fund", V ? "coll" : "proceeds", "USDCMock")}
 ${step("mint", "mint")}${step("approve", "approve")}${step("wrap", "wrap")}${step("operator", "enable")}${V ? step("seed", "donate") : ""}${step("revoke", "revoke")}`
 }
 ${btn("exit", "OK", "wide")}`,
  );
}
function num(id, integer = false) {
  const el = $("#" + id);
  if (!el.reportValidity() || !/^\d+(\.\d{1,6})?$/.test(el.value))
    throw Error("error");
  const v = integer ? BigInt(el.value) : parseUnits(el.value, 6);
  if (v <= 0n || v > 2n ** 64n - 1n) throw Error("error");
  return v;
}
function address(id) {
  const a = $("#" + id).value.trim();
  if (!isAddress(a) || a === zeroAddress) throw Error("error");
  return a;
}
async function act(action) {
  if (busy) return;
  const [a, j] = action.split(":"),
    r = j == null ? view() : list()[+j];
  if (a === "exit") return close();
  if (a === "leave") return location.reload();
  if (a === "tab") {
    page = +j;
    return render();
  }
  if (a === "privacy")
    return show(
      t("risk"),
      diagram() +
        "<p>" +
        t("warning") +
        "</p><p>" +
        t(V ? "credit" : "native") +
        "</p>",
    );
  if (a === "stop" || a === "take") {
    stop = a === "stop";
    for (const el of document.querySelectorAll(".switch button"))
      el.classList.toggle("active", el.dataset.do === a);
    return;
  }
  if (a === "share") {
    selected = r.id;
    page = 1;
    return render();
  }
  if (a === "top") {
    selected = r.id;
    return show(
      t("top"),
      input("extra", "coll", cash) + btn("add", t("encrypt"), "primary wide"),
    );
  }
  if (a === "quote")
    return show(
      t("publish"),
      `<label>${t("address")}<input dir="ltr" id="asset"></label>${input("mark", "threshold", cash)}${input("depth", "depth", "", "1")}<label class="check"><input type="checkbox" id="migrate"> ${t("pause")}</label>${btn("publish", t("publish"), "primary wide")}`,
    );
  if (a === "buy")
    return show(
      t("buy"),
      `<p>${t("native")}</p><p>${addr(token)} · ${fmt(current().price)} ${cash}</p>${input("lots", "lots", "", "1")}${btn("acquire", t("encrypt"), "primary wide")}`,
    );
  busy = true;
  document.body.classList.add("busy");
  try {
    if (a === "wallet") {
      if (!net) {
        if (!window.ethereum) throw Error("wallet");
        const { connect } = await import("./network.js");
        net = await connect(notify);
        $("#notice").hidden = true;
        await sync();
      }
      return setup();
    }
    if (a === "refresh") return await sync();
    if (!net) return;
    if (a === "reviewAccount") {
      notify("unlock");
      await net.reviewAccount();
      setup();
      notify("accessReady");
      return;
    }
    if (a === "deploy") {
      if (!confirm(t("deploy"))) return;
      await net.deploy();
      await sync();
      return setup();
    }
    if (!net.addr) return setup();
    if (a === "reveal") {
      r.values = r.values ? null : await net.decrypt(r.handles);
      return render();
    }
    if (a === "balance") {
      privateAmount = privateAmount
        ? null
        : fmt((await net.decrypt([inventory]))[0]);
      return render();
    }
    if (a === "setup") {
      if (
        (j === "seed" || j === "operator") &&
        !confirm(t(j === "seed" ? "donate" : "enable"))
      )
        return;
      await net.setup(j, ["operator", "revoke"].includes(j) ? 0n : num("fund"));
      notify("confirmed");
      return await sync();
    }
    if (a === "open") {
      if (stale()) throw Error("error");

      const n = num("n", !V),
        line = num("p");
      if (V) {
        const c = num("c");
        if (2n * n > c) throw Error("error");
        await net.open(c, n, line);
      } else await net.open(token, n, line, stop);
    }
    if (a === "add")
      await net.write(
        "addCollateral",
        r.id,
        ...(await net.encrypt([num("extra")])),
      );
    if (a === "return")
      await net.write(V ? "repayAndClose" : "cancelHiddenOrder", r.id);
    if (a === "check" || a === "batch") {
      if (V) await net.write("checkAndLiquidate", r.id);
      else
        await net.write(
          "executeBatchCheck",
          a === "batch"
            ? list()
                .slice(0, 3)
                .map((x) => x.id)
            : [r.id],
        );
    }
    if (a === "publish") {
      const tokenAddress = address("asset");
      await net.update(
        tokenAddress,
        num("mark"),
        num("depth", true),
        $("#migrate").checked,
      );
      token = tokenAddress;
    }
    if (a === "acquire")
      await net.write(
        "buy",
        token,
        current().window.epoch,
        ...(await net.encrypt([num("lots", true)])),
      );
    if (a === "bit" || a === "full") {
      const reader = address("reader");
      if (!confirm(t(a) + " · " + reader)) return;
      const handles = await net.audit(r.id, reader, a === "bit");
      $("#handles").value = handles.join(",");
      $("#answer").textContent = "";
      notify("confirmed");
      return;
    }
    if (a === "read") {
      const h = $("#handles")
        .value.split(",")
        .map((s) => s.trim());
      if (
        ![1, 3].includes(h.length) ||
        !h.every((s) => /^0x[a-f0-9]{64}$/i.test(s))
      )
        throw Error("error");
      const values = await net.decrypt(h);
      $("#answer").textContent =
        h.length === 1
          ? t("bit") + " · " + t(values[0] ? "yes" : "no")
          : ["line", "debt", "coll"]
              .map((s, n) => t(s) + " " + units(values[n]))
              .join(" · ");
      return;
    }
    close();
    notify("confirmed");
    await sync();
  } catch (e) {
    const code = Number(e.code ?? e.cause?.code);
    if (code === 4100) {
      const method = [
        "eth_accounts",
        "eth_requestAccounts",
        "eth_chainId",
        "eth_sendTransaction",
        "wallet_requestPermissions",
      ].includes(e.method)
        ? e.method
        : "Wallet";
      if (net) {
        $("#notice").hidden = true;
        setup(method);
      } else notify("unauthorized", true);
      return;
    }
    const message =
      code === 4001
        ? "rejected"
        : code === -32002
          ? "unlock"
          : ["wallet", "network"].includes(e.message)
            ? e.message
            : "error";
    notify(message, true);
    if (message === "error" && Number.isSafeInteger(code))
      $("#notice").textContent += " (" + code + ")";
  } finally {
    busy = false;
    document.body.classList.remove("busy");
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (b) act(b.dataset.do);
});
document.onsubmit = (e) => {
  e.preventDefault();
  act("open");
};
document.onchange = (e) => {
  if (e.target.id === "lang") {
    lang = e.target.value;
    localStorage.setItem("language", lang);
    render();
  }
  if (e.target.id === "choose") selected = e.target.value;
  if (e.target.id === "market") {
    token = e.target.value;
    charts = [];
    act("refresh");
  }
};
render();
quotes()
  .then((q) => {
    if (net) return;
    charts = q;
    loading = false;
    const g = $(".graph");
    if (g) g.outerHTML = graph();
  })
  .catch(() => {
    loading = false;
    const g = $(".graph");
    if (g) g.outerHTML = graph();
  });
