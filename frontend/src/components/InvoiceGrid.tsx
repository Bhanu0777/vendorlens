import { useEffect, useMemo, useState } from "react";
import {
  useTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import {
  DataGrid,
  DataGridContainer,
  dataGridFeatures,
  type DataGridFeatures,
} from "@/components/reui/data-grid/data-grid";
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header";
import { DataGridPagination } from "@/components/reui/data-grid/data-grid-pagination";
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area";
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { EyeIcon } from "lucide-react";
import type { AppState, Invoice } from "../types";
import { fmt, fmtDate, levelLabel, vendorName } from "../components";

type BadgeVariant = "destructive-light" | "warning-light" | "success-light" | "secondary";

const STATUS_VARIANT: Record<string, BadgeVariant> = {
  red: "destructive-light",
  amber: "warning-light",
  green: "success-light",
  insufficient: "secondary",
};

const DISPOSITION_VARIANT: Record<string, BadgeVariant> = {
  fraud_confirmed: "destructive-light",
  genuine_exception: "success-light",
  needs_verification: "warning-light",
};

// Critical-flag codes that deserve their own inline chip on the grid row
const CRITICAL_CHIPS: Record<string, string> = {
  duplicate_invoice_number: "DUPLICATE",
  bank_change: "NEW BANK",
  shared_fraud_pattern: "FRAUD PATTERN",
  weekday_never: "ODD DAY",
};

export function StatusBadge({ level }: { level: string }) {
  return (
    <Badge variant={STATUS_VARIANT[level] || "secondary"} size="sm" radius="full">
      {levelLabel(level)}
    </Badge>
  );
}

export function DispositionBadge({ disposition }: { disposition: string }) {
  return (
    <Badge variant={DISPOSITION_VARIANT[disposition] || "secondary"} size="xs" radius="full">
      {disposition}
    </Badge>
  );
}

export default function InvoiceGrid({
  state,
  rows,
  onRowClick,
  onQuickView,
}: {
  state: AppState;
  rows: Invoice[];
  onRowClick: (id: number) => void;
  onQuickView?: (inv: Invoice) => void;
}) {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [sorting, setSorting] = useState<SortingState>([{ id: "score", desc: true }]);

  useEffect(() => {
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, [rows]);

  const columns = useMemo<ColumnDef<DataGridFeatures, Invoice>[]>(
    () => [
      {
        id: "invoice",
        accessorKey: "invoice_number",
        header: ({ column }) => <DataGridColumnHeader title="Invoice" column={column} />,
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold text-foreground">{row.original.invoice_number}</span>
            <span className="text-xs text-muted-foreground">
              score {row.original.evaluation.score}/100 · {row.original.weekday}
            </span>
          </div>
        ),
        size: 170,
        enableSorting: true,
        enableHiding: false,
      },
      {
        id: "vendor",
        accessorFn: (row) => vendorName(state, row.vendor_id),
        header: ({ column }) => <DataGridColumnHeader title="Vendor" column={column} />,
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <span>{vendorName(state, row.original.vendor_id)}</span>
            <span className="text-xs text-muted-foreground">{row.original.approver}</span>
          </div>
        ),
        size: 210,
        enableSorting: true,
        enableHiding: false,
      },
      {
        id: "amount",
        accessorKey: "amount",
        header: ({ column }) => <DataGridColumnHeader title="Amount" column={column} />,
        cell: ({ row }) => <span className="font-semibold tabular-nums">{fmt(row.original.amount)}</span>,
        size: 130,
        enableSorting: true,
        enableHiding: false,
      },
      {
        id: "score",
        accessorFn: (row) => row.evaluation.score,
        header: ({ column }) => <DataGridColumnHeader title="Status" column={column} />,
        cell: ({ row }) => {
          const criticalChip = row.original.evaluation.flags
            .find((f) => CRITICAL_CHIPS[f.code]);
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge level={row.original.evaluation.level} />
              {criticalChip && (
                <Badge variant="destructive-light" size="xs" radius="full">
                  {CRITICAL_CHIPS[criticalChip.code]}
                </Badge>
              )}
              {row.original.disposition && <DispositionBadge disposition={row.original.disposition} />}
            </div>
          );
        },
        size: 220,
        enableSorting: true,
        enableHiding: false,
      },
      {
        id: "date",
        accessorKey: "date",
        header: ({ column }) => <DataGridColumnHeader title="Date" column={column} />,
        cell: ({ row }) => <span className="tabular-nums">{fmtDate(row.original.date)}</span>,
        size: 130,
        enableSorting: true,
        enableHiding: false,
      },
      ...(onQuickView
        ? [
            {
              id: "actions",
              header: "",
              cell: ({ row }: { row: { original: Invoice } }) => (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={`Quick view ${row.original.invoice_number}`}
                  title="Quick view"
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                    onQuickView(row.original);
                  }}
                >
                  <EyeIcon aria-hidden="true" />
                </Button>
              ),
              size: 52,
              enableSorting: false,
              enableHiding: false,
            } as ColumnDef<DataGridFeatures, Invoice>,
          ]
        : []),
    ],
    [state, onQuickView]
  );

  const table = useTable({
    features: dataGridFeatures,
    columns,
    data: rows,
    pageCount: Math.max(1, Math.ceil(rows.length / pagination.pageSize)),
    getRowId: (row: Invoice) => String(row.id),
    state: { pagination, sorting },
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
  });

  return (
    <DataGrid
      table={table}
      recordCount={rows.length}
      emptyMessage="No invoices match the current filter."
      onRowClick={(row: Invoice) => onRowClick(row.id)}
    >
      <div className="w-full space-y-2.5">
        <DataGridContainer>
          <DataGridScrollArea>
            <DataGridTable />
          </DataGridScrollArea>
        </DataGridContainer>
        <DataGridPagination />
      </div>
    </DataGrid>
  );
}
