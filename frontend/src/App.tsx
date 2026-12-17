import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HashRouter, NavLink, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import type { AppState, SharedMemory, ToastType } from "./types";
import { fetchShared, fetchState, postReset, downloadCSV } from "./api";
import { CommandPalette, ConfirmModal, HelpModal, LoadingSkeleton, vendorName } from "./components";
import { toast as sonnerToast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "next-themes";
import {
  Bell,
  CircleHelp,
  FileText,
  Inbox as InboxIcon,
  LayoutGrid,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sun,
  TriangleAlertIcon,
  Users,
} from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Button } from "@/components/ui/button";
import Overview from "./pages/Overview";
import Inbox from "./pages/Inbox";
import InvoiceDetail from "./pages/InvoiceDetail";
import Vendors from "./pages/Vendors";
import FraudPatterns from "./pages/FraudPatterns";

const PAGE_DEFS = [
  { path: "/", label: "Overview", sub: "Dashboard home — risk at a glance" },
  { path: "/inbox", label: "AP Inbox", sub: "All invoices and their verdicts" },
  { path: "/invoice", label: "Invoice Detail", sub: "Evidence, ask the agent, dispositions" },
  { path: "/vendors", label: "Vendors & Memory", sub: "Per-vendor baselines and memories" },
  { path: "/memory", label: "Fraud Patterns", sub: "Shared cross-vendor learning" },
];

function initialTheme(): string {
  try {
    return (
      localStorage.getItem("vendorlens-theme") ||
      (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    );
  } catch {
    return "light";
  }
}

function Shell({ theme, toggleTheme }: { theme: string; toggleTheme: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [state, setState] = useState<AppState | null>(null);
  const [shared, setShared] = useState<SharedMemory | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [memoryOn, setMemoryOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem("vendorlens-memory") !== "0";
    } catch {
      return true;
    }
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [updatedAt, setUpdatedAt] = useState("");
  const mainRef = useRef<HTMLDivElement>(null);

  // Sonner owns toasts (ReUI/shadcn owner for transient confirmations).
  const toast = useCallback(
    (msg: string, type: ToastType = "success", action?: { label: string; fn: () => void | Promise<void> }) => {
      const opts = action
        ? {
            action: {
              label: action.label,
              onClick: () => {
                void action.fn();
              },
            },
          }
        : undefined;
      if (type === "error") sonnerToast.error(msg, opts);
      else if (type === "warn") sonnerToast.warning(msg, opts);
      else sonnerToast.success(msg, opts);
    },
    []
  );

  const reload = useCallback(async () => {
    try {
      const [s, sm] = await Promise.all([fetchState(), fetchShared().catch(() => null)]);
      setState(s);
      setShared(sm);
      setLoadError(false);
      setUpdatedAt(
        `Last updated ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}.`
      );
    } catch {
      setLoadError(true);
      toast("Could not reach the VendorLens API. Is the server running on port 8010?", "error");
    }
  }, [toast]);

  useEffect(() => {
    reload();
    // Restore last visited page for returning users
    try {
      const saved = localStorage.getItem("vendorlens-route");
      if (saved && !location.hash) navigate(saved.replace(/^#/, ""), { replace: true });
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("vendorlens-route", location.hash || "#/");
    } catch {
      /* ignore */
    }
    mainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    try {
      localStorage.setItem("vendorlens-memory", memoryOn ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [memoryOn]);

  // Keyboard: Ctrl/Cmd+K palette, "/" search, Esc closes dialogs
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setHelpOpen(false);
        setResetOpen(false);
        setUserMenuOpen(false);
        return;
      }
      if (e.key === "/" && !["input", "textarea", "select"].includes(tag || "")) {
        e.preventDefault();
        navigate("/inbox");
        setTimeout(() => document.querySelector<HTMLInputElement>("#searchInput, .page-hero input[type=text]")?.focus(), 150);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [navigate]);

  const doReset = async () => {
    setResetOpen(false);
    await postReset().catch(() => null);
    await reload();
    toast("Demo reset — seeded inbox, history and memories restored");
  };

  const refresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const exportAllCsv = () => {
    if (!state) return;
    const header = ["Invoice", "Vendor", "Amount (INR)", "Status", "Risk score", "Date", "Weekday", "Approver", "Bank account", "Terms", "Disposition"];
    const data = state.invoices.map((inv) => [
      inv.invoice_number,
      vendorName(state, inv.vendor_id),
      String(inv.amount),
      inv.evaluation.level,
      String(inv.evaluation.score),
      inv.date,
      inv.weekday,
      inv.approver,
      inv.bank_account,
      inv.terms || "",
      inv.disposition || "",
    ]);
    downloadCSV("vendorlens-inbox.csv", [header, ...data]);
    toast(`Exported ${data.length} invoices to CSV`);
  };

  const paletteItems = useMemo(() => {
    if (!state) return [];
    const worst = [...state.invoices].sort((a, b) => b.evaluation.score - a.evaluation.score)[0];
    const pages = PAGE_DEFS.map((p) => ({
      key: "page:" + p.path,
      title: p.label,
      sub: p.sub,
      kind: "Page",
      run: () => navigate(p.path === "/invoice" && worst ? `/invoice/${worst.id}` : p.path),
    }));
    const invoices = state.invoices.map((inv) => ({
      key: "inv:" + inv.id,
      title: `${inv.invoice_number} — ${vendorName(state, inv.vendor_id)}`,
      sub: `₹${inv.amount.toLocaleString("en-IN")} · ${inv.evaluation.level} · ${inv.date}`,
      kind: "Invoice",
      run: () => navigate(`/invoice/${inv.id}`),
    }));
    const vendors = state.vendors.map((v) => ({
      key: "ven:" + v.id,
      title: v.name,
      sub: v.baseline ? `Median ₹${v.baseline.median_amount.toLocaleString("en-IN")} · ${v.bank_id}` : "No baseline yet",
      kind: "Vendor",
      run: () => navigate("/vendors"),
    }));
    return [...pages, ...invoices, ...vendors];
  }, [state, navigate]);

  const flaggedCount = state?.invoices.filter((i) => ["red", "amber"].includes(i.evaluation.level)).length || 0;
  const selectedInvoice = state?.invoices.find((i) => i.evaluation.level === "red") || state?.invoices[0];
  const isHindsight = state?.memory_mode === "hindsight";

  const navCls = ({ isActive }: { isActive: boolean }) => `pill ${isActive ? "active" : ""}`;
  const railCls = ({ isActive }: { isActive: boolean }) => `rail-btn ${isActive ? "active" : ""}`;
  const isInvoiceActive = location.pathname.startsWith("/invoice");

  return (
    <div className="app">
      {/* ================= Header ================= */}
      <header className="topbar">
        <button className="brand" onClick={() => navigate("/")} title="VendorLens home">
          <span className="logo">◉</span>
          <span className="brand-name">VendorLens</span>
        </button>

        <nav className="pillnav" aria-label="Pages">
          <NavLink to="/" end className={navCls}>
            Overview
          </NavLink>
          <NavLink to="/inbox" className={navCls}>
            AP Inbox{" "}
            {flaggedCount > 0 && <span className="nav-badge">{flaggedCount}</span>}
          </NavLink>
          <NavLink to="/invoice" className={isInvoiceActive ? "pill active" : "pill"}>
            Invoice Detail{" "}
            {selectedInvoice && <span className="nav-badge dark">{selectedInvoice.invoice_number}</span>}
          </NavLink>
          <NavLink to="/vendors" className={navCls}>
            Vendors
          </NavLink>
          <NavLink to="/memory" className={navCls}>
            Fraud Patterns{" "}
            {state?.shared_fraud_active && <span className="nav-badge">LIVE</span>}
          </NavLink>
        </nav>

        <div className="top-actions">
          <label className="search-box top-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="text"
              placeholder="Search invoices…  ( / )"
              value={filterText}
              onChange={(e) => {
                setFilterText(e.target.value);
                if (location.pathname !== "/inbox") navigate("/inbox");
              }}
            />
          </label>
          <button
            className={`icon-btn ${refreshing ? "spinning" : ""}`}
            title="Refresh data"
            aria-label="Refresh data"
            onClick={refresh}
          >
            <RefreshCw aria-hidden="true" />
          </button>
          <button className="icon-btn" title="Command palette (Ctrl+K)" aria-label="Open command palette" onClick={() => setPaletteOpen(true)}>
            <Search aria-hidden="true" />
          </button>
          <button className="icon-btn" title="Go to fraud patterns" aria-label="Alerts" onClick={() => navigate("/memory")}>
            <Bell aria-hidden="true" />
            <span className="dot" />
          </button>
          <label className="mem-toggle" title="Toggle Hindsight memory">
            <span>Memory</span>
            <span className="switch">
              <input
                type="checkbox"
                checked={memoryOn}
                onChange={(e) => {
                  setMemoryOn(e.target.checked);
                  toast(
                    e.target.checked
                      ? "Memory ON — the agent now recalls vendor history"
                      : "Memory OFF — agent is judging in isolation",
                    e.target.checked ? "success" : "warn"
                  );
                }}
              />
              <span className="track" />
            </span>
          </label>
          <span className={`badge ${isHindsight ? "green" : "neutral"}`}>
            {state ? (isHindsight ? "Hindsight ● live" : "local fallback") : "memory: …"}
          </span>

          <div className="user-wrap">
            <button
              className="user-chip"
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
              onClick={() => setUserMenuOpen((o) => !o)}
            >
              <span className="avatar">AP</span>
              <span className="user-meta">
                <b>AP Manager</b>
                <small>Accounts Payable</small>
              </span>
              <span className="user-chev">▾</span>
            </button>
            {userMenuOpen && (
              <div className="user-menu" role="menu">
                <button
                  className="user-menu-item"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    toggleTheme();
                  }}
                >
                  ◐ Toggle dark / light
                </button>
                <button
                  className="user-menu-item"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    setHelpOpen(true);
                  }}
                >
                  ⌨ Keyboard shortcuts
                </button>
                <button
                  className="user-menu-item"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    exportAllCsv();
                  }}
                >
                  ⬇ Export inbox CSV
                </button>
                <button
                  className="user-menu-item danger"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    setResetOpen(true);
                  }}
                >
                  ↺ Reset demo
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="body-row">
        {/* ================= Icon rail ================= */}
        <aside className="rail" aria-label="Quick navigation">
          <button className="rail-plain" onClick={toggleTheme} title="Toggle dark mode" aria-label="Toggle dark mode">
            {theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </button>
          <div className="rail-group">
            <NavLink to="/" end className={railCls} title="Overview">
              <LayoutGrid aria-hidden="true" />
            </NavLink>
            <NavLink to="/inbox" className={railCls} title="AP Inbox">
              <InboxIcon aria-hidden="true" />
            </NavLink>
            <NavLink to="/invoice" className={isInvoiceActive ? "rail-btn active" : "rail-btn"} title="Invoice Detail">
              <FileText aria-hidden="true" />
            </NavLink>
            <NavLink to="/vendors" className={railCls} title="Vendors & Memory">
              <Users aria-hidden="true" />
            </NavLink>
            <NavLink to="/memory" className={railCls} title="Fraud Patterns">
              <ShieldCheck aria-hidden="true" />
            </NavLink>
          </div>
          <span className="rail-spacer" />
          <div className="rail-group">
            <button className="rail-btn" id="helpBtn" title="How to run the demo" onClick={() => setHelpOpen(true)}>
              <CircleHelp aria-hidden="true" />
            </button>
            <button className="rail-btn" id="resetBtn" title="Reset demo" onClick={() => setResetOpen(true)}>
              <RotateCcw aria-hidden="true" />
            </button>
          </div>
        </aside>

        {/* ================= Main ================= */}
        <div
          className="main-wrap"
          ref={mainRef}
          onScroll={(e) => setShowScrollTop(e.currentTarget.scrollTop > 350)}
          onClick={() => userMenuOpen && setUserMenuOpen(false)}
        >
          <main className="content">
            {loadError && (
              <Alert variant="destructive" className="mb-4">
                <TriangleAlertIcon />
                <AlertTitle>Couldn&rsquo;t reach the VendorLens API</AlertTitle>
                <AlertDescription>The server may be down or still starting.</AlertDescription>
                <AlertAction>
                  <Button size="xs" variant="outline" onClick={reload}>
                    Retry
                  </Button>
                </AlertAction>
              </Alert>
            )}
            {!state ? (
              !loadError ? (
                <LoadingSkeleton />
              ) : null
            ) : (
              <Routes>
                <Route path="/" element={<Overview state={state} filterText={filterText} setFilter={setFilterText} />} />
                <Route
                  path="/inbox"
                  element={<Inbox state={state} filterText={filterText} setFilter={setFilterText} toast={toast} />}
                />
                <Route
                  path="/invoice/:id?"
                  element={<InvoiceDetail state={state} memoryOn={memoryOn} reload={reload} toast={toast} />}
                />
                <Route path="/vendors" element={<Vendors state={state} setFilter={setFilterText} toast={toast} />} />
                <Route path="/memory" element={<FraudPatterns state={state} shared={shared} />} />
                <Route path="*" element={<Overview state={state} filterText={filterText} setFilter={setFilterText} />} />
              </Routes>
            )}
            <footer>
              Demo data is fictional. Deterministic baselines are computed from seeded history; Hindsight stores vendor
              context, exceptions and fraud patterns. VendorLens flags invoices for human verification — it never blocks
              payments. <span className="updated-at">{updatedAt}</span>
            </footer>
          </main>
        </div>
      </div>

      <button
        id="scrollTop"
        className={`scroll-top ${showScrollTop ? "show" : ""}`}
        title="Back to top"
        aria-label="Back to top"
        onClick={() => mainRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
      >
        ↑
      </button>

      <CommandPalette open={paletteOpen} items={paletteItems} onClose={() => setPaletteOpen(false)} />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <ConfirmModal
        open={resetOpen}
        title="Reset the demo?"
        body="This clears all dispositions and re-seeds vendor memory. Use it to restore the starting state for the next reviewer."
        confirmLabel="Reset demo"
        onConfirm={doReset}
        onCancel={() => setResetOpen(false)}
      />
      <Toaster position="bottom-right" />
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState<string>(initialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("vendorlens-theme", theme);
    } catch {
      /* ignore */
    }
  }, [theme]);
  const toggleTheme = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);
  return (
    <HashRouter>
      <ThemeProvider forcedTheme={theme} attribute="data-theme" defaultTheme={theme} disableTransitionOnChange>
        <Shell theme={theme} toggleTheme={toggleTheme} />
      </ThemeProvider>
    </HashRouter>
  );
}
