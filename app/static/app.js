let state = null;
let selectedId = null;
let filterText = "";

const fmt = (n) => "₹" + Number(n).toLocaleString("en-IN");
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const memoryOn = () => $("memoryToggle").checked;

function greeting() {
  const h = new Date().getHours();
  const word = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  $("greetingTitle").textContent = `${word}, AP Team`;
}

function levelLabel(level) {
  return { red: "HIGH RISK", amber: "VERIFY", green: "PASS", insufficient: "NO BASELINE" }[level] || level;
}

function vendorName(id) {
  const v = state && state.vendors.find((x) => x.id === id);
  return v ? v.name : id;
}

function scrollToId(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function load() {
  const res = await fetch("/api/state");
  state = await res.json();
  $("modeBadge").textContent = state.memory_mode === "hindsight" ? "Hindsight ●" : "local fallback";
  $("modeBadge").className = "badge " + (state.memory_mode === "hindsight" ? "green" : "neutral");
  renderStats();
  renderChart();
  renderVendors();
  renderInvoices();
  if (selectedId == null && state.invoices.length) {
    const flagged = [...state.invoices]
      .filter((i) => i.evaluation.level === "red" || i.evaluation.level === "amber")
      .sort((a, b) => b.evaluation.score - a.evaluation.score)[0];
    selectedId = (flagged || state.invoices[0]).id;
  }
  renderInvoices();
  renderDetail();
}

function renderStats() {
  const invs = state.invoices;
  const flagged = invs.filter((i) => ["red", "amber"].includes(i.evaluation.level));
  const atRiskAmt = flagged.reduce((s, i) => s + i.amount, 0);
  const high = invs.filter((i) => i.evaluation.level === "red");
  const verify = invs.filter((i) => i.evaluation.level === "amber");
  const pass = invs.filter((i) => i.evaluation.level === "green");
  const noBase = invs.filter((i) => i.evaluation.level === "insufficient");
  const memories = state.vendors.reduce((s, v) => s + (v.memories ? v.memories.length : 0), 0);
  const learned = state.vendors.filter((v) => v.baseline).length;
  const historyTotal = state.vendors.reduce((s, v) => s + (v.history_count || 0), 0);

  $("statAtRisk").textContent = fmt(atRiskAmt);
  $("statAtRiskSub").innerHTML = flagged.length
    ? `<span class="delta up">▲ ${flagged.length} invoice${flagged.length === 1 ? "" : "s"} flagged</span> <span style="color:var(--muted)">of ${invs.length} in inbox</span>`
    : `<span class="delta ok">All clear — nothing flagged</span>`;
  $("statHigh").textContent = high.length;
  $("statHighSub").innerHTML = high.length ? `<b>${fmt(high.reduce((s, i) => s + i.amount, 0))}</b> held for verification` : "Nothing high-risk";
  $("statVerify").textContent = verify.length;
  $("statVerifySub").innerHTML = verify.length ? `${fmt(verify.reduce((s, i) => s + i.amount, 0))} needs a second look` : "Nothing awaiting verify";
  $("statPass").textContent = pass.length;
  $("statPassSub").innerHTML = `${noBase.length} new vendor${noBase.length === 1 ? "" : "s"} without baseline`;
  $("statMemories").textContent = memories;
  $("statMemoriesSub").innerHTML = `across ${state.vendors.length} vendor banks`;

  const pct = state.vendors.length ? Math.round((learned / state.vendors.length) * 100) : 0;
  $("coverageBar").style.width = pct + "%";
  $("coverageText").textContent = `${learned} of ${state.vendors.length} vendors learned · ${historyTotal} history invoices`;
  $("coveragePct").textContent = pct + "%";
  $("vendorsCount").textContent = `${state.vendors.length} vendors`;
}

function renderChart() {
  const box = $("riskChart");
  const perVendor = state.vendors.map((v) => {
    const invs = state.invoices.filter((i) => i.vendor_id === v.id);
    const flaggedAmt = invs.filter((i) => ["red", "amber"].includes(i.evaluation.level)).reduce((s, i) => s + i.amount, 0);
    const clearAmt = invs.filter((i) => !["red", "amber"].includes(i.evaluation.level)).reduce((s, i) => s + i.amount, 0);
    return { name: v.name.split(" ")[0], flaggedAmt, clearAmt, total: flaggedAmt + clearAmt };
  }).filter((d) => d.total > 0);
  const max = Math.max(...perVendor.map((d) => d.total), 1);
  box.innerHTML = perVendor.map((d) => {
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

function renderVendors() {
  const styles = ["black", "orange", "", ""];
  $("vendors").innerHTML = state.vendors.map((v, idx) => {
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
  }).join("");
}

function renderInvoices() {
  const q = filterText.trim().toLowerCase();
  const rows = state.invoices.filter((inv) => {
    if (!q) return true;
    const hay = `${inv.invoice_number} ${vendorName(inv.vendor_id)} ${inv.approver} ${inv.weekday}`.toLowerCase();
    return hay.includes(q);
  });
  $("invoices").innerHTML = rows.map((inv) => {
    const ev = inv.evaluation;
    const dispBadge = inv.disposition
      ? ` <span class="badge ${inv.disposition === "fraud_confirmed" ? "red" : inv.disposition === "genuine_exception" ? "green" : "amber"}">${esc(inv.disposition)}</span>` : "";
    return `<tr class="inv-row ${inv.id === selectedId ? "selected" : ""}" onclick="selectInvoice(${inv.id})">
      <td><input type="checkbox" ${inv.id === selectedId ? "checked" : ""} onclick="event.stopPropagation();selectInvoice(${inv.id})"></td>
      <td><span class="inv-num">${esc(inv.invoice_number)}</span><div class="inv-meta">score ${ev.score}/100 · ${esc(inv.weekday)}</div></td>
      <td>${esc(vendorName(inv.vendor_id))}<div class="inv-meta">${esc(inv.approver)}</div></td>
      <td class="amount">${fmt(inv.amount)}</td>
      <td><span class="status ${ev.level}"><span class="sdot"></span>${levelLabel(ev.level)}</span>${dispBadge}</td>
      <td style="white-space:nowrap">${esc(inv.date)}</td>
      <td class="row-arrow">›</td>
    </tr>`;
  }).join("") || `<tr><td colspan="7" class="muted-sm" style="padding:18px 10px">No invoices match “${esc(filterText)}”.</td></tr>`;
}

function selectInvoice(id, scroll = true) {
  selectedId = id;
  renderInvoices();
  renderDetail();
  if (scroll) scrollToId("detailCard");
}

function flagsHtml(inv) {
  if (!memoryOn()) {
    return `<div class="generic-box"><b>Memory OFF — agent sees this invoice in isolation.</b><br>
      “Invoice appears valid. GST number matches the vendor record and the format is correct.”<br>
      <span class="muted-sm">Turn Hindsight Memory ON (top-right) to see what the agent remembers about this vendor.</span></div>`;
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

function renderDetail() {
  const inv = state.invoices.find((i) => i.id === selectedId);
  if (!inv) { $("detail").innerHTML = `<p class="muted-sm">Select an invoice…</p>`; return; }
  const vendor = state.vendors.find((v) => v.id === inv.vendor_id);
  const ev = inv.evaluation;
  $("detailHint").textContent = vendor ? `${vendor.name} · ${inv.date} (${inv.weekday})` : "";
  $("detail").innerHTML = `
    <div class="detail-grid">
      <div>
        <div class="inv-head">
          <h3>${esc(inv.invoice_number)}</h3>
          <span class="badge ${ev.level} score-chip">${levelLabel(ev.level)} · ${ev.score}/100</span>
        </div>
        <p class="muted-sm">${vendor ? esc(vendor.name) : esc(inv.vendor_id)} · ${esc(inv.date)} (${esc(inv.weekday)})</p>
        <div class="amount" style="margin-top:8px">${fmt(inv.amount)}</div>
        <dl class="kv detail-kv">
          <dt>Approver</dt><dd>${esc(inv.approver)}</dd>
          <dt>Bank account</dt><dd>${esc(inv.bank_account)}</dd>
          <dt>Terms</dt><dd>${esc(inv.terms || "-")}</dd>
          <dt>Status</dt><dd>${esc(inv.disposition || inv.status)}</dd>
        </dl>
        <p class="muted-sm"><b>Submitted note:</b> ${esc(inv.submitted_note || "-")}</p>
        <h4>Memory evidence</h4>
        ${flagsHtml(inv)}
      </div>
      <div>
        <h4 style="margin-top:0">Ask the agent</h4>
        <div class="ask-row">
          <input type="text" id="askInput" value="Why is this invoice suspicious? What should I do next?">
          <button class="btn primary" style="width:auto;margin-top:0" onclick="askAgent(${inv.id})">Ask · memory ${memoryOn() ? "ON" : "OFF"}</button>
        </div>
        <div id="askAnswer" class="answer" style="display:none"></div>
        <h4>Record disposition — retained to memory</h4>
        <textarea id="dispNote" placeholder="e.g. Vendor confirmed by phone on known number: their email was hacked, bank never changed."></textarea>
        <div class="ask-row">
          <button class="btn danger" onclick="disposition(${inv.id},'fraud_confirmed')">Confirm fraud</button>
          <button class="btn ok" onclick="disposition(${inv.id},'genuine_exception')">Genuine exception</button>
          <button class="btn warn" onclick="disposition(${inv.id},'needs_verification')">Needs verification</button>
        </div>
        ${vendor && vendor.memories && vendor.memories.length ? `<h4>Retained memories — ${esc(vendor.name)}</h4><ul class="memories">${vendor.memories.map((m) => `<li>${esc(m.content)}</li>`).join("")}</ul>` : ""}
      </div>
    </div>`;
}

async function askAgent(id) {
  const q = $("askInput").value;
  const box = $("askAnswer");
  box.style.display = "block";
  box.textContent = "Thinking…";
  const res = await fetch(`/api/invoices/${id}/ask`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: q, use_memory: memoryOn() }),
  });
  const data = await res.json();
  box.textContent = data.answer;
}

async function disposition(id, decision) {
  const note = $("dispNote") ? $("dispNote").value : "";
  const res = await fetch(`/api/invoices/${id}/disposition`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision, note }),
  });
  const data = await res.json();
  if (data.ok) await load();
}

$("memoryToggle").addEventListener("change", renderDetail);
$("resetBtn").addEventListener("click", async () => {
  await fetch("/api/reset", { method: "POST" });
  selectedId = null;
  await load();
});
$("searchInput").addEventListener("input", (e) => { filterText = e.target.value; renderInvoices(); });
$("searchBtn").addEventListener("click", () => { scrollToId("inboxCard"); setTimeout(() => $("searchInput").focus(), 350); });
$("reviewBtn").addEventListener("click", () => {
  const worst = [...state.invoices].sort((a, b) => b.evaluation.score - a.evaluation.score)[0];
  if (worst) selectInvoice(worst.id);
});
document.querySelectorAll("[data-target]").forEach((el) => {
  el.addEventListener("click", () => {
    document.querySelectorAll(".pill").forEach((p) => p.classList.remove("active"));
    const pill = document.querySelector(`.pill[data-target="${el.dataset.target}"]`);
    if (pill) pill.classList.add("active");
    document.querySelectorAll(".rail-btn").forEach((b) => b.classList.toggle("active", b.dataset.target === el.dataset.target));
    scrollToId(el.dataset.target);
  });
});

greeting();
load();
