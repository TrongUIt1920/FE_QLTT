import type { ColumnDef, RowData } from "@tanstack/react-table";
import type { ReactNode } from "react";

import type { dataTableFeatures } from "./features";

export type DataTableColumnDef<TData extends RowData> = ColumnDef<typeof dataTableFeatures, TData>;

export interface DataTableProps<TData extends RowData> {
  columns: Array<DataTableColumnDef<TData>>;
  data: TData[];
  emptyMessage?: ReactNode;
  error?: ReactNode;
  globalFilterPlaceholder?: string;
  initialPageSize?: number;
  isLoading?: boolean;
  pageSizeOptions?: number[];
  /** The caller supplies one filtered page and owns the search form. */
  serverPage?: {
    pageIndex: number;
    pageSize: number;
    total: number;
    onChange: (pageIndex: number, pageSize: number) => void;
  };
}
