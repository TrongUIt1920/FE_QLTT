import { type FormEventHandler, type ReactNode, useMemo } from "react";
import { Eye, Pencil, Plus, Trash2, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { DataTable, createDataTableColumnHelper } from "@/components/ui/DataTable";
import { TableLocale, vietnameseTable } from "@/components/ui/DataTable/locale";
import { Tab, Tabs, TabList, TabPanel } from "@/components/ui/Tabs";
import { appToast } from "@/components/common/AppToast";
import { useCommand } from "../hooks/use-library";
import { useFilters } from "../navigation";
import { toCsv } from "../csv";

export function useSave(close: () => void) {
  const mutation = useCommand();
  return {
    pending: mutation.isPending,
    error: mutation.error,
    save: (command: Parameters<typeof mutation.mutate>[0]) =>
      mutation.mutate(command, {
        onSuccess: () => {
          appToast.success("Đã lưu thay đổi.", { position: "bottom-center" });
          close();
        },
      }),
  };
}

interface EditorProps {
  title: string;
  children: ReactNode;
  close: () => void;
  submit: FormEventHandler<HTMLFormElement>;
  pending: boolean;
  error: Error | null;
  label?: string;
}
export function Editor({
  title,
  children,
  close,
  submit,
  pending,
  error,
  label = "Lưu",
}: EditorProps) {
  return (
    <Modal
      open
      title={title}
      closeLabel="Đóng"
      onClose={pending ? () => undefined : close}
      closeDisabled={pending}
    >
      <form className="grid gap-5 pt-2 sm:grid-cols-2" onSubmit={submit} noValidate>
        {children}
        {error && (
          <InlineAlert className="col-span-full" tone="error">
            {error.message}
          </InlineAlert>
        )}
        <div className="col-span-full flex justify-end gap-3">
          <Button variant="outline" disabled={pending} type="button" onClick={close}>
            Hủy
          </Button>
          <Button type="submit" disabled={pending} isLoading={pending}>
            {label}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function Toolbar({
  children,
  label,
  add,
}: {
  children?: ReactNode;
  label: string;
  add: () => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap gap-3 text-sm text-muted">{children}</div>
      <Button onClick={add} startIcon={<Plus size={17} />}>
        {label}
      </Button>
    </div>
  );
}
export function Filter({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: string;
  options: string[];
  change: (v: string) => void;
}) {
  return (
    <select
      aria-label={label}
      className="max-w-full rounded-md border border-default bg-surface p-2 text-foreground focus-visible:outline-brand"
      value={value}
      onChange={(event) => change(event.target.value)}
    >
      <option value="">{label}</option>
      {options.map((v) => (
        <option key={v} value={v}>
          {v}
        </option>
      ))}
    </select>
  );
}
export function Panels<T extends string>({
  labels,
  children,
}: {
  labels: Record<T, string>;
  children: (value: T) => ReactNode;
}) {
  const { params, change } = useFilters();
  const keys = Object.keys(labels).filter((key): key is T => Object.hasOwn(labels, key));
  const selected = keys.find((key) => key === params.get("tab")) ?? keys[0];
  return (
    <Tabs value={selected} onValueChange={(tab) => change({ tab, filter: "" })}>
      <TabList
        aria-label="Phân loại"
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
      >
        {keys.map((key) => (
          <Tab key={key} label={labels[key]} value={key} />
        ))}
      </TabList>
      {keys.map((key) => (
        <TabPanel key={key} value={key}>
          {key === selected && children(key)}
        </TabPanel>
      ))}
    </Tabs>
  );
}

export function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name + ".csv";
  link.click();
  URL.revokeObjectURL(url);
}
export type Row = { id: string; cells: (string | number)[] };
const helper = createDataTableColumnHelper<Row>();
const pageSize = 10;
interface LedgerProps {
  rows: Row[];
  headers: string[];
  search: string;
  view?: (id: string) => void;
  edit?: (id: string) => void;
  remove?: (id: string) => void;
  exportName?: string;
}
export function Ledger({ rows, headers, search, view, edit, remove, exportName }: LedgerProps) {
  const columns = useMemo(() => {
    const values = headers.map((header, index) =>
      helper.accessor((row) => row.cells[index], { id: header, header }),
    );
    const actions = helper.display({
      id: "actions",
      header: "Thao tác",
      enableSorting: false,
      cell: ({
        row: {
          original: { id },
        },
      }) => (
        <div className="flex gap-1">
          {view && (
            <IconButton aria-label={"Xem " + id} onClick={() => view(id)}>
              <Eye size={18} />
            </IconButton>
          )}
          {edit && (
            <IconButton aria-label={"Sửa " + id} onClick={() => edit(id)}>
              <Pencil size={17} />
            </IconButton>
          )}
          {remove && (
            <IconButton aria-label={"Xóa " + id} onClick={() => remove(id)}>
              <Trash2 size={17} />
            </IconButton>
          )}
        </div>
      ),
    });
    const csv = helper.display({
      id: "actions",
      enableSorting: false,
      header: ({ table }) => {
        const filtered = table.getFilteredRowModel().rows;
        return (
          <Button
            variant="text"
            color="primary"
            className="whitespace-nowrap"
            disabled={!filtered.length}
            startIcon={<Download size={16} />}
            onClick={() =>
              download(
                exportName ?? "bao-cao",
                toCsv([headers, ...filtered.map((row) => row.original.cells)]),
              )
            }
          >
            Xuất CSV
          </Button>
        );
      },
    });
    if (exportName) return helper.columns([...values, csv]);
    if (view || edit || remove) return helper.columns([...values, actions]);
    return helper.columns(values);
  }, [headers, view, edit, remove, exportName]);
  return (
    <TableLocale value={vietnameseTable}>
      <DataTable
        columns={columns}
        data={rows}
        globalFilterPlaceholder={search}
        initialPageSize={pageSize}
        emptyMessage="Không có dữ liệu phù hợp."
      />
    </TableLocale>
  );
}
