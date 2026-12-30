import { queryOptions } from "@tanstack/react-query";
import { library } from "../services/library";

export const libraryKeys = {
  all: ["library"] as const,
  catalog: () => [...libraryKeys.all, "catalog"] as const,
  user: () => [...libraryKeys.all, "session"] as const,
  desk: () => [...libraryKeys.all, "desk"] as const,
};
export const catalogOptions = () =>
  queryOptions({ queryKey: libraryKeys.catalog(), queryFn: library.catalog });
export const userOptions = () =>
  queryOptions({ queryKey: libraryKeys.user(), queryFn: library.session });
export const deskOptions = () =>
  queryOptions({ queryKey: libraryKeys.desk(), queryFn: library.desk });
