import { useMemo } from "react";
import { displayDate, today } from "../domain";
import { reportRows, reportLabels, reportHeaders, type Report } from "../reports";
import type { Desk } from "../services/library";
import { Ledger, Panels } from "./DeskControls";

interface Props {
  data: Desk;
  admin: boolean;
}
function ReportTable({ data, admin, type }: Props & { type: Report }) {
  const day = today();
  const rows = useMemo(() => reportRows(data, type, day), [data, type, day]);
  return (
    <>
      <p className="mb-4 text-sm text-muted">
        Ngày thống kê {displayDate(day)} ·{" "}
        {type === "late" ? "Mỗi dòng là một cuốn chưa trả" : "Đơn vị tính theo cuốn sách"}
      </p>
      <Ledger
        rows={rows}
        headers={reportHeaders[type]}
        search="Lọc báo cáo"
        exportName={admin ? reportLabels[type] + "-" + day : undefined}
      />
    </>
  );
}
export function Reports(props: Props) {
  return <Panels labels={reportLabels}>{(type) => <ReportTable {...props} type={type} />}</Panels>;
}
