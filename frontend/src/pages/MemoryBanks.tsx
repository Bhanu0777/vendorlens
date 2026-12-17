import { useNavigate } from "react-router-dom";
import { LandmarkIcon, ShieldCheckIcon } from "lucide-react";
import type { AppState, SharedMemory } from "../types";
import { Badge } from "@/components/reui/badge";
import { IconTile } from "@/components/reui/icon-tile";
import { Frame, FrameDescription, FrameHeader, FramePanel, FrameTitle } from "@/components/reui/frame";
import { Button } from "@/components/ui/button";

export default function MemoryBanks({ state, shared }: { state: AppState; shared: SharedMemory | null }) {
  const navigate = useNavigate();
  const sharedCount = shared?.memories?.length || 0;

  return (
    <>
      <div className="page-hero">
        <div>
          <h1>Memory Banks</h1>
          <p className="sub">Every Hindsight bank VendorLens writes to — one per vendor, plus the shared fraud-pattern bank.</p>
        </div>
        <Badge variant={state.memory_mode === "hindsight" ? "success-light" : "secondary"} size="lg" radius="full">
          {state.memory_mode === "hindsight" ? "Hindsight ● live" : "local fallback"}
        </Badge>
      </div>

      <Frame className="mb-4">
        <FramePanel>
          <FrameHeader>
            <FrameTitle className="flex items-center gap-2">
              <IconTile variant="soft" size="sm" className="text-destructive" aria-hidden="true">
                <ShieldCheckIcon />
              </IconTile>
              fraud-patterns-shared
            </FrameTitle>
            <FrameDescription>
              Cross-vendor patterns learned from confirmed dispositions — {sharedCount} memor
              {sharedCount === 1 ? "y" : "ies"} retained. {state.shared_fraud_active ? "ACTIVE: new bank-change requests escalate." : ""}
            </FrameDescription>
          </FrameHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={state.shared_fraud_active ? "destructive-light" : "secondary"} radius="full">
              {state.shared_fraud_active ? "Pattern ACTIVE" : "No active pattern"}
            </Badge>
            <span className="text-sm text-muted-foreground tabular-nums">{sharedCount} retained</span>
            <Button size="sm" variant="outline" onClick={() => navigate("/memory")} className="ml-auto">
              Open Fraud Patterns →
            </Button>
          </div>
        </FramePanel>
      </Frame>

      <div className="vendor-grid">
        {state.vendors.map((v) => (
          <div className="card vendor-detail" key={v.id}>
            <div className="bank-top">
              <h4 className="flex items-center gap-2">
                <IconTile variant="outline" size="sm" aria-hidden="true">
                  <LandmarkIcon />
                </IconTile>
                {v.name}
              </h4>
              <Badge variant={v.baseline ? "success-light" : "secondary"} size="sm" radius="full">
                {v.baseline ? "● Learned" : "No baseline"}
              </Badge>
            </div>
            <p className="muted-sm tabular-nums">bank_id: {v.bank_id}</p>
            <p className="muted-sm">
              <b>{v.memories.length}</b> retained memories · {v.history_count} history invoices
            </p>
            {v.memories.length ? (
              <ul className="memories">
                {v.memories.slice(-2).map((m, i) => (
                  <li key={i}>{m.content}</li>
                ))}
              </ul>
            ) : (
              <p className="muted-sm">No retained memories yet for this bank.</p>
            )}
            <div className="vendor-actions">
              <Button size="sm" onClick={() => navigate(`/vendors/${v.id}`)}>
                Open vendor page →
              </Button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
