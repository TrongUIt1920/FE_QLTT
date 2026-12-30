import type { BookInput, Copy, LoanInput, Named, Reader, StaffInput } from "./schemas/library";

export type Staff = Omit<StaffInput, "password">;
export interface Book extends Omit<BookInput, "publisher"> {
  publisherId: string;
}
export interface Loan extends Omit<LoanInput, "copyIds"> {
  id: string;
  staffId: string;
  items: { copyId: string; returned: string | null }[];
}
export interface Library {
  books: Book[];
  genres: Named[];
  authors: Named[];
  publishers: Named[];
  copies: Copy[];
  loans: Loan[];
  readers: Reader[];
  staff: Staff[];
}
export type CatalogBook = BookInput & {
  author: string;
  publisherId: string;
  genres: string[];
  total: number;
  available: number;
};
export type Catalog = { books: CatalogBook[]; genres: Named[]; publishers: Named[]; meta: Meta };
export type Meta = { page: number; pageSize: number; total: number; totalPages: number };
export type Filters = Record<string, string | number | boolean | undefined>;
export type Account = Staff & { hasAccount: boolean };
export type DeskLoan = Omit<Loan, "items"> & {
  status: "open" | "partial" | "closed";
  overdue: boolean;
  lateDays: number;
  items: (Loan["items"][number] & { lateDays: number; title: string })[];
};
export type Backup = { name: string; createdAt: string; bytes: number };
export type Restore = {
  database: string;
  counts: { tableName: string; current: number; restored: number }[];
};
export type ImportResult = {
  valid: boolean;
  rows: number;
  imported: number;
  errors: { line: number; field: string; message: string }[];
};
export type Inventory = "books" | "genres" | "authors" | "publishers" | "copies";
export type Command =
  | { action: "saveBook"; value: BookInput; editing: boolean }
  | { action: "saveCopy"; value: Copy; editing: boolean }
  | {
      action: "saveName";
      kind: "genres" | "authors" | "publishers";
      value: Named;
      editing: boolean;
    }
  | { action: "remove"; kind: Inventory; id: string }
  | { action: "saveReader"; value: Reader; editing: boolean }
  | { action: "saveStaff"; value: StaffInput; editing: boolean }
  | { action: "borrow"; value: LoanInput }
  | { action: "return"; id: string; copyIds?: string[] }
  | { action: "import"; csv: string };
