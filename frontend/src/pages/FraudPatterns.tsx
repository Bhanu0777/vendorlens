import { useNavigate } from "react-router-dom";
import { CheckIcon, HistoryIcon, ShieldAlertIcon } from "lucide-react";
import type { AppState, SharedMemory } from "../types";
import { fmt, fmtDate, vendorName } from "../components";
import { DispositionBadge } from "../components/InvoiceGrid";
import {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperNav,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from "@/components/reui/stepper";
import {
  Timeline,
  TimelineContent,
  TimelineDate,
  TimelineHeader,
  TimelineIndicator,
  TimelineItem,
  TimelineSeparator,
  TimelineTitle,
} from "@/components/reui/timeline";
import { Frame, FrameDescription, FrameHeader, FramePanel, FrameTitle } from "@/components/reui/frame";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Button } from "@/components/ui/button";

const DOT_CLASS: Record<string, string> = {
  fraud_confirmed: "bg-destructive",
  genuine_exception: "bg-success",
  needs_verification: "bg-warning",
};

export default function FraudPatterns({ state, shared }: { state: AppState; shared: SharedMemory | null }) {
  const navigate = useNavigate();
  const active = state.shared_fraud_active;
  const memories = shared?.memories || [];
  const decided = state.invoices.filter((i) => i.disposition);
  const fraudConfirmed = decided.some((d) => d.disposition === "fraud_confirmed");
  const hasShared = memories.length > 0;
  const currentStep = active ? 3 : hasShared ? 2 : 1;
  const fraudInvoice = state.invoices.find((i) => i.invoice_number === "INV-8841");

  const steps = [
    {
      title: "Confirm fraud",
      description: "Record the disposition on INV-8841 with your out-of-band verification note.",
      completed: fraudConfirmed || hasShared || active,
    },
    {
      title: "Pattern retained",
      description: "An anonymised summary goes to the shared fraud-patterns-shared bank.",
      completed: hasShared || active,
    },
    {
      title: "Next vendor escalates",
      description: "CD-3120 jumps from VERIFY to HIGH RISK — the lesson transferred across vendors.",
      completed: active,
    },
  ];

  return (
    <>
      <div className="page-hero">
        <div>
          <h1>Fraud Patterns</h1>
          <p className="sub">The shared `fraud-patterns-shared` memory bank — lessons learned from one vendor, applied to all.</p>
        </div>
        <span className={`badge ${active ? "red" : "neutral"}`}>
          {active ? "shared pattern ACTIVE" : `shared memory: ${memories.length} pattern(s) retained`}
        </span>
      </div>

      <Frame className="mb-4">
        <FramePanel>
          <FrameHeader>
            <FrameTitle>How learning propagates</FrameTitle>
            <FrameDescription>One confirmation teaches every vendor — live state from your review activity.</FrameDescription>
          </FrameHeader>
          <Stepper
            value={currentStep}
            onValueChange={() => {}}
            indicators={{ completed: <CheckIcon className="size-3.5" /> }}
            className="w-full"
          >
            <StepperNav>
              {steps.map((step, index) => (
                <StepperItem key={step.title} step={index + 1} completed={step.completed} className="relative flex-1 items-start">
                  <StepperTrigger className="flex flex-col gap-2.5">
                    <StepperIndicator>{index + 1}</StepperIndicator>
                    <StepperTitle>{step.title}</StepperTitle>
                    <StepperDescription>{step.description}</StepperDescription>
                  </StepperTrigger>
                  {index < steps.length - 1 && (
                    <StepperSeparator className="group-data-[state=completed]/step:bg-primary absolute inset-x-0 top-2.5 left-[calc(50%+0.875rem)] m-0 group-data-[orientation=horizontal]/stepper-nav:w-[calc(100%-2rem+0.225rem)] group-data-[orientation=horizontal]/stepper-nav:flex-none" />
                  )}
                </StepperItem>
              ))}
            </StepperNav>
          </Stepper>
        </FramePanel>
      </Frame>

      <div className="memory-grid">
        <div className="card">
          <h3>Shared memory bank</h3>
          <p className="muted-sm">Retained patterns from confirmed dispositions, across every vendor.</p>
          <div style={{ marginTop: 14 }}>
            {memories.length ? (
              memories.map((m, i) => {
                const genuine = /genuine exception/i.test(m.content);
                return (
                  <div key={i} className={`shared-item ${genuine ? "genuine" : ""}`}>
                    {m.content}
                    <div className="muted-sm">bank: fraud-patterns-shared · {m.ts || ""}</div>
                  </div>
                );
              })
            ) : (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ShieldAlertIcon />
                  </EmptyMedia>
                  <EmptyTitle>No shared patterns retained yet</EmptyTitle>
                  <EmptyDescription>
                    Confirm a fraud on INV-8841 and the pattern will appear here — then watch CD-3120 escalate in the inbox.
                  </EmptyDescription>
                </EmptyHeader>
                {fraudInvoice && (
                  <EmptyContent>
                    <Button size="sm" onClick={() => navigate(`/invoice/${fraudInvoice.id}`)}>
                      Review INV-8841 →
                    </Button>
                  </EmptyContent>
                )}
              </Empty>
            )}
          </div>
        </div>

        <div className="card">
          <h3>Disposition timeline</h3>
          <p className="muted-sm">Every human decision the agent has retained as memory.</p>
          <div style={{ marginTop: 14 }}>
            {decided.length ? (
              <Timeline value={decided.length} onValueChange={() => {}}>
                {decided.map((inv, i) => (
                  <TimelineItem key={inv.id} step={i + 1}>
                    <TimelineHeader>
                      <TimelineDate>{fmtDate(inv.date)}</TimelineDate>
                      <TimelineTitle className="flex flex-wrap items-center gap-2">
                        <button
                          className="tl-link"
                          onClick={() => navigate(`/invoice/${inv.id}`)}
                          title="Open invoice detail"
                        >
                          {inv.invoice_number}
                        </button>
                        <span>
                          {fmt(inv.amount)} · {vendorName(state, inv.vendor_id)}
                        </span>
                        {inv.disposition ? <DispositionBadge disposition={inv.disposition} /> : null}
                      </TimelineTitle>
                    </TimelineHeader>
                    <TimelineIndicator className={DOT_CLASS[inv.disposition || ""] || ""} />
                    <TimelineSeparator />
                    <TimelineContent>
                      {inv.disposition_note ? `“${inv.disposition_note}” ` : ""}
                      Flags at review: {(inv.evaluation.flags || []).map((f) => f.title).join("; ") || "none"}
                    </TimelineContent>
                  </TimelineItem>
                ))}
              </Timeline>
            ) : (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <HistoryIcon />
                  </EmptyMedia>
                  <EmptyTitle>No dispositions recorded yet</EmptyTitle>
                  <EmptyDescription>
                    The timeline fills here as the team reviews invoices — reset restores the seeded state.
                  </EmptyDescription>
                </EmptyHeader>
                {fraudInvoice && (
                  <EmptyContent>
                    <Button size="sm" variant="outline" onClick={() => navigate(`/invoice/${fraudInvoice.id}`)}>
                      Start with INV-8841 →
                    </Button>
                  </EmptyContent>
                )}
              </Empty>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
