import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { appToast } from "@/components/common/AppToast";
import { AppApiError } from "@/services/api/api-error";
import {
  backupOptions,
  bookOptions,
  catalogOptions,
  csvOptions,
  printOptions,
  deskOptions,
  libraryKeys,
  reportOptions,
  userOptions,
} from "../queries/library";
import { library } from "../services/library";
import type { Filters } from "../types";
import type { Report } from "../reports";
import type { Login } from "../schemas/library";
export const useCatalog = (params: Filters) => useQuery(catalogOptions(params));
export const useBook = (id: string) => useQuery(bookOptions(id));
export const useSession = () => useQuery(userOptions());
export const useDesk = () => useQuery(deskOptions());
export const useBackups = () => useQuery(backupOptions());
export const useReport = (type: Report, params: Filters) => useQuery(reportOptions(type, params));
function forget(client: QueryClient) {
  void client.cancelQueries({ queryKey: libraryKeys.user() });
  client.setQueryData(userOptions().queryKey, null);
  client.removeQueries({ queryKey: libraryKeys.internal });
}
export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (input: Login) =>
      library.login(input, (expired) => {
        forget(client);
        if (expired) appToast.error("Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại.");
      }),
    gcTime: 0,
    onSuccess: (user) => {
      forget(client);
      client.setQueryData(userOptions().queryKey, user);
    },
  });
}
export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: library.logout,
    onError: () =>
      appToast.error("Đã xóa phiên trên máy. Không xác nhận được việc thu hồi phiên trên máy chủ."),
    onSettled: () => forget(client),
  });
}
function refresh(client: QueryClient, catalog = false) {
  const keys = [
    libraryKeys.desk(),
    libraryKeys.reports(),
    ...(catalog ? [libraryKeys.catalog()] : []),
  ];
  return Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
}
export function useCommand() {
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: ({
      command,
      original,
    }: {
      command: Parameters<typeof library.execute>[0];
      original?: object;
    }) => library.execute(command, original),
    gcTime: 0,
    onSettled: async (_, error, { command }) => {
      if (error && !(error instanceof AppApiError && [404, 409].includes(error.status ?? 0)))
        return;
      if (command.action === "saveStaff")
        await client.invalidateQueries({ queryKey: libraryKeys.user() });
      await refresh(client, command.action !== "saveStaff" && command.action !== "saveReader");
    },
  });
}
export function useImport() {
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: library.importReaders,
    gcTime: 0,
    onSuccess: async (result, { dryRun }) => {
      if (!dryRun && result.valid) await refresh(client);
    },
  });
}
export function useBackup() {
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: library.backup,
    gcTime: 0,
    onSuccess: () => client.invalidateQueries({ queryKey: libraryKeys.backups() }),
  });
}
export const useRestore = () =>
  useMutation({ networkMode: "always", mutationFn: library.restore, retry: false, gcTime: 0 });
export function useExport() {
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    gcTime: 0,
    mutationFn: ({ type, params = {} }: { type: Report | "readerList"; params?: Filters }) =>
      client.fetchQuery(csvOptions(type, params)),
  });
}
export function usePrint() {
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    gcTime: 0,
    mutationFn: ({ type, params }: { type: Report; params: Filters }) =>
      client.fetchQuery(printOptions(type, params)),
  });
}
