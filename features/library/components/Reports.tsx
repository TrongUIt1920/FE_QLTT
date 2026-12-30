import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/Button";
import { useFilters } from "../navigation";
import { conditions, reportSchema, MAX_SEARCH_LENGTH } from "../schemas/library";
import { displayDate, today } from "../domain";
import { useReport, useExport, usePrint } from "../hooks/use-library";
import {
  columns,
  reportRows,
  reportLabels,
  totals,
  type Report,
  type ReportPage,
} from "../reports";
import type { Desk } from "../services/library";
import { download, Panels, Ledger } from "./DeskControls";
import { QueryState } from "./QueryState";
interface Props {
  data: Desk;
  admin: boolean;
}

const PAGE_SIZE = 10;
const MAX_TOP = 2147483647;
const filters = {
  inventory: ["genreId", "publisherId", "condition"],
  circulation: ["from", "to"],
  readers: ["from", "to", "readerId"],
  late: ["readerId", "minLateDays"],
  popular: ["from", "to", "genreId", "top"],
} as const;
function printReport(type: Report, result: ReportPage) {
  const frame = document.createElement("iframe");
  frame.className = "absolute size-0 border-0";
  document.body.append(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }
  doc.title = reportLabels[type];
  const heading = doc.createElement("h1");
  heading.textContent = doc.title;
  const table = doc.createElement("table");
  doc.body.append(heading, table);
  const add = (row: HTMLTableRowElement, values: (string | number)[]) =>
    values.forEach((v) => {
      row.insertCell().textContent = String(v);
    });
  add(table.createTHead().insertRow(), Object.values(columns[type]));
  const body = table.createTBody();
  for (const row of reportRows(type, result)) add(body.insertRow(), row.cells);
  add(body.insertRow(), totals(type, result));
  win.onafterprint = () => frame.remove();
  win.print();
}
function ReportTable({ type, data, admin }: Props & { type: Report }) {
  const { params, change } = useFilters();
  const fields = ["q", ...filters[type]];
  const values = Object.fromEntries(fields.map((k) => [k, params.get(k) ?? ""]));
  const active = Object.fromEntries(Object.entries(values).filter(([, v]) => v));
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(reportSchema), values: { ...values, q: values.q } });
  const page = Number(params.get("page")) || 1;
  const pageSize = Number(params.get("pageSize")) || PAGE_SIZE;
  const query = useReport(type, { ...active, page, pageSize });
  const csv = useExport();
  const print = usePrint();
  const busy = csv.isPending || print.isPending;
  const day = today();
  const result = query.data;
  const headers = useMemo(() => Object.values(columns[type]), [type]);
  const rows = useMemo(() => (result ? reportRows(type, result) : []), [type, result]);
  const error = csv.error ?? print.error;
  const inputClass = "block h-10 max-w-full rounded-md border border-default bg-surface px-3";
  return (
    <>
      <p className="mb-4 text-sm text-muted">
        Ngày thống kê {displayDate(day)} ·{" "}
        {type === "late" ? "Mỗi dòng là một cuốn chưa trả" : "Đơn vị tính theo cuốn sách"}
      </p>
      <form
        className="mb-4 flex flex-wrap items-end gap-3 text-sm"
        onSubmit={handleSubmit((v) => change(v))}
      >
        <label>
          Lọc báo cáo
          <input className={inputClass} maxLength={MAX_SEARCH_LENGTH} {...register("q")} />
        </label>
        {filters[type].map((k) => {
          if (k === "from" || k === "to")
            return (
              <label key={k}>
                {k === "from" ? "Từ ngày" : "Đến ngày"}
                <input className={inputClass} type="date" {...register(k)} />
              </label>
            );
          if (k === "minLateDays" || k === "top")
            return (
              <label key={k}>
                {k === "top" ? "Số đầu sách" : "Số ngày trễ tối thiểu"}
                <input
                  className={inputClass}
                  type="number"
                  min={k === "top" ? 1 : 0}
                  max={k === "top" ? MAX_TOP : undefined}
                  {...register(k)}
                />
              </label>
            );
          const options =
            k === "genreId"
              ? data.genres
              : k === "publisherId"
                ? data.publishers
                : k === "readerId"
                  ? data.readers
                  : conditions.map((id) => ({ id, name: id }));
          return (
            <label className="max-w-full" key={k}>
              {
                {
                  genreId: "Thể loại",
                  publisherId: "Nhà xuất bản",
                  readerId: "Độc giả",
                  condition: "Tình trạng",
                }[k]
              }
              <select className={inputClass} {...register(k)}>
                <option value="">Tất cả</option>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {k === "readerId" ? o.id + " · " : ""}
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
        <Button type="submit">Áp dụng</Button>
        {Object.values(errors).map((e) => (
          <span role="alert" key={e.message}>
            {e.message}
          </span>
        ))}
      </form>
      {query.isError || !result ? (
        <QueryState query={query} />
      ) : (
        <>
          <div className="mb-3 flex items-center gap-3">
            <span className="text-sm text-muted">{result.meta.total} dòng</span>
            {admin && (
              <>
                <Button
                  variant="outline"
                  disabled={busy}
                  isLoading={csv.isPending}
                  onClick={() =>
                    csv.mutate(
                      { type, params: active },
                      { onSuccess: (b) => download(reportLabels[type] + "-" + day, b) },
                    )
                  }
                >
                  Xuất CSV
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  isLoading={print.isPending}
                  onClick={() =>
                    print.mutate(
                      { type, params: active },
                      { onSuccess: (r) => printReport(type, r) },
                    )
                  }
                >
                  In
                </Button>
              </>
            )}
          </div>
          {error && <p role="alert">{error.message}</p>}
          <Ledger
            rows={rows}
            headers={headers}
            serverPage={{
              total: result.meta.total,
              pageIndex: result.meta.page - 1,
              pageSize: result.meta.pageSize,
              onChange: (index, size) =>
                change({ page: String(index + 1), pageSize: String(size) }),
            }}
          />
          <p className="p-3 text-sm font-medium">
            {totals(type, result).map((v, i) =>
              v === "" ? null : (
                <span className="mr-4 inline-block" key={i}>
                  {i ? headers[i] + " · " : ""}
                  {v}
                </span>
              ),
            )}
          </p>
        </>
      )}
    </>
  );
}
export function Reports(props: Props) {
  return (
    <Panels labels={reportLabels}>
      {(type) => <ReportTable key={type} {...props} type={type} />}
    </Panels>
  );
}
