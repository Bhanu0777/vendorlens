import type { AppState, SharedMemory } from "./types";

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json() as Promise<T>;
}

async function postJSON<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json() as Promise<T>;
}

export const fetchState = () => getJSON<AppState>("/api/state");
export const fetchShared = () => getJSON<SharedMemory>("/api/memory/shared");

export const askInvoice = (id: number, question: string, useMemory: boolean) =>
  postJSON<{ answer: string; recalled?: string[] }>(`/api/invoices/${id}/ask`, {
    question,
    use_memory: useMemory,
  });

export const postDisposition = (id: number, decision: string, note: string) =>
  postJSON<{ ok: boolean }>(`/api/invoices/${id}/disposition`, { decision, note });

export const clearDisposition = (id: number) =>
  postJSON<{ ok: boolean }>(`/api/invoices/${id}/clear-disposition`);

export const postReset = () => postJSON<{ ok: boolean }>("/api/reset");

export const reflectVendor = (vendorId: string) =>
  getJSON<{ synthesis: string }>(`/api/vendors/${vendorId}/profile`);

export function downloadCSV(filename: string, rows: string[][]) {
  const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = rows.map((r) => r.map(esc).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
