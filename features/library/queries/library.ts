import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { library } from "../services/library";
import type { Filters } from "../types";
import type { Report } from "../reports";
const root = ["library"] as const;
const internal = [...root, "private"] as const;
export const libraryKeys = {
  all: root,
  internal,
  catalog: () => [...root, "catalog"] as const,
  user: () => [...root, "session"] as const,
  desk: () => [...internal, "desk"] as const,
  reports: () => [...internal, "reports"] as const,
  backups: () => [...internal, "backups"] as const,
};
// Fill complete rows at every catalog breakpoint (2, 3, 4 or 6 columns).
const CATALOG_PAGE_SIZE = 24;
export const catalogOptions = (filters: Filters = {}) => {
  const params = { page: 1, ...filters, pageSize: CATALOG_PAGE_SIZE };
  return queryOptions({
    queryKey: [...libraryKeys.catalog(), params],
    queryFn: ({ signal }) => library.catalog(params, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
};
export const bookOptions = (id: string) =>
  queryOptions({
    queryKey: [...libraryKeys.catalog(), id],
    queryFn: ({ signal }) => library.book(id, signal),
    retry: false,
    staleTime: 0,
  });
export const userOptions = () =>
  queryOptions({
    queryKey: libraryKeys.user(),
    queryFn: ({ signal }) => library.session(signal),
    retry: false,
    staleTime: 0,
  });
export const deskOptions = () =>
  queryOptions({
    queryKey: libraryKeys.desk(),
    queryFn: ({ signal }) => library.desk(signal),
    retry: false,
    staleTime: 0,
  });
export const backupOptions = () =>
  queryOptions({
    queryKey: libraryKeys.backups(),
    queryFn: ({ signal }) => library.backups(signal),
    retry: false,
  });
export const reportOptions = (type: Report, params: Filters) =>
  queryOptions({
    queryKey: [...libraryKeys.reports(), type, params],
    queryFn: ({ signal }) => library.report(type, params, signal),
    retry: false,
  });
export const csvOptions = (type: Report | "readerList", params: Filters) =>
  queryOptions({
    queryKey: [...libraryKeys.internal, "csv", type, params],
    queryFn: ({ signal }) => library.csv(type, params, signal),
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });

const PRINT_PAGE_SIZE = 200;
export const printOptions = (type: Report, filters: Filters) =>
  queryOptions({
    queryKey: [...libraryKeys.reports(), type, "print", filters],
    retry: false,
    gcTime: 0,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const params = { ...filters, pageSize: PRINT_PAGE_SIZE };
      const first = await library.report(type, { ...params, page: 1 }, signal);
      const data = [...first.data];
      for (let page = 2; page <= first.meta.totalPages; page++) {
        const next = await library.report(type, { ...params, page }, signal);
        if (next.meta.total !== first.meta.total)
          throw new Error("Dữ liệu đã thay đổi. Vui lòng tải lại báo cáo.");
        data.push(...next.data);
      }
      if (data.length !== first.meta.total) throw new Error("Chưa tải đủ dữ liệu để in.");
      return { ...first, data };
    },
  });
