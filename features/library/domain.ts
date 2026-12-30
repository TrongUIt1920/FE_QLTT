import type { Library, Loan } from "./types";
import type { Copy } from "./schemas/library";
const MS_PER_DAY = 86_400_000;
const dayFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
export const today = () => dayFormatter.format(new Date());
export const displayDate = (date: string) => date.split("-").reverse().join("/");
export const shiftDate = (date: string, days: number) =>
  new Date(Date.parse(date) + days * MS_PER_DAY).toISOString().split("T")[0];
export const lateDays = (due: string, end: string) =>
  Math.max(0, (Date.parse(end) - Date.parse(due)) / MS_PER_DAY);
export const normalize = (value: string) =>
  value.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
export function lookup<T extends { id: string }>(rows: T[], id: string) {
  const item = rows.find((row) => row.id === id);
  if (!item) throw new Error("Không tìm thấy mã " + id + ".");
  return item;
}
export function nextId(prefix: string, rows: { id: string }[], width = 3) {
  const numbers = rows
    .filter((r) => r.id.startsWith(prefix))
    .map((row) => Number(row.id.slice(prefix.length)))
    .filter(Number.isInteger);
  return prefix + String(Math.max(0, ...numbers) + 1).padStart(width, "0");
}
export const outstanding = <T extends Loan["items"][number]>(loan: { items: T[] }) =>
  loan.items.filter((item) => !item.returned);
export const statuses = {
  open: "Chưa trả",
  partial: "Đã trả một phần",
  closed: "Đã trả đủ",
  overdue: "Quá hạn",
} as const;
export function loanStatus(loan: Loan) {
  const count = outstanding(loan).length;
  return !count ? statuses.closed : count === loan.items.length ? statuses.open : statuses.partial;
}
export function borrowedIds(loans: Loan[]) {
  return new Set(loans.flatMap((loan) => outstanding(loan).map((item) => item.copyId)));
}
export function canBorrow(copy: Copy, busy: Set<string>) {
  return copy.condition === "Tốt" && !busy.has(copy.id);
}
export function catalogOf(data: Library) {
  const busy = borrowedIds(data.loans);
  return {
    genres: data.genres,
    books: data.books.map(({ publisherId, ...book }) => {
      const copies = data.copies.filter((copy) => copy.bookId === book.id);
      return {
        ...book,
        publisherId,
        author: lookup(data.authors, book.authorId).name,
        publisher: lookup(data.publishers, publisherId).name,
        genres: book.genreIds.map((id) => lookup(data.genres, id).name),
        total: copies.length,
        available: copies.filter((copy) => canBorrow(copy, busy)).length,
      };
    }),
  };
}
export const titleOf = (data: Library, copyId: string) =>
  lookup(data.books, lookup(data.copies, copyId).bookId).title;
