import { displayDate } from "./domain";
import type { Meta } from "./types";
export const reportLabels = {
  inventory: "Tồn kho",
  circulation: "Mượn trả theo ngày",
  readers: "Mượn theo độc giả",
  late: "Sách quá hạn",
  popular: "Sách mượn nhiều",
};
export type Report = keyof typeof reportLabels;
export type ReportPage = {
  data: Record<string, string | number>[];
  meta: Meta;
  summary: Record<string, number>;
};
const activity = {
  loans: "Số phiếu",
  borrowed: "Lượt mượn (cuốn)",
  returned: "Đã trả",
  holding: "Đang giữ",
};
export const columns = {
  inventory: {
    id: "Mã",
    title: "Đầu sách",
    total: "Tổng cuốn",
    borrowed: "Đang mượn",
    damaged: "Hư",
    lost: "Mất",
    available: "Có thể mượn",
  },
  circulation: { day: "Ngày", ...activity },
  readers: { id: "Mã", name: "Họ tên", ...activity, overdue: "Quá hạn" },
  late: {
    loanId: "Phiếu",
    readerId: "Mã độc giả",
    reader: "Độc giả",
    copyId: "Mã cuốn",
    title: "Tên sách",
    borrowed: "Ngày mượn",
    due: "Hạn trả",
    lateDays: "Ngày trễ",
  },
  popular: { id: "Mã", title: "Tên sách", borrowed: "Lượt mượn" },
};
export function reportRows(type: Report, page: ReportPage) {
  const fields = Object.keys(columns[type]);
  return page.data.map((row, i) => ({
    id: String(i),
    cells: fields.map((k) => {
      const value = row[k];
      return typeof value === "string" && ["day", "borrowed", "due"].includes(k)
        ? displayDate(value)
        : value;
    }),
  }));
}
export function totals(type: Report, page: ReportPage) {
  return Object.keys(columns[type]).map((field, i) =>
    i === 0 ? "Tổng (" + page.meta.total + " dòng)" : (page.summary[field] ?? ""),
  );
}
