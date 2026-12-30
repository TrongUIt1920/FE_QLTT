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
  genres: string[];
  total: number;
  available: number;
};
export type Catalog = { books: CatalogBook[]; genres: Named[] };
export type Inventory = "books" | "genres" | "authors" | "copies";
export type Command =
  | { action: "saveBook"; value: BookInput; editing: boolean }
  | { action: "saveCopy"; value: Copy; editing: boolean }
  | { action: "saveName"; kind: "genres" | "authors"; value: Named; editing: boolean }
  | { action: "remove"; kind: Inventory; id: string }
  | { action: "saveReader"; value: Reader; editing: boolean }
  | { action: "saveStaff"; value: StaffInput; editing: boolean }
  | { action: "borrow"; value: LoanInput }
  | { action: "return"; id: string; copyIds: string[] }
  | { action: "import"; csv: string };
