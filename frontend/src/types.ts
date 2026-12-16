export interface Flag {
  code: string;
  severity: string;
  title: string;
  evidence: string;
}

export interface Evaluation {
  level: "red" | "amber" | "green" | "insufficient";
  score: number;
  flags: Flag[];
}

export interface Baseline {
  count: number;
  median_amount: number;
  p95_amount: number;
  min_amount: number;
  max_amount: number;
  weekday_counts: Record<string, number>;
  approvers: Record<string, number>;
  bank_accounts: Record<string, number>;
  modal_bank: string;
  modal_approver: string;
  modal_terms: string;
  total_spend: number;
}

export interface MemoryEvent {
  ts: string;
  bank_id: string;
  content: string;
}

export interface Vendor {
  id: string;
  bank_id: string;
  name: string;
  category: string;
  terms: string;
  gstin?: string;
  baseline: Baseline | null;
  history_count: number;
  dispositions: Record<string, number>;
  recent_history: unknown[];
  memories: MemoryEvent[];
}

export interface Invoice {
  id: number;
  vendor_id: string;
  invoice_number: string;
  date: string;
  weekday: string;
  amount: number;
  approver: string;
  bank_account: string;
  terms: string;
  status: string;
  disposition: string | null;
  disposition_note: string | null;
  submitted_note: string;
  evaluation: Evaluation;
  baseline: Baseline | null;
}

export interface AppState {
  vendors: Vendor[];
  invoices: Invoice[];
  memory_mode: string;
  shared_fraud_active: boolean;
}

export interface SharedMemory {
  bank_id: string;
  memories: MemoryEvent[];
  mode: string;
}

export type ToastType = "success" | "error" | "warn";

export interface ToastItem {
  id: number;
  msg: string;
  type: ToastType;
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
}
