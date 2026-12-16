let state = null;
let sharedMemories = [];
let selectedId = null;
let filterText = "";
let statusFilter = "all";

const fmt = (n) => "₹" + Number(n).toLocaleString("en-IN");
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const memoryOn = () => $("memoryToggle").checked;
let sortMode = "risk";
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function fmtDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return isNaN(d) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function toast(msg, type = "success", action = null) {
  const wrap = $("toastWrap");
  if (!wrap) return;
  const el = document.createElement("div");
  el.className = "toast " + type;
  el.appendChild(document.createTextNode(msg));
  if (action) {
    const btn = document.createElement("button");
    btn.className = "toast-action";
    btn.textContent = action.label;
    btn.addEventListener("click", async () => { el.remove(); await action.fn(); });
    el.appendChild(btn);
  }
  wrap.appendChild(el);
  setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 320); }, 3400);
}
function animateCount(el, to, formatter) {
  if (!el) return;
  const start = performance.now(), dur = 650;
  const step = (t) => {
    const p = Math.min(1, (t - start) / dur);
    el.textContent = formatter(Math.round(to * (1 - Math.pow(1 - p, 3))));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function scoreRing(score, level) {
  const color = { red: "#d92d20", amber: "#e8860a", green: "#12995a", insufficient: "#98a2b3" }[level] || "#98a2b3";
  const c = 2 * Math.PI * 30;
  const filled = Math.round((score / 100) * c);
  return `<div class="score-ring" title="Risk score ${score}/100">
    <svg width="72" height="72" viewBox="0 0 72 72">
      <circle cx="36" cy="36" r="30" fill="none" stroke="var(--line)" stroke-width="7"/>
      <circle cx="36" cy="36" r="30" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${filled} ${c}"/>
    </svg>
    <div class="ring-num">${score}</div><div class="ring-lab">RISK SCORE</div>
  </div>`;
}
const PAGE_TITLES = { overview: "Overview", inbox: "AP Inbox", invoice: "Invoice Detail", vendors: "Vendors & Memory", memory: "Fraud Patterns" };

function levelLabel(level) {
  return { red: "HIGH RISK", amber: "VERIFY", green: "PASS", insufficient: "NO BASELINE" }[level] || level;
}
function vendorName(id) {
  const v = state && state.vendors.find((x) => x.id === id);
  return v ? v.name : id;
}
function greeting() {
  const h = new Date().getHours();
  const word = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  $("greetingTitle").textContent = `${word}, AP Team`;
}

/* ---------------- Routing (multi-page via hash) ---------------- */
function currentRoute() {
  const hash = (location.hash || "#/overview").replace(/^#\/?/, "");
  const [page, param] = hash.split("/");
  if (PAGE_TITLES[page]) return { page, param: param || null };
  return { page: "overview", param: null };
}
function navigate(page, param = null) {
  const target = "#/" + page + (param != null ? "/" + param : "");
  if (location.hash === target) applyRoute();
  else location.hash = target;
}
function goInvoice(id) { navigate("invoice", id); }
function applyRoute() {
  const { page, param } = currentRoute();
  document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
  const el = $("page-" + page);
  if (el) el.classList.add("active");
  document.querySelectorAll(".pill, .rail-btn[data-route]").forEach((n) => {
    const on = n.dataset.route === page;
    n.classList.toggle("active", on);
    if (on) n.setAttribute("aria-current", "page"); else n.removeAttribute("aria-current");
  });
  const pt = $("pageTitle");
  if (pt) pt.textContent = PAGE_TITLES[page] || "Overview";
  window.scrollTo({ top: 0 });
  if (page === "invoice" && state) {
    const id = param ? parseInt(param, 10) : selectedId;
    renderDetail(id);
  }
  if (page === "memory" && state) renderMemoryPage();
}
window.addEventListener("hashchange", applyRoute);

/* ---------------- Load ---------------- */
async function load() {
  let res;
  try {
    res = await fetch("/api/state");
    if (!res.ok) throw new Error("HTTP " + res.status);
  } catch (e) {
    toast("Could not reach the VendorLens API. Is the server running on port 8010?", "error");
    const banner = $("apiBanner");
    if (banner) banner.hidden = false;
    return;
  }
  state = await res.json();
  document.body.classList.add("loaded");
  const banner = $("apiBanner");
  if (banner) banner.hidden = true;
  const upd = $("updatedAt");
  if (upd) upd.textContent = `Last updated ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}.`;
  $("modeBadge").textContent = state.memory_mode === "hindsight" ? "Hindsight ● live" : "local fallback";
  $("modeBadge").className = "badge " + (state.memory_mode === "hindsight" ? "green" : "neutral");

  const flagged = state.invoices.filter((i) => ["red", "amber"].includes(i.evaluation.level));
  const fb = $("inboxBadge");
  fb.style.display = flagged.length ? "" : "none";
  fb.textContent = flagged.length;
  const sb = $("sharedBadge");
  sb.style.display = state.shared_fraud_active ? "" : "none";
  if (selectedId == null && state.invoices.length) {
    const worst = [...state.invoices].sort((a, b) => b.evaluation.score - a.evaluation.score)[0];
    selectedId = worst.id;
  }
  const sel = state.invoices.find((i) => i.id === selectedId);
  const ib = $("invoiceBadge");
  ib.style.display = sel ? "" : "none";
  if (sel) ib.textContent = sel.invoice_number;

  try {
    const sm = await (await fetch("/api/memory/shared")).json();
    sharedMemories = sm.memories || [];
  } catch (e) { sharedMemories = []; }

  renderOverview();
  renderInvoices();
  renderVendorsPage();
  applyRoute();
}

/* ---------------- Overview ---------------- */
function renderOverview() {
  const invs = state.invoices;
  const flagged = invs.filter((i) => ["red", "amber"].includes(i.evaluation.level));
  const high = invs.filter((i) => i.evaluation.level === "red");
  const verify = invs.filter((i) => i.evaluation.level === "amber");
  const pass = invs.filter((i) => i.evaluation.level === "green");
  const noBase = invs.filter((i) => i.evaluation.level === "insufficient");
  const memories = state.vendors.reduce((s, v) => s + (v.memories ? v.memories.length : 0), 0);
  const learned = state.vendors.filter((v) => v.baseline).length;
  const historyTotal = state.vendors.reduce((s, v) => s + (v.history_count || 0), 0);

  animateCount($("statAtRisk"), flagged.reduce((s, i) => s + i.amount, 0), fmt);
  $("statAtRiskSub").innerHTML = flagged.length
    ? `<div class="flagged-line">▲ ${flagged.length} invoice${flagged.length === 1 ? "" : "s"} flagged <span>of ${invs.length} in inbox</span></div>`
    : `<div class="flagged-line ok">All clear — nothing flagged</div>`;
  animateCount($("statHigh"), high.length, (n) => n);
  $("statHighSub").innerHTML = high.length ? `<b>${fmt(high.reduce((s, i) => s + i.amount, 0))}</b> held for verification` : "Nothing high-risk";
  animateCount($("statVerify"), verify.length, (n) => n);
  $("statVerifySub").innerHTML = verify.length ? `${fmt(verify.reduce((s, i) => s + i.amount, 0))} needs a second look` : "Nothing awaiting verify";
  animateCount($("statPass"), pass.length, (n) => n);
  $("statPassSub").innerHTML = `${noBase.length} new vendor${noBase.length === 1 ? "" : "s"} without baseline`;
  animateCount($("statMemories"), memories, (n) => n);
  $("statMemoriesSub").innerHTML = `across ${state.vendors.length} vendor banks`;

  const pct = state.vendors.length ? Math.round((learned / state.vendors.length) * 100) : 0;
  $("coverageBar").style.width = pct + "%";
  $("coverageText").textContent = `${learned} of ${state.vendors.length} vendors learned · ${historyTotal} history invoices`;
  $("coveragePct").textContent = pct + "%";

  renderChart();
  renderWalletTiles();
  renderOverviewTable();
  $("overviewVendors").innerHTML = state.vendors.slice(0, 2).map((v, i) => miniBankHtml(v, i)).join("");
}

function fmtCompact(n) {
  if (n >= 100000) return "₹" + (Math.round(n / 10000) / 10) + "L";
  if (n >= 1000) return "₹" + Math.round(n / 1000) + "k";
  return "₹" + Math.round(n);
}

function renderWalletTiles() {
  $("walletCount").textContent = `Total ${state.vendors.length} vendors`;
  $("walletTiles").innerHTML = state.vendors.slice(0, 3).map((v) => `
    <div class="wallet-tile">
      <div class="w-name">${esc(v.name)}</div>
      <div class="w-amt">${v.baseline ? fmt(v.baseline.median_amount) : "—"}</div>
      <div class="w-stat ${v.baseline ? "" : "off"}">${v.baseline ? "Active" : "No baseline"}</div>
    </div>`).join("");
}

function miniBankHtml(v, idx) {
  const b = v.baseline;
  return `<div class="mini-bank ${idx === 0 ? "black" : "orange"}">
    <span class="status-pill ${b ? "" : "off"}">${b ? "● Active" : "No baseline"}</span>
    <div class="mb-name">${esc(v.name)}</div>
    <div class="mb-bank">${b ? esc(b.modal_bank) : "No bank yet"}</div>
    <div class="mb-sub">${b ? `Median ${fmt(b.median_amount)} · ${esc(b.modal_approver)}` : "Awaiting first history"}</div>
  </div>`;
}

function renderOverviewTable() {
  if (!state) return;
  const q = filterText.trim().toLowerCase();
  const rows = [...state.invoices]
    .filter((inv) => !q || `${inv.invoice_number} ${vendorName(inv.vendor_id)} ${inv.approver}`.toLowerCase().includes(q))
    .sort((a, b) => b.evaluation.score - a.evaluation.score);
  $("overviewInvoices").innerHTML = rows.map((inv) => {
    const ev = inv.evaluation;
    return `<tr class="inv-row ${inv.id === selectedId ? "selected" : ""}" onclick="goInvoice(${inv.id})">
      <td><input type="checkbox" ${inv.id === selectedId ? "checked" : ""} onclick="event.stopPropagation();goInvoice(${inv.id})"></td>
      <td><span class="inv-num">${esc(inv.invoice_number)}</span></td>
      <td>${esc(vendorName(inv.vendor_id))}<div class="inv-meta">${esc(inv.approver)}</div></td>
      <td class="amount">${fmt(inv.amount)}</td>
      <td><span class="status ${ev.level}"><span class="sdot"></span>${levelLabel(ev.level)}</span></td>
      <td style="white-space:nowrap" title="${esc(inv.date)}">${fmtDate(inv.date)}</td>
      <td class="row-arrow">···</td>
    </tr>`;
  }).join("") || `<tr><td colspan="7" class="muted-sm" style="padding:18px 10px">No invoices match “${esc(filterText)}”.</td></tr>`;
}

function renderChart() {
  const perVendor = state.vendors.map((v) => {
    const invs = state.invoices.filter((i) => i.vendor_id === v.id);
    const flaggedAmt = invs.filter((i) => ["red", "amber"].includes(i.evaluation.level)).reduce((s, i) => s + i.amount, 0);
    const clearAmt = invs.filter((i) => !["red", "amber"].includes(i.evaluation.level)).reduce((s, i) => s + i.amount, 0);
    return { name: v.name.split(" ")[0], flaggedAmt, clearAmt, total: flaggedAmt + clearAmt };
  }).filter((d) => d.total > 0);
  const max = Math.max(...perVendor.map((d) => d.total), 1);
  const axisEl = $("chartAxis");
  if (axisEl) axisEl.innerHTML = [1, 0.75, 0.5, 0.25, 0].map((f) => `<span>${fmtCompact(max * f)}</span>`).join("");
  $("riskChart").innerHTML = perVendor.map((d) => {
    const flagPct = Math.round((d.flaggedAmt / max) * 100);
    const clearPct = Math.round((d.clearAmt / max) * 100);
    const flagSeg = d.flaggedAmt > 0 ? `<div class="bar-seg flag ${d.clearAmt === 0 ? "only" : ""}" style="height:${flagPct}%"></div>` : "";
    const clearSeg = d.clearAmt > 0 ? `<div class="bar-seg clear ${d.flaggedAmt === 0 ? "only" : ""}" style="height:${clearPct}%"></div>` : "";
    return `<div class="bar-col">
      <div class="bar-amt" style="color:${d.flaggedAmt ? "var(--orange2)" : "var(--muted)"}">${d.flaggedAmt ? fmt(d.flaggedAmt) : ""}</div>
      <div class="bar-stack">${flagSeg}${clearSeg}</div>
      <div class="bar-label">${esc(d.name)}</div>
    </div>`;
  }).join("") || `<p class="muted-sm">No inbox invoices to chart.</p>`;
}

function bankCardHtml(v, idx) {
  const styles = ["black", "orange", "", ""];
  const b = v.baseline;
  const disp = Object.entries(v.dispositions || {})
    .map(([k, c]) => `<span class="badge ${k === "fraud_confirmed" ? "red" : k === "genuine_exception" ? "green" : "amber"}">${esc(k)}: ${c}</span>`)
    .join(" ");
  const body = b
    ? `<dl class="kv">
         <dt>Bank</dt><dd>${esc(b.modal_bank)}</dd>
         <dt>Approver</dt><dd>${esc(b.modal_approver)}</dd>
         <dt>Median</dt><dd>${fmt(b.median_amount)}</dd>
         <dt>History</dt><dd>${b.count} invoices</dd>
       </dl>`
    : `<p class="muted-sm">Cold start — no invoice history yet. VendorLens cannot judge normality for this vendor.</p>`;
  return `<div class="bank-card ${styles[idx % styles.length]}">
    <div class="bank-top"><h4>${esc(v.name)}</h4><span class="status-pill ${b ? "" : "off"}">${b ? "● Active" : "No baseline"}</span></div>
    <div class="cat">${esc(v.category)} · ${esc(v.terms)}</div>
    ${body}
    ${disp ? `<div class="disp-row">${disp}</div>` : ""}
  </div>`;
}

/* ---------------- Inbox page ---------------- */
function setStatusFilter(f) {
  statusFilter = f;
  document.querySelectorAll("#statusFilters .fpill").forEach((p) => p.classList.toggle("active", p.dataset.filter === f));
  renderInvoices();
}
function renderInvoices() {
  if (!state) return;
  const counts = { all: state.invoices.length, red: 0, amber: 0, green: 0, insufficient: 0 };
  state.invoices.forEach((i) => { if (counts[i.evaluation.level] != null) counts[i.evaluation.level]++; });
  $("fcAll").textContent = counts.all; $("fcRed").textContent = counts.red;
  $("fcAmber").textContent = counts.amber; $("fcGreen").textContent = counts.green; $("fcIns").textContent = counts.insufficient;

  const q = filterText.trim().toLowerCase();
  const rows = state.invoices.filter((inv) => {
    if (statusFilter !== "all" && inv.evaluation.level !== statusFilter) return false;
    if (!q) return true;
    return `${inv.invoice_number} ${vendorName(inv.vendor_id)} ${inv.approver} ${inv.weekday}`.toLowerCase().includes(q);
  }).sort((a, b) => sortMode === "amount" ? b.amount - a.amount
    : sortMode === "date" ? (a.date < b.date ? 1 : -1)
    : b.evaluation.score - a.evaluation.score);
  $("inboxSub").textContent = rows.length === state.invoices.length
    ? "Every invoice, judged against its vendor\u2019s memory. Click a row for the evidence."
    : `Showing ${rows.length} of ${state.invoices.length} invoices.`;
  $("invoices").innerHTML = rows.map((inv) => {
    const ev = inv.evaluation;
    const dispBadge = inv.disposition
      ? ` <span class="badge ${inv.disposition === "fraud_confirmed" ? "red" : inv.disposition === "genuine_exception" ? "green" : "amber"}">${esc(inv.disposition)}</span>` : "";
    return `<tr class="inv-row ${inv.id === selectedId ? "selected" : ""}" onclick="goInvoice(${inv.id})">
      <td><input type="checkbox" ${inv.id === selectedId ? "checked" : ""} onclick="event.stopPropagation();goInvoice(${inv.id})"></td>
      <td><span class="inv-num">${esc(inv.invoice_number)}</span><div class="inv-meta">score ${ev.score}/100 · ${esc(inv.weekday)}</div></td>
      <td>${esc(vendorName(inv.vendor_id))}<div class="inv-meta">${esc(inv.approver)}</div></td>
      <td class="amount">${fmt(inv.amount)}</td>
      <td><span class="status ${ev.level}"><span class="sdot"></span>${levelLabel(ev.level)}</span>${dispBadge}</td>
      <td style="white-space:nowrap" title="${esc(inv.date)}">${fmtDate(inv.date)}</td>
      <td class="row-arrow">›</td>
    </tr>`;
  }).join("") || `<tr><td colspan="7" class="muted-sm" style="padding:18px 10px">No invoices match the current filter.</td></tr>`;
}
function viewVendorInvoices(name) {
  filterText = name;
  const si = $("searchInput"), ts = $("topSearch");
  if (si) si.value = name;
  if (ts) ts.value = name;
  setStatusFilter("all");
  navigate("inbox");
}

/* ---------------- Invoice Detail page ---------------- */
function flagsHtml(inv) {
  if (!memoryOn()) {
    return `<div class="generic-box"><b>Memory OFF — agent sees this invoice in isolation.</b><br>
      “Invoice appears valid. GST number matches the vendor record and the format is correct.”<br>
      <span class="muted-sm">Turn Hindsight Memory ON (sidebar) to see what the agent remembers about this vendor.</span></div>`;
  }
  const ev = inv.evaluation;
  if (ev.level === "insufficient") {
    return ev.flags.map((f) => `<div class="flag info"><b>${esc(f.title)}</b><p>${esc(f.evidence)}</p></div>`).join("");
  }
  if (!ev.flags.length) {
    return `<div class="pass-box"><b>No anomalies.</b> Amount, billing day, bank account, approver and terms all match this vendor&rsquo;s learned pattern (${inv.baseline ? inv.baseline.count : 0} past invoices).</div>`;
  }
  return ev.flags.map((f) => `<div class="flag ${f.severity === "warning" ? "warning" : f.severity === "info" ? "info" : ""}">
    <b>${esc(f.title)}</b><p>${esc(f.evidence)}</p></div>`).join("");
}

function baselineBoxHtml(inv) {
  const b = inv.baseline;
  if (!b) return `<div class="baseline-box"><h4 style="margin-top:0">Learned baseline</h4><p class="muted-sm">No baseline yet — this vendor has ${0} history invoices on record. VendorLens refuses to guess.</p></div>`;
  return `<div class="baseline-box">
    <h4 style="margin-top:0">Learned baseline — ${esc(vendorName(inv.vendor_id))}</h4>
    <dl class="kv detail-kv" style="margin-top:0">
      <dt>History</dt><dd>${b.count} invoices</dd>
      <dt>Median amount</dt><dd>${fmt(b.median_amount)}</dd>
      <dt>Usual range</dt><dd>${fmt(b.min_amount)} – ${fmt(b.max_amount)}</dd>
      <dt>Usual bank</dt><dd>${esc(b.modal_bank)}</dd>
      <dt>Usual approver</dt><dd>${esc(b.modal_approver)}</dd>
      <dt>Usual terms</dt><dd>${esc(b.modal_terms)}</dd>
      <dt>Total spend learned</dt><dd>${b.total_spend != null ? fmt(b.total_spend) : "—"}</dd>
    </dl>
  </div>`;
}

function renderDetail(preferredId) {
  if (!state) return;
  const inv = state.invoices.find((i) => i.id === preferredId) || state.invoices.find((i) => i.id === selectedId) || state.invoices[0];
  if (!inv) { $("detail").innerHTML = `<p class="muted-sm">No invoices available.</p>`; return; }
  selectedId = inv.id;
  const ib = $("invoiceBadge");
  ib.style.display = ""; ib.textContent = inv.invoice_number;

  $("invoiceSwitcher").innerHTML = state.invoices.map((i) =>
    `<button class="inv-chip ${i.id === inv.id ? "active" : ""}" onclick="goInvoice(${i.id})">${esc(i.invoice_number)}</button>`).join("");

  const vendor = state.vendors.find((v) => v.id === inv.vendor_id);
  const ev = inv.evaluation;
  $("detail").innerHTML = `
    <div class="card detail-card">
      <div class="detail-grid">
        <div>
          <div class="inv-head">
            <h3>${esc(inv.invoice_number)}</h3>
            <span style="display:flex;align-items:center;gap:14px">${scoreRing(ev.score, ev.level)}<span class="badge ${ev.level}">${levelLabel(ev.level)}</span></span>
          </div>
          <p class="muted-sm" style="margin-top:20px">${vendor ? esc(vendor.name) : esc(inv.vendor_id)} · ${fmtDate(inv.date)} (${esc(inv.weekday)})</p>
          <div class="amount" style="font-size:26px;margin-top:10px">${fmt(inv.amount)}</div>
          <dl class="kv detail-kv">
            <dt>Approver</dt><dd>${esc(inv.approver)}</dd>
            <dt>Bank account</dt><dd>${esc(inv.bank_account)}</dd>
            <dt>Terms</dt><dd>${esc(inv.terms || "-")}</dd>
            <dt>Status</dt><dd>${esc(inv.disposition || inv.status)}</dd>
          </dl>
          <p class="muted-sm"><b>Submitted note:</b> ${esc(inv.submitted_note || "-")}</p>
          <h4>Memory evidence</h4>
          ${flagsHtml(inv)}
          ${baselineBoxHtml(inv)}
        </div>
        <div class="detail-side">
          <h4 style="margin-top:0">Ask the agent</h4>
          <div class="ask-row">
            <input type="text" id="askInput" value="Why is this invoice suspicious? What should I do next?">
            <button class="btn primary" onclick="askAgent(${inv.id}, this)">Ask · memory ${memoryOn() ? "ON" : "OFF"}</button>
          </div>
          <div id="askAnswer" class="answer" style="display:none"></div>
          <h4>Record disposition — retained to memory</h4>
          <textarea id="dispNote" placeholder="e.g. Vendor confirmed by phone on known number: their email was hacked, bank never changed."></textarea>
          <div class="ask-row">
            <button class="btn danger" onclick="disposition(${inv.id},'fraud_confirmed')">Confirm fraud</button>
            <button class="btn ok" onclick="disposition(${inv.id},'genuine_exception')">Genuine exception</button>
            <button class="btn warn" onclick="disposition(${inv.id},'needs_verification')">Needs verification</button>
          </div>
          ${inv.disposition ? `<p class="muted-sm" style="margin-top:10px">Last disposition: <b>${esc(inv.disposition)}</b>${inv.disposition_note ? " — “" + esc(inv.disposition_note) + "”" : ""} · retained to Hindsight.</p>` : ""}
          ${vendor && vendor.memories && vendor.memories.length ? `<h4>Retained memories — ${esc(vendor.name)}</h4><ul class="memories">${vendor.memories.map((m) => `<li>${esc(m.content)}</li>`).join("")}</ul>` : ""}
          <h4>Jump to another invoice</h4>
          <div class="ask-row">
            <button class="btn ghost sm" onclick="navigate('vendors')">See all vendor memory →</button>
            <button class="btn ghost sm" onclick="navigate('memory')">See fraud patterns →</button>
          </div>
        </div>
      </div>
    </div>`;
}

async function askAgent(id, btn) {
  const q = $("askInput").value;
  const box = $("askAnswer");
  box.style.display = "block";
  box.textContent = "Thinking…";
  if (btn) btn.classList.add("loading");
  try {
    const res = await fetch(`/api/invoices/${id}/ask`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q, use_memory: memoryOn() }),
    });
    const data = await res.json();
    box.textContent = data.answer;
  } catch (e) {
    box.textContent = "The agent could not be reached. The evidence panel above is unaffected.";
    toast("Ask-the-agent failed — check the server is running.", "error");
  }
  if (btn) btn.classList.remove("loading");
}

async function disposition(id, decision) {
  const note = $("dispNote") ? $("dispNote").value : "";
  const res = await fetch(`/api/invoices/${id}/disposition`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision, note }),
  });
  const data = await res.json();
  if (data.ok) {
    toast(`Disposition retained to memory: ${decision.replace(/_/g, " ")}`);
    await load();
  } else {
    toast("Could not record that disposition.", "error");
  }
}

/* ---------------- Vendors page ---------------- */
function weekdayChartHtml(b) {
  const counts = WEEKDAYS.map((d) => b.weekday_counts[d] || 0);
  const max = Math.max(...counts, 1);
  return `<div class="wd-chart">${WEEKDAYS.map((d, i) => {
    const c = counts[i];
    const h = Math.max(4, Math.round((c / max) * 100));
    return `<div class="wd-col" title="${d}: ${c} past invoices">
      <div class="wd-count">${c}</div>
      <div class="wd-bar ${c === 0 ? "zero" : ""}" style="height:${h}%"></div>
      <div class="wd-lab">${d}</div>
    </div>`;
  }).join("")}</div>
  <p class="muted-sm">Billing rhythm learned from history · dashed = never billed that weekday</p>`;
}

function renderVendorsPage() {
  if (!state) return;
  $("vendorsGrid").innerHTML = state.vendors.map((v, idx) => {
    const b = v.baseline;
    const disp = Object.entries(v.dispositions || {})
      .map(([k, c]) => `<span class="badge ${k === "fraud_confirmed" ? "red" : k === "genuine_exception" ? "green" : "amber"}">${esc(k)}: ${c}</span>`)
      .join(" ");
    const body = b ? `
      <dl class="kv detail-kv">
        <dt>History</dt><dd>${b.count} invoices</dd>
        <dt>Median / P95</dt><dd>${fmt(b.median_amount)} / ${fmt(b.p95_amount)}</dd>
        <dt>Range</dt><dd>${fmt(b.min_amount)} – ${fmt(b.max_amount)}</dd>
        <dt>Total learned spend</dt><dd>${fmt(b.total_spend)}</dd>
      </dl>
      ${weekdayChartHtml(b)}
      <p class="muted-sm" style="margin-top:10px"><b>Usual approver:</b> ${esc(b.modal_approver)} · <b>Bank:</b> ${esc(b.modal_bank)} · <b>Terms:</b> ${esc(b.modal_terms)}</p>
      <p class="muted-sm"><b>All approvers:</b> ${Object.entries(b.approvers).map(([k, c]) => `${esc(k)} (${c})`).join(" · ")}</p>`
    : `<p class="muted-sm">Cold start — no invoice history yet. VendorLens cannot judge normality for this vendor and will say so.</p>`;
    return `<div class="card vendor-detail">
      <div class="bank-top"><h4>${esc(v.name)}</h4><span class="status-pill ${b ? "" : "off"}" style="${idx % 2 ? "" : ""}border:1px solid var(--line)">${b ? "● Baseline learned" : "No baseline"}</span></div>
      <p class="muted-sm">${esc(v.category)} · ${esc(v.terms)} · ${esc(v.gstin || "")}</p>
      ${body}
      ${disp ? `<div class="disp-row">${disp}</div>` : ""}
      <div class="vendor-actions">
        <button class="btn primary sm" onclick="viewVendorInvoices('${esc(v.name).replace(/'/g, "\\'")}')">View invoices</button>
        <button class="btn ghost sm" onclick="reflectVendor('${v.id}', this)">◈ Reflect memory (Hindsight)</button>
      </div>
      <div class="reflect-box" id="reflect-${v.id}" style="display:none"></div>
      ${v.memories && v.memories.length ? `<details class="mem-details"><summary>Retained memories (${v.memories.length})</summary><ul class="memories">${v.memories.map((m) => `<li>${esc(m.content)}</li>`).join("")}</ul></details>` : `<p class="muted-sm" style="margin-top:12px">No retained memories yet for this bank.</p>`}
    </div>`;
  }).join("");
}

async function reflectVendor(vendorId, btn) {
  const box = $("reflect-" + vendorId);
  box.style.display = "block";
  box.textContent = "Reflecting over this vendor\u2019s memory bank…";
  const old = btn.textContent;
  btn.textContent = "Reflecting…";
  btn.classList.add("loading");
  try {
    const data = await (await fetch(`/api/vendors/${vendorId}/profile`)).json();
    box.textContent = data.synthesis;
    toast("Memory reflection ready");
  } catch (e) {
    box.textContent = "Reflect failed — memory service unreachable. The deterministic baseline above is unaffected.";
    toast("Reflect failed — memory service unreachable.", "error");
  }
  btn.textContent = old;
  btn.classList.remove("loading");
}

/* ---------------- Fraud Patterns page ---------------- */
function renderMemoryPage() {
  if (!state) return;
  const active = state.shared_fraud_active;
  const ss = $("sharedState");
  ss.textContent = active ? "shared pattern ACTIVE" : "shared memory: " + ((sharedMemories || []).length) + " pattern(s) retained";
  ss.className = "badge " + (active ? "red" : "neutral");

  $("flowRow").innerHTML = `
    <div class="card flow-card"><h3>1 · Confirm fraud</h3><p>On <b>INV-8841</b>, record <b>Confirm fraud</b> with your out-of-band verification note. The disposition is retained to memory.</p></div>
    <div class="flow-arrow">→</div>
    <div class="card flow-card"><h3>2 · Pattern retained</h3><p>An anonymised summary goes to the shared <b>fraud-patterns-shared</b> bank: “bank-account change + urgency = high risk”.</p></div>
    <div class="flow-arrow">→</div>
    <div class="card flow-card"><h3>3 · Next vendor escalates</h3><p><b>CD-3120</b> (CloudDesk) jumps from VERIFY to <b>HIGH RISK</b> — the lesson transferred across vendors.</p></div>`;

  $("sharedList").innerHTML = (sharedMemories && sharedMemories.length)
    ? sharedMemories.map((m) => {
        const genuine = /genuine exception/i.test(m.content);
        return `<div class="shared-item ${genuine ? "genuine" : ""}">${esc(m.content)}<div class="muted-sm">bank: fraud-patterns-shared · ${esc(m.ts || "")}</div></div>`;
      }).join("")
    : `<p class="muted-sm">No shared patterns retained yet. Confirm a fraud on INV-8841 (Invoice Detail page) and the pattern will appear here — then watch CD-3120 escalate in the inbox.</p>`;

  const decided = state.invoices.filter((i) => i.disposition);
  const color = { fraud_confirmed: "red", genuine_exception: "green", needs_verification: "amber" };
  $("timelineList").innerHTML = decided.length ? `<div class="timeline">${decided.map((inv) => `
    <div class="tl-item ${color[inv.disposition] || ""}">
      <span class="tl-dot"></span>
      <div class="tl-head"><span class="badge ${color[inv.disposition] || "neutral"}">${esc(inv.disposition)}</span>
        <button class="tl-link" onclick="goInvoice(${inv.id})">${esc(inv.invoice_number)}</button>
        <span class="muted-sm">${fmt(inv.amount)} · ${esc(vendorName(inv.vendor_id))} · ${esc(inv.date)}</span></div>
      <div class="tl-body">${inv.disposition_note ? "“" + esc(inv.disposition_note) + "”<br>" : ""}Flags at review: ${esc((inv.evaluation.flags || []).map((f) => f.title).join("; ") || "none")}</div>
    </div>`).join("")}</div>`
    : `<p class="muted-sm">No dispositions recorded yet. The timeline fills here as the team reviews invoices — reset restores the seeded state.</p>`;
}

/* ---------------- Global controls ---------------- */
function worstInvoice() {
  return state ? [...state.invoices].sort((a, b) => b.evaluation.score - a.evaluation.score)[0] : null;
}
$("memoryToggle").addEventListener("change", () => {
  if (state) renderDetail(selectedId);
  toast(memoryOn() ? "Memory ON — the agent now recalls vendor history" : "Memory OFF — agent is judging in isolation", memoryOn() ? "success" : "warn");
});

/* Reset with confirmation modal */
let resetResolver = null;
function confirmReset() {
  return new Promise((resolve) => { resetResolver = resolve; $("confirmModal").hidden = false; $("confirmYes").focus(); });
}
function closeConfirm(val) {
  $("confirmModal").hidden = true;
  if (resetResolver) { resetResolver(val); resetResolver = null; }
}
$("confirmNo").addEventListener("click", () => closeConfirm(false));
$("confirmYes").addEventListener("click", () => closeConfirm(true));
$("confirmModal").addEventListener("click", (e) => { if (e.target === $("confirmModal")) closeConfirm(false); });
$("resetBtn").addEventListener("click", async () => {
  if (!(await confirmReset())) return;
  await fetch("/api/reset", { method: "POST" });
  selectedId = null;
  await load();
  toast("Demo reset — seeded inbox, history and memories restored");
});

/* Search: inbox box + top-bar box stay in sync */
function setFilter(v, sourceEl) {
  filterText = v;
  if ($("searchInput") && sourceEl !== $("searchInput")) $("searchInput").value = v;
  if ($("topSearch") && sourceEl !== $("topSearch")) $("topSearch").value = v;
  if ($("ovSearch") && sourceEl !== $("ovSearch")) $("ovSearch").value = v;
  if (state) { renderInvoices(); renderOverviewTable(); }
}
$("searchInput").addEventListener("input", (e) => setFilter(e.target.value, e.target));
$("ovSearch").addEventListener("input", (e) => setFilter(e.target.value, e.target));
$("topSearch").addEventListener("input", (e) => {
  setFilter(e.target.value, e.target);
  if (currentRoute().page !== "inbox") navigate("inbox");
});
$("searchBtn").addEventListener("click", () => { navigate("inbox"); setTimeout(() => $("searchInput").focus(), 120); });
$("sortSelect").addEventListener("change", (e) => { sortMode = e.target.value; renderInvoices(); });

/* Keyboard: "/" focuses search, Esc closes modal */
document.addEventListener("keydown", (e) => {
  const tag = (e.target.tagName || "").toLowerCase();
  if (e.key === "Escape" && !$("confirmModal").hidden) { closeConfirm(false); return; }
  if (e.key === "/" && !["input", "textarea", "select"].includes(tag)) {
    e.preventDefault();
    navigate("inbox");
    setTimeout(() => $("searchInput").focus(), 120);
  }
});

/* Copy / print evidence */
async function copySummary() {
  const inv = state && state.invoices.find((i) => i.id === selectedId);
  if (!inv) return;
  const ev = inv.evaluation;
  const lines = [
    `VendorLens evidence — ${inv.invoice_number} (${vendorName(inv.vendor_id)})`,
    `Amount ${fmt(inv.amount)} · ${inv.date} (${inv.weekday}) · Approver ${inv.approver} · Bank ${inv.bank_account} · Terms ${inv.terms || "-"}`,
    `Verdict: ${levelLabel(ev.level)} (${ev.score}/100)`,
    ...(ev.flags.length ? ev.flags.map((f) => `- ${f.title}: ${f.evidence}`) : ["- No anomalies against the learned baseline."]),
  ];
  try {
    await navigator.clipboard.writeText(lines.join("\n"));
    toast("Evidence summary copied to clipboard");
  } catch (e) {
    toast("Copy failed — clipboard unavailable in this browser.", "error");
  }
}
$("copyBtn").addEventListener("click", copySummary);
$("printBtn").addEventListener("click", () => window.print());

/* Dark mode (persisted) */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("vendorlens-theme", t); } catch (e) {}
  $("themeBtn").setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode");
}
$("themeBtn").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  toast(next === "dark" ? "Dark mode on" : "Light mode on", "success");
});
(function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem("vendorlens-theme"); } catch (e) {}
  const initial = saved || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyTheme(initial);
})();
$("bellBtn").addEventListener("click", () => navigate("memory"));
$("reviewBtn").addEventListener("click", () => { const w = worstInvoice(); if (w) goInvoice(w.id); });
const _rbt = $("reviewBtnTop");
if (_rbt) _rbt.addEventListener("click", () => { const w = worstInvoice(); if (w) goInvoice(w.id); });
$("helpBtn").addEventListener("click", () => toast("Demo: Open INV-8841 → toggle Memory OFF vs ON → see 6 flags → Confirm fraud → CD-3120 escalates. Press / to search.", "success"));
document.querySelectorAll("#statusFilters .fpill").forEach((p) => p.addEventListener("click", () => setStatusFilter(p.dataset.filter)));
document.querySelectorAll(".pill, .rail-btn[data-route], .brand").forEach((el) => el.addEventListener("click", () => navigate(el.dataset.route)));
document.querySelectorAll("[data-goto]").forEach((el) => el.addEventListener("click", () => navigate(el.dataset.goto)));

greeting();
load();
