import { proofPanel, refreshProof, publicAdapter } from "./proof.js";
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
  CirclePlay,
  TrendingDown,
  TrendingUp,
  ChevronDown,
  ArrowUpRight,
  Globe,
  Calculator,
  ChartNoAxesCombined,
  Crosshair,
  CandlestickChart,
  Radar,
  Fingerprint,
  ShieldAlert,
  LayoutDashboard,
  ReceiptText,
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
  createElement(icon, {
    width: size,
    height: size,
    "stroke-width": 1.8,
    "aria-hidden": "true",
  }).outerHTML;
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
  `<label>${t(label)}<span class="field"><input type="number" placeholder="—" name="${id}" inputmode="${step === "1" ? "numeric" : "decimal"}" id="${id}" dir="ltr" step="${step}" min="${step}" required autocomplete="off"><b>${unit}</b></span></label>`;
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
  modal.innerHTML = `<div class="split"><h2 id="dialogHeading">${title}</h2><button type="button" class="mini icon" data-do="exit" aria-label="${t("dismiss")}">${i(X)}</button></div>${body}`;
  modal.append($("#notice"));
  modal.showModal();
}
const current = () => charts.at(-1);
const stale = () =>
  !current() || Date.now() - current().time > (V ? 7200000 : 3600000);
const list = () => rows.filter((r) => V || r.token === token);
const view = () => list().find((r) => r.id === selected) || list()[0];
const project = V ? "aegis-vault-fhe" : "phantom-tick-fourmeme";
const originalIssue =
  "https://github.com/MetaMask/eth-phishing-detect/issues/325066";
const previewURL = "https://" + project + ".vercel.app/technical.mp4";
const historyKeys = V
  ? ["overview", "audit", "receipts"]
  : ["terminal", "privacy", "receipts"];
page = Math.max(0, historyKeys.indexOf(location.hash.substring(1)));
let samples = 24;
const coin = `<svg class="coin" width="32" height="32" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="18" fill="#f4bd30"/><path d="M18 5 26 13 23 16 18 11 13 16 10 13ZM18 31 10 23 13 20 18 25 23 20 26 23ZM18 14 22 18 18 22 14 18ZM8 15 11 18 8 21 5 18ZM28 15 31 18 28 21 25 18Z" fill="#141419"/></svg>`;
const external = (href, label, cls = "text") =>
  `<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${href}">${label}${i(ArrowUpRight, 15)}</a>`;
const video = () =>
  external(previewURL, i(CirclePlay, 18) + t("watch"), "watch");
const timeLabel = (stamp) =>
  new Intl.DateTimeFormat(lang, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(stamp);
const quoteLabel = (x) =>
  new Intl.NumberFormat(lang, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(x);
const moneyExact = (n) => {
  const [whole, frac] = formatUnits(n, 6).split(".");
  return (
    new Intl.NumberFormat(lang).format(BigInt(whole)) +
    (frac
      ? (new Intl.NumberFormat(lang)
          .formatToParts(1.1)
          .find((s) => s.type === "decimal")?.value || ".") + frac
      : "")
  );
};
const series = () => charts.slice(-samples);
function priceChart() {
  const points = series();
  if (points.length < 2)
    return `<div class="empty">${i(Activity)}${t("unavailable")}</div>`;
  const min = Math.min(...points.map((p) => p.price)),
    max = Math.max(...points.map((p) => p.price));
  const pad = Math.max((max - min) * 0.12, 0.01);
  const bottom = min - pad,
    top = max + pad,
    start = points[0].time,
    end = points.at(-1).time;
  const positions = points.map((p, j) => ({
    x:
      (end === start
        ? j / (points.length - 1)
        : (p.time - start) / (end - start)) * 100,
    y: ((top - p.price) / (top - bottom)) * 100,
  }));
  const data = positions
    .map(({ x, y }) => [x * 10, y * 2.7].join(","))
    .join(" ");
  const axis = Array.from(
    { length: 5 },
    (_, n) =>
      `<div class="tick" style="top:${n * 25}%"><span>${(top - ((top - bottom) * n) / 4).toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>`,
  ).join("");
  const labels = Array.from(
    { length: 5 },
    (_, n) => `<time>${timeLabel(start + ((end - start) * n) / 4)}</time>`,
  ).join("");
  return `<div class="plot" dir="ltr"><div class="plot-inner">
  ${axis}
  <svg viewBox="0 0 1000 270" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#21dc9f" stop-opacity=".28"/><stop offset="1" stop-color="#21dc9f" stop-opacity=".01"/></linearGradient></defs>
    <path d="M0 270 L${data} L1000 270 Z" fill="url(#area)"/>
    <polyline fill="none" points="${data}" stroke="#2de2ad" vector-effect="non-scaling-stroke" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
  <div id="guide" style="--xx:100%;--yy:${positions.at(-1).y}%"><span class="guide-spot"></span><output hidden id="quoteTip"></output></div>
  <input type="range" id="scrub" aria-label="${t("rounds")}" min="0" max="${points.length - 1}" value="${points.length - 1}" aria-valuetext="${quoteLabel(points.at(-1).price)} · ${date(end)}">
  <div class="dates">${labels}</div></div></div>`;
}
function plotControls() {
  const slider = $("#scrub");
  if (!slider) return;
  const chart = series(),
    guide = $("#guide"),
    tip = $("#quoteTip"),
    times = chart.map((c) => c.time),
    amounts = chart.map((c) => c.price);
  const lo = Math.min(...amounts),
    hi = Math.max(...amounts),
    pad = Math.max((hi - lo) * 0.12, 0.01);
  function draw(idx, hidden = false) {
    const entry = chart[idx],
      pos = (entry.time - times[0]) / (times.at(-1) - times[0] || 1);
    guide.style.setProperty("--xx", pos * 100 + "%");
    guide.style.setProperty(
      "--yy",
      (100 * (hi + pad - entry.price)) / (hi - lo + 2 * pad) + "%",
    );
    guide.classList.toggle("inspect", !hidden);
    tip.hidden = hidden;
    tip.style.left = `clamp(min(92px, 50%), ${pos * 100}%, max(50%, 100% - 92px))`;
    tip.textContent = quoteLabel(entry.price) + " · " + timeLabel(entry.time);
    slider.setAttribute("aria-valuetext", tip.textContent);
    slider.value = String(idx);
  }
  function inspectAt(e) {
    const box = slider.getBoundingClientRect(),
      f = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    const time = times[0] + (times.at(-1) - times[0]) * f;
    draw(
      times.reduce(
        (best, t, j) =>
          Math.abs(t - time) < Math.abs(times[best] - time) ? j : best,
        0,
      ),
    );
  }
  slider.onpointermove = inspectAt;
  slider.onpointerup = inspectAt;
  slider.oninput = () => draw(+slider.value);
  slider.onfocus = () => draw(+slider.value);
  slider.onblur = () => draw(chart.length - 1, true);
  slider.onpointerleave = () => {
    if (document.activeElement !== slider) draw(chart.length - 1, true);
  };
}
function diagram() {
  const group = (icon, key, fields) =>
    `<div><h2>${i(icon, 19)}${t(key)}</h2>${fields.map((label) => `<span>${i(key === "private" ? LockKeyhole : Eye, 15)}${label}</span>`).join("")}</div>`;
  return `<div class="diagram">${group(Radio, "public", V ? ["BNB / USD", t("address"), t("fresh")] : [t("market"), t("depth"), t("window"), t("stop") + " / " + t("take")])}${group(ShieldCheck, "private", (V ? ["line", "debt", "coll"] : ["threshold", "lots", "proceeds"]).map(t))}</div>`;
}
const reloadButton = () =>
  `<button type="button" data-do="refresh" title="${t("refresh")}" aria-label="${t("refresh")}" class="mini icon">${i(RefreshCw, 16)}</button>`;
function graph() {
  if (!V) return marketPanel();
  const q = current(),
    pts = series(),
    values = pts.map((p) => p.price);
  const delta = pts.length > 1 ? (q.price / pts[0].price - 1) * 100 : null;
  return `<section class="graph" aria-label="BNB / USD">
 <div class="split graph-head"><h2>${coin}<bdi>BNB <span>/ USD</span></bdi></h2>
 <div class="row">${
   charts.length > 1
     ? `<label class="round-switch"><span>${t("rounds")}</span><select aria-label="${t("rounds")}" id="samples">${[
         6, 12, 24,
       ]
         .filter((n) => n < charts.length)
         .concat([charts.length])
         .map(
           (n) =>
             `<option ${n === pts.length ? "selected" : ""} value="${n}">${n}</option>`,
         )
         .join("")}</select></label>`
     : ""
 }${reloadButton()}</div></div>
 ${
   !stale()
     ? `<div class="ticker"><bdi class="price">${quoteLabel(q.price)}</bdi>${delta !== null ? `<bdi class="delta ${delta < 0 ? "negative" : ""}">${i(delta < 0 ? TrendingDown : TrendingUp, 16)}${delta > 0 ? "+" : ""}${fmt(Number(delta.toFixed(2)))}%</bdi>` : ""}</div>
 <div class="quote-meta"><a target="_blank" rel="noreferrer" href="https://testnet.bscscan.com/address/0x2514895c72f50D8bd4B4F9b1110F0D6bD2c97526"><span class="chainlink"></span>Chainlink ${i(ArrowUpRight, 13)}</a><span>${t("fresh")} <time title="${date(q.time)}">${timeLabel(q.time)}</time></span></div>
 ${priceChart()}
 <div class="bottom-stats">${[
   [t("high"), quoteLabel(Math.max(...values))],
   [t("low"), quoteLabel(Math.min(...values))],
   [t("rounds"), fmt(values.length)],
 ]
   .map(([label, data]) => `<div>${label}<bdi>${data}</bdi></div>`)
   .join("")}</div>`
     : `<div class="unavailable" role="status">${i(ChartNoAxesCombined, 32)}<p>${loading ? t("refresh") + "…" : t("unavailable")}</p>${!loading ? btn("refresh", t("refresh")) : ""}</div>`
 }
 ${handle ? `<p>${t("coll")} · ${t("handle")} <code>${short(handle)}</code></p>` : ""}</section>`;
}
function marketPanel() {
  const q = current(),
    w = q?.window;
  const operatorActions = net?.addr
    ? `<div class="row help">${token ? btn("buy", t("buy"), "mini", stale() || w?.migrating) : ""}${inventory ? btn("balance", t("lots") + " · " + (privateAmount ?? t("decrypt")), "mini") : ""}${operator?.toLowerCase() === net.account.toLowerCase() ? btn("quote", t("publish"), "mini") : ""}</div>`
    : "";
  return `<div class="graph terminal">
 <section class="ghost-hero"><div class="artlayer" aria-hidden="true"><img width="1536" height="1024" src="./phantom.png" alt="" fetchpriority="high"></div><div class="hero-content"><bdi class="sponsor">${i(Crosshair, 17)} Four.meme / Stock Meme</bdi>
 <h1>${t("trade")}</h1><p>${t("native")}</p><div class="row hero-ctas">${video()}${btn("tab:1", i(Radar, 16) + t("risk"), "text")}</div></div></section>
 <section class="market-row">
 <div class="split"><h2>${i(CandlestickChart, 20)}${t("market")}</h2>${reloadButton()}</div>
 <div class="marketinfo"><div>${tokens.length ? `<select id="market" dir="ltr" aria-label="${t("market")}">${tokens.map((a) => `<option value="${a}" ${token === a ? "selected" : ""}>${a.slice(0, 8)}…${a.slice(-6)}</option>`).join("")}</select>` : `<span>${t("unused")}</span>`}<strong>${!stale() ? fmt(q.price) + " " + cash : token ? t("unavailable") : "—"}</strong></div>
 <div>${t("window")}<strong>${w ? (w.migrating ? t("pause") : w.epoch) : "—"}</strong></div>
 <div>${t("depth")}<strong>${w ? fmt(w.depth) : "—"}</strong></div></div>
 ${operatorActions}</section></div>`;
}
function form() {
  return `<section class="entry"><div class="split"><h2>${i(V ? ShieldCheck : ScanLine, 21)}${t(V ? "open" : "sell")}</h2><span class="fhe">${i(LockKeyhole, 12)} FHE</span></div>
 <form id="order">
 ${V ? input("c", "coll", cash) : `<div class="switch">${btn("stop", i(TrendingDown) + t("stop"), stop ? "active" : "")}${btn("take", i(TrendingUp) + t("take"), stop ? "" : "active")}</div>`}
 ${input("n", V ? "debt" : "lots", V ? cash : "", V ? "0.000001" : "1")}
 ${input("p", V ? "line" : "threshold", V ? "USD" : cash)}
 <div class="math"><div class="split"><span>${V ? "LTV" : t("slice")}</span><strong dir="ltr">${V ? '<span id="ratio">—</span> / 50%' : '1% <span dir="auto">' + t("depth") + "</span>"}</strong></div>
 ${V ? '<div class="gauge"><div id="fill"></div></div>' : ""}
 <div class="split"><span>${t(V ? "limit" : "value")}</span><output id="cost" aria-live="polite">—</output></div>
 <div id="invalid" role="alert" hidden>${t("excess")}</div></div>
 <button type="submit" class="primary wide">${i(V ? Calculator : ScanLine, 18)}${t(V ? "reviewA" : "reviewB")}${i(ArrowRight, 17)}</button>
 <div class="hint">${i(LockKeyhole, 12)}${t("local")}</div></form></section>`;
}
function updateMath() {
  const read = (key, integer = false) => {
    const e = $("#" + key);
    if (!e || !e.validity.valid || !/^\d+(\.\d{1,6})?$/.test(e.value))
      return null;
    return integer ? BigInt(e.value.split(".")[0]) : parseUnits(e.value, 6);
  };
  if (!$("#cost")) return;
  const c = read("c"),
    n = read("n", !V),
    p = read("p");
  if (V) {
    const ratio = c && n ? Number((n * 10000n) / c) / 100 : null;
    const exceeded = Boolean(c && n && 2n * n > c);
    $("#invalid").hidden = !exceeded;
    $("#n").setAttribute("aria-invalid", String(exceeded));
    $("#ratio").textContent = ratio === null ? "—" : fmt(ratio) + "%";
    $("#fill").style.transform =
      "scaleX(" + Math.min((ratio || 0) / 50, 1) + ")";
    $(".math").classList.toggle("exceeded", exceeded);
  }
  const result = V ? (c ? c / 2n : null) : n && p ? n * p : null;
  $("#cost").textContent =
    result === null ? "—" : moneyExact(result) + " " + cash;
}
function orderPreview() {
  const n = num("n", !V),
    line = num("p"),
    c = V ? num("c") : null;
  if (V && n * 2n > c) {
    $("#n").focus();
    updateMath();
    return;
  }
  const entries = V
    ? [
        [t("coll"), moneyExact(c) + " " + cash],
        [t("debt"), moneyExact(n) + " " + cash],
        [t("line"), moneyExact(line) + " USD"],
        [t("netReturn"), moneyExact(c - n) + " " + cash],
      ]
    : [
        [t(stop ? "stop" : "take"), moneyExact(line) + " " + cash],
        [t("lots"), fmt(n)],
        [t("value"), moneyExact(n * line) + " " + cash],
        [
          t("slice"),
          current()?.window && !stale()
            ? fmt(
                current().window.migrating ? 0n : current().window.depth / 100n,
              )
            : "1% " + t("depth"),
        ],
      ];
  show(
    t(V ? "reviewA" : "reviewB"),
    `<p class="status">${i(Calculator)}${t("calc")}</p><dl>${entries.map(([k, v]) => `<div><dt>${k}</dt><dd><bdi>${v}</bdi></dd></div>`).join("")}</dl>
 <p>${t("draft")}</p><p>${t(V ? "credit" : "native")}</p>
 ${net?.addr ? btn("open", i(LockKeyhole) + t("encrypt"), "wide primary", stale()) : btn("exit", t("dismiss"), "wide")}
 ${net && !net.addr ? btn("wallet", t("setup"), "wide") : ""}`,
  );
}
function walletWarning(next) {
  show(
    t("review"),
    `<div class="safety"><div>${i(ShieldAlert, 23)}MetaMask</div><p>${t("alert")}</p><p>${t("walletInfo")}</p></div>
 <p>${t("warning")}</p>${external(originalIssue, "MetaMask #325066")}${btn("exit", t("safe"), "wide primary")}${btn(next, t(next === "requestWallet" ? "connect" : "reviewAccount"), "wide secondary")}`,
  );
}
function lockedEmpty(icon) {
  return `<div class="empty"><span class="safeGlyph">${i(icon, 23)}</span><div><strong>${t(net?.addr ? "empty" : net ? "setup" : "closed")}</strong>${net?.addr ? "" : "<p>" + t("emptyPrivate") + "</p>"}</div>${btn("privacy", t("risk") + i(ArrowUpRight, 15), "text")}</div>`;
}

function records() {
  const data = list();
  return `<section class="records table"><div class="split"><h2>${i(Layers)}${t(V ? "positions" : "orders")}${net?.addr ? `<span class="count">${data.length}</span>` : ""}</h2>${btn("refresh", i(RefreshCw, 14) + t("refresh"), "text")}</div>
 ${
   !data.length
     ? lockedEmpty(LockKeyhole)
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
  return `<div class="columns"><section><h2>${i(ShieldCheck)}${t("access")}</h2>${
    rows.length
      ? `<label>${t("positions")}<select id="choose" dir="ltr">${rows.map((r) => `<option ${r === view() ? "selected" : ""} value="${r.id}">${r.id}</option>`).join("")}</select></label>
 <label>${t("reader")}<input id="reader" name="reader" autocomplete="off" spellcheck="false" dir="ltr"></label>${btn("bit", t("bit"), "wide primary")}${btn("full", t("full"), "wide")}`
      : lockedEmpty(ShieldCheck)
  }</section><section><h2>${i(LockKeyhole)}${t("handle")}</h2><textarea id="handles" name="handles" autocomplete="off" spellcheck="false" dir="ltr" aria-label="${t("handle")}"></textarea>${btn("read", t("decrypt"), "wide", !net?.addr)}<p id="answer"></p></section></div>`;
}
function receipts() {
  return `<section class="events"><h2>${i(Activity)}${t("receipts")}</h2>${net?.log.length ? net.log.map((l) => `<div class="block"><a href="https://testnet.bscscan.com/tx/${l.hash}" target="_blank" rel="noreferrer">${short(l.hash)} ↗</a> · <bdi>${l.name} · ${l.gas} gas · ${l.events} ${l.mark ? units(l.mark) : ""}</bdi></div>`).join("") : lockedEmpty(ReceiptText)}</section>`;
}
function guilloche() {
  return `<svg class="engraving" aria-hidden="true" viewBox="0 0 960 176" preserveAspectRatio="none">
 <defs><linearGradient id="mint" x1="0" x2="1"><stop stop-color="#10b981" stop-opacity="0"/><stop offset=".35" stop-color="#10b981" stop-opacity=".55"/><stop offset=".58" stop-color="#49e5cc"/><stop offset=".86" stop-color="#38bdf8" stop-opacity=".25"/><stop offset="1" stop-color="#10b981" stop-opacity="0"/></linearGradient></defs>
 <g fill="none" stroke="url(#mint)" stroke-width=".85">${Array.from({ length: 48 }, (_, j) => `<path d="M0 ${150 - j * 1.5} C180 ${172 - j * 4} 275 ${-145 + j * 9} 467 ${97 + j * 0.9} S795 ${-103 + j * 9} 960 ${76 + j * 1.6}"/>`).join("")}</g></svg>`;
}
function render() {
  const saved = Object.fromEntries(
    ["c", "n", "p"].map((id) => [id, $("#" + id)?.value]),
  );
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  const nav = V
    ? ["vault", "access", "receipts"]
    : ["trade", "risk", "receipts"];
  const icons = V
    ? [LayoutDashboard, Fingerprint, ReceiptText]
    : [CandlestickChart, Radar, ReceiptText];
  const heading = `<div class="heading split">${V ? guilloche() : ""}<div><h1 tabindex="-1">${t(nav[page])}</h1>${V && !page ? `<p>${t("credit")}</p>` : ""}</div>${video()}</div>`;
  const shortLang =
    { "zh-Hans": "简中", "zh-Hant": "繁中" }[lang] || lang.toUpperCase();
  $("#app").innerHTML = `<a class="skip" href="#content">${t("skip")}</a>
 <header><div class="wrap bar">
 <a class="brand" href="./" dir="ltr"><img src="./${logo}-logo.svg" width="42" height="42" alt="">${name}</a>
 <nav>${nav.map((k, n) => `<button data-do="tab:${n}" type="button" ${n === page ? 'class="current" aria-current="page"' : ""}>${i(icons[n], 16)}${t(k)}</button>`).join("")}</nav>
 <div class="right"><span class="network" dir="ltr">${coin} BSC Testnet <span>97</span></span>
 <label class="locale">${i(Globe, 16)}${shortLang}${i(ChevronDown, 12)}<select id="lang" aria-label="Language" dir="ltr">${languages.map((l) => `<option value="${l}" lang="${l}" ${l === lang ? "selected" : ""}>${locales[l].lang}</option>`).join("")}</select></label>
 ${btn("wallet", i(Wallet, 16) + (net ? short(net.account) : t("connect")), "wallet")}</div></div></header>
 <aside class="notice"><div class="wrap">${i(ShieldAlert, 16)}<span>${t("alert")}</span>${external(originalIssue, t("review"))}</div></aside>
 <main class="wrap" tabindex="-1" id="content">
 ${V || page ? heading : ""}
 ${page === 0 ? `<div class="mainGrid">${graph()}${form()}</div>${records()}` : page === 1 ? (V ? audit() : `<section class="boundaries"><h2>${i(Radar, 20)}${t("risk")}</h2>${diagram()}<p>${t("native")}</p></section>${records()}`) : (net?.log.length ? receipts() : "") + proofPanel(t)}
 <footer><span class="bsc-mobile">${coin} BSC Testnet 97</span><span>${i(ShieldCheck)} Zama FHE / ERC-7984</span>${net?.addr ? addr(net.addr) : ""}<span class="footnote">${t("warning")}</span><div class="row">${btn("privacy", t("risk"), "text")}${external("https://github.com/xkoo115/" + project, "GitHub")}${net ? btn("leave", t("disconnect"), "text") : ""}</div></footer></main>`;
  if (page === 2) void refreshProof();
  if (!page) {
    for (const [id, value] of Object.entries(saved))
      if (value && $("#" + id)) $("#" + id).value = value;
    updateMath();
    plotControls();
    for (const el of document.querySelectorAll(".switch button"))
      el.setAttribute("aria-pressed", String(el.classList.contains("active")));
    if (V && $("#n")) $("#n").setAttribute("aria-describedby", "invalid");
  }
}
function changePage(n) {
  close();
  page = n;
  render();
  $("#content").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
window.addEventListener("popstate", () =>
  changePage(Math.max(0, historyKeys.indexOf(location.hash.slice(1)))),
);
function drawGraph() {
  if (page) return;
  const g = $(".graph");
  if (g) {
    g.outerHTML = graph();
    plotControls();
    updateMath();
  }
}

async function publicQuotes() {
  tokens = await publicAdapter.feed("markets");
  if (!tokens.includes(token)) token = tokens[0];
  return quotes(publicAdapter, token);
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
  charts = await (net?.addr ? quotes(net, token) : publicQuotes()).catch(
    () => [],
  );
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
    <p class="caution">${t("alert")}</p><p>${t("checkAccount")}</p>${btn("reviewAccount", t("reviewAccount"), "wide")}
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
  const v = integer ? BigInt(el.value.split(".")[0]) : parseUnits(el.value, 6);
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
  if (a === "chainRefresh") return refreshProof();
  if (a === "exit") return close();
  if (a === "leave") return location.reload();
  if (a === "tab") {
    if (page !== +j) history.pushState(null, "", "#" + historyKeys[+j]);
    return changePage(+j);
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
    for (const el of document.querySelectorAll(".switch button")) {
      el.classList.toggle("active", el.dataset.do === a);
      el.setAttribute("aria-pressed", String(el.dataset.do === a));
    }
    return;
  }
  if (a === "share") {
    selected = r.id;
    history.pushState(null, "", "#" + historyKeys[1]);
    return changePage(1);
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
      `<label>${t("address")}<input dir="ltr" name="asset" autocomplete="off" spellcheck="false" id="asset"></label>${input("mark", "threshold", cash)}${input("depth", "depth", "", "1")}<label class="check"><input type="checkbox" id="migrate"> ${t("pause")}</label>${btn("publish", t("publish"), "primary wide")}`,
    );
  if (a === "buy")
    return show(
      t("buy"),
      `<p>${t("native")}</p><p>${addr(token)} · ${fmt(current().price)} ${cash}</p>${input("lots", "lots", "", "1")}${btn("acquire", t("encrypt"), "primary wide")}`,
    );
  busy = true;
  document.body.classList.add("busy");
  try {
    if (a === "preview") return orderPreview();
    if (a === "wallet" && !net) return walletWarning("requestWallet");
    if (a === "reviewAccount") return walletWarning("requestPermission");
    if (a === "wallet" || a === "requestWallet") {
      if (!net) {
        if (!window.ethereum) throw Error("wallet");
        const { connect } = await import("./network.js");
        net = await connect(notify);
        $("#notice").hidden = true;
        await sync();
      }
      return setup();
    }
    if (a === "refresh") {
      const button = document.activeElement;
      button?.setAttribute("aria-busy", "true");
      try {
        await sync();
      } finally {
        button?.removeAttribute("aria-busy");
      }
      return;
    }
    if (!net) return;
    if (a === "requestPermission") {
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
    if (a === "return" && confirm(t(V ? "close" : "cancel") + "?"))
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
  act("preview");
};
document.addEventListener("input", (e) => {
  if (e.target.closest("#order")) updateMath();
});
document.onchange = (e) => {
  if (e.target.id === "samples") {
    samples = Number(e.target.value);
    drawGraph();
    $("#samples")?.focus({ preventScroll: true });
  }
  if (e.target.id === "lang") {
    lang = e.target.value;
    localStorage.setItem("language", lang);
    render();
    $("#lang").focus({ preventScroll: true });
  }
  if (e.target.id === "choose") selected = e.target.value;
  if (e.target.id === "market") {
    token = e.target.value;
    charts = [];
    act("refresh");
  }
};
render();
publicQuotes()
  .then((q) => {
    if (net) return;
    charts = q;
    loading = false;
    drawGraph();
  })
  .catch(() => {
    loading = false;
    drawGraph();
  });
