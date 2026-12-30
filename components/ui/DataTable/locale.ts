import { createContext } from "react";
import type { TablePaginationProps } from "@mui/material/TablePagination";

interface TableMessages {
  count: (rows: number) => string;
  pagination?: Pick<
    TablePaginationProps,
    "labelRowsPerPage" | "labelDisplayedRows" | "getItemAriaLabel"
  >;
}

export const TableLocale = createContext<TableMessages>({
  count: (rows) => rows + " " + (rows === 1 ? "record" : "records"),
});
export const vietnameseTable: TableMessages = {
  count: (rows) => rows + " dòng",
  pagination: {
    labelRowsPerPage: "Số dòng",
    labelDisplayedRows: ({ from, to, count }) => from + "–" + to + " / " + count,
    getItemAriaLabel: (type) =>
      ({ first: "Trang đầu", last: "Trang cuối", next: "Trang sau", previous: "Trang trước" })[
        type
      ],
  },
};
