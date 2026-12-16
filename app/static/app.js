let state = null;
let selectedId = null;

const fmt = (n) => "₹" + Number(n).toLocaleString("en-IN");
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const memoryOn = () => $("memoryToggle").checked;

async function load() {
  const res = await fetch("/api/state");
  state = await res.json();
  $("modeBadge").textContent = "memory: " + (state.memory_mode === "hindsight" ? "Hindsight ●" : "local fallback");
  renderVendors();
  renderInvoices();
  if (selectedId == null && state.invoices.length) {
    const fraud = state.invoices.find((i) => i.evaluation.level === "red") || state.invoices[0];
    selectedId = fraud.id;
  }
  renderDetail();
}

function levelBadge(level, score) {
  const label = { red: "HIGH RISK", amber: "VERIFY", green: "PASS", insufficient: "NO BASELINE" }[level] || level;
  return `<span class="badge ${level}">${label} · ${score}</span>`;
}

function renderVendors() {
  $("vendors").innerHTML = state.vendors.map((v) => {
    const b = v.baseline;
    const base = b
      ? `<dl class="kv">
           <dt>History</dt><dd>${b.count} invoices</dd>
           <dt>Median</dt><dd>${fmt(b.median_amount)}</dd>
           <dt>Range</dt><dd>${fmt(b.min_amount)} – ${fmt(b.max_amount)}</dd>
           <dt>Bank</dt><dd>${b.modal_bank}</dd>
           <dt>Approver</dt><dd>${b.modal_approver}</dd>
           <dt>Terms</dt><dd>${b.modal_terms}</dd>
         </dl>`
      : `<p class="muted">Cold start — no invoice history yet. VendorLens cannot judge normality for this vendor.</p>`;
    const disp = Object.entries(v.dispositions || {})
      .map(([k, c]) => `<span class="badge ${k === "fraud_confirmed" ? "red" : k === "genuine_exception" ? "green" : "amber"}">${k}: ${c}</span>`)
      .join(" ");
    return `<div class="card"><h3>${v.name}</h3><div class="muted">${v.category} · ${v.terms}</div>${base}${disp ? `<div class="row">${disp}</div>` : ""}</div>`;
  }).join("");
}

function vendorName(id) {
  const v = state.vendors.find((x) => x.id === id);
  return v ? v.name : id;
}

function renderInvoices() {
  $("invoices").innerHTML = state.invoices.map((inv) => `
    <div class="card inv-row ${inv.id === selectedId ? "selected" : ""}" onclick="selectInvoice(${inv.id})">
      <div class="inv-top"><b>${inv.invoice_number}</b>${levelBadge(inv.evaluation.level, inv.evaluation.score)}</div>
      <div class="inv-meta">${vendorName(inv.vendor_id)} · ${inv.date} (${inv.weekday}) · ${inv.approver}</div>
      <div class="amount">${fmt(inv.amount)}</div>
      ${inv.disposition ? `<div class="row"><span class="badge ${inv.disposition === "fraud_confirmed" ? "red" : inv.disposition === "genuine_exception" ? "green" : "amber"}">${inv.disposition}</span></div>` : ""}
    </div>`).join("");
}

function selectInvoice(id) {
  selectedId = id;
  renderInvoices();
  renderDetail();
}

function flagsHtml(inv) {
  if (!memoryOn()) {
    return `<div class="generic-box"><b>Memory OFF — agent sees this invoice in isolation.</b><br>
      “Invoice appears valid. GST number matches the vendor record and the format is correct.”<br>
      <span class="muted">Turn Hindsight Memory ON (top-right) to see what the agent remembers about this vendor.</span></div>`;
  }
  const ev = inv.evaluation;
  if (ev.level === "insufficient") {
    return ev.flags.map((f) => `<div class="flag info"><b>${f.title}</b><p>${f.evidence}</p></div>`).join("");
  }
  if (!ev.flags.length) {
    return `<div class="pass-box"><b>No anomalies.</b> Amount, billing day, bank account, approver and terms all match this vendor&rsquo;s learned pattern (${inv.baseline ? inv.baseline.count : 0} past invoices).</div>`;
  }
  return ev.flags.map((f) => `<div class="flag ${f.severity === "warning" ? "warning" : f.severity === "info" ? "info" : ""}">
    <b>${f.title}</b><p>${f.evidence}</p></div>`).join("");
}

function renderDetail() {
  const inv = state.invoices.find((i) => i.id === selectedId);
  if (!inv) { $("detail").innerHTML = `<p class="muted">Select an invoice…</p>`; return; }
  const vendor = state.vendors.find((v) => v.id === inv.vendor_id);
  $("detail").innerHTML = `
    <div class="card">
      <div class="inv-top"><h3 style="margin:0">${inv.invoice_number}</h3>${levelBadge(inv.evaluation.level, inv.evaluation.score)}</div>
      <div class="muted">${vendor ? vendor.name : inv.vendor_id} · ${inv.date} (${inv.weekday})</div>
      <div class="amount">${fmt(inv.amount)}</div>
      <dl class="kv">
        <dt>Approver</dt><dd>${inv.approver}</dd>
        <dt>Bank account</dt><dd>${inv.bank_account}</dd>
        <dt>Terms</dt><dd>${inv.terms || "-"}</dd>
        <dt>Status</dt><dd>${inv.disposition || inv.status}</dd>
      </dl>
      <p class="muted"><b>Submitted note:</b> ${esc(inv.submitted_note || "-")}</p>
      <h4 style="margin:12px 0 8px">Memory evidence</h4>
      ${flagsHtml(inv)}
      <h4 style="margin:16px 0 4px">Ask the agent</h4>
      <input type="text" id="askInput" value="Why is this invoice suspicious? What should I do next?">
      <button class="btn ok" onclick="askAgent(${inv.id})">Ask (memory ${memoryOn() ? "ON" : "OFF"})</button>
      <div id="askAnswer" class="answer" style="display:none"></div>
      <h4 style="margin:16px 0 4px">Record disposition (retained to memory)</h4>
      <textarea id="dispNote" placeholder="e.g. Vendor confirmed by phone on known number: their email was hacked, bank never changed."></textarea>
      <div class="row">
        <button class="btn danger" onclick="disposition(${inv.id},'fraud_confirmed')">Confirm fraud</button>
        <button class="btn ok" onclick="disposition(${inv.id},'genuine_exception')">Genuine exception</button>
        <button class="btn warn" onclick="disposition(${inv.id},'needs_verification')">Needs verification</button>
      </div>
      ${vendor && vendor.memories && vendor.memories.length ? `<h4 style="margin:16px 0 4px">Retained memories — ${esc(vendor.name)}</h4><ul class="memories">${vendor.memories.map((m) => `<li>${esc(m.content)}</li>`).join("")}</ul>` : ""}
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

load();
