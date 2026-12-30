import {
  borrowedIds,
  catalogOf,
  displayDate,
  lateDays,
  lookup,
  outstanding,
  titleOf,
} from "./domain";
import type { Library } from "./types";
export const reportLabels = {
  inventory: "Tồn kho",
  readers: "Mượn theo độc giả",
  late: "Sách quá hạn",
};
export type Report = keyof typeof reportLabels;
export const reportHeaders = {
  inventory: ["Mã", "Đầu sách", "Tổng cuốn", "Đang mượn", "Hư", "Mất", "Có thể mượn"],
  readers: ["Mã", "Họ tên", "Số phiếu", "Lượt mượn (cuốn)", "Đang giữ", "Quá hạn"],
  late: ["Phiếu", "Độc giả", "Mã cuốn", "Tên sách", "Hạn trả", "Ngày trễ"],
};
export function reportRows(data: Library, type: Report, day: string) {
  if (type === "inventory") {
    const busy = borrowedIds(data.loans);
    return catalogOf(data).books.map((book) => {
      const copies = data.copies.filter((c) => c.bookId === book.id);
      return {
        id: book.id,
        cells: [
          book.id,
          book.title,
          book.total,
          copies.filter((c) => busy.has(c.id)).length,
          copies.filter((c) => c.condition === "Hư").length,
          copies.filter((c) => c.condition === "Mất").length,
          book.available,
        ],
      };
    });
  }
  if (type === "readers") {
    return data.readers.map((reader) => {
      const loans = data.loans.filter((loan) => loan.readerId === reader.id);
      const late = loans.filter((loan) => loan.due < day).flatMap(outstanding);
      return {
        id: reader.id,
        cells: [
          reader.id,
          reader.name,
          loans.length,
          loans.flatMap((l) => l.items).length,
          loans.flatMap(outstanding).length,
          late.length,
        ],
      };
    });
  }
  return data.loans
    .filter((loan) => loan.due < day)
    .flatMap((loan) =>
      outstanding(loan).map((item) => ({
        id: item.copyId,
        cells: [
          loan.id,
          loan.readerId + " · " + lookup(data.readers, loan.readerId).name,
          item.copyId,
          titleOf(data, item.copyId),
          displayDate(loan.due),
          lateDays(loan.due, day),
        ],
      })),
    );
}
