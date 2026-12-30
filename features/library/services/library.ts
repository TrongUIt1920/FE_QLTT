import axios, { type AxiosAdapter, type AxiosRequestConfig } from "axios";
import { AppApiError, normalizeApiError } from "@/services/api/api-error";
import { getPublicEnv } from "@/utils/env";
import type { Login } from "../schemas/library";
import type {
  Account,
  Backup,
  Catalog,
  CatalogBook,
  Command,
  DeskLoan,
  Filters,
  ImportResult,
  Library,
  Meta,
  Restore,
  Staff,
} from "../types";
import type { Report, ReportPage } from "../reports";

export type Desk = Omit<Library, "loans" | "staff" | "books" | "copies"> & {
  books: CatalogBook[];
  copies: (Library["copies"][number] & { available: boolean; borrowed: boolean })[];
  staff: Account[];
  loans: DeskLoan[];
  issuers: Pick<Staff, "id" | "name">[];
};
type Envelope<T> = { data: T };
type Session = { accessToken: string; expiresAt: string; staff: Account };
const resources = {
  saveBook: "books",
  saveCopy: "copies",
  saveStaff: "staff",
  saveReader: "readers",
} as const;
const TIMEOUT_MS = 15000;
const MS_PER_SECOND = 1000;
export function createLibraryService(adapter?: AxiosAdapter) {
  const http = axios.create({
    adapter,
    baseURL: getPublicEnv().NEXT_PUBLIC_API_BASE_URL,
    timeout: TIMEOUT_MS,
  });
  let token: string | undefined;
  let lifetime = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let expire: ((expired: boolean) => void) | undefined;
  let retryAt = 0;
  function clear(expired = false) {
    clearTimeout(timer);
    lifetime.abort();
    lifetime = new AbortController();
    token = undefined;
    expire?.(expired);
    expire = undefined;
  }
  async function request<T>(config: AxiosRequestConfig, internal = true, signal?: AbortSignal) {
    const session = lifetime;
    if (internal && !token) throw new Error("Vui lòng đăng nhập.");
    if (Date.now() < retryAt) throw new Error("Quá nhiều yêu cầu. Vui lòng thử lại sau.");
    try {
      const result = await http.request<T>({
        ...config,
        headers: internal ? { Authorization: "Bearer " + token } : undefined,
        signal: internal
          ? signal
            ? AbortSignal.any([session.signal, signal])
            : session.signal
          : signal,
      });
      return result.data;
    } catch (error) {
      const normalized = normalizeApiError(error);
      const { status } = normalized;
      let { requestId, code } = normalized;
      let details = normalized.details;
      let message = normalized.message;
      if (axios.isAxiosError(error)) {
        let problem = error.response?.data;
        if (problem instanceof Blob) problem = await problem.text();
        if (typeof problem === "string") {
          try {
            problem = JSON.parse(problem);
          } catch {
            problem = undefined;
          }
        }
        if (typeof problem?.requestId === "string") requestId = problem.requestId;
        if (typeof problem?.code === "string") code = problem.code;
        if (typeof problem?.detail === "string") message = problem.detail;
        if (Array.isArray(problem?.errors)) {
          details = problem.errors;
          message +=
            " " +
            problem.errors
              .map(({ field, code }: { field: string; code: string }) => field + " (" + code + ")")
              .join(", ");
        }
        if (status === 429) {
          const retry = error.response?.headers["retry-after"];
          if (retry)
            retryAt = Number.isFinite(Number(retry))
              ? Date.now() + Number(retry) * MS_PER_SECOND
              : Date.parse(retry);
        }
      }
      if (status === 401 && internal && session === lifetime) clear(true);
      if (requestId) message += " · " + requestId;
      // Axios errors can retain the Authorization header and the login body.
      throw new AppApiError({ message, status, code, details, requestId });
    }
  }
  async function execute(command: Exclude<Command, { action: "import" }>, original?: object) {
    if (command.action === "remove") {
      await request({ url: "/" + command.kind + "/" + command.id, method: "DELETE" });
      return "";
    }
    if (command.action === "borrow" || command.action === "return") {
      const borrow = command.action === "borrow";
      const result = await request<Envelope<DeskLoan>>({
        method: "POST",
        url: borrow ? "/loans" : "/loans/" + command.id + "/returns",
        data: borrow
          ? command.value
          : command.copyIds
            ? { copyIds: command.copyIds }
            : { all: true },
      });
      return result.data.id;
    }
    const kind = command.action === "saveName" ? command.kind : resources[command.action];
    const { id, ...fields } = command.value;
    const before = new Map(Object.entries(original ?? {}));
    const body = Object.fromEntries(
      Object.entries(fields).filter(
        ([key, value]) =>
          !(key === "password" && !value) &&
          (!command.editing || JSON.stringify(value) !== JSON.stringify(before.get(key))),
      ),
    );
    if (command.editing && !Object.keys(body).length) return id;
    await request({
      method: command.editing ? "PATCH" : "POST",
      url: "/" + kind + (command.editing ? "/" + id : ""),
      data: command.editing || kind === "publishers" ? body : { id, ...body },
    });
    return id;
  }
  return {
    catalog: async (params: Filters = {}, signal?: AbortSignal) => {
      const { data, meta } = await request<Envelope<Omit<Catalog, "meta">> & { meta: Meta }>(
        { url: "/catalog", params },
        false,
        signal,
      );
      return { ...data, meta };
    },
    book: async (id: string, signal: AbortSignal) =>
      (await request<Envelope<CatalogBook>>({ url: "/catalog/" + id }, false, signal)).data,
    login: async (data: Login, onExpire: (expired: boolean) => void) => {
      const result = await request<Envelope<Session>>(
        { url: "/auth/login", method: "POST", data },
        false,
      );
      clear();
      token = result.data.accessToken;
      expire = onExpire;
      timer = setTimeout(
        () => clear(true),
        Math.max(0, Date.parse(result.data.expiresAt) - Date.now()),
      );
      return result.data.staff;
    },
    session: async (signal?: AbortSignal) =>
      token ? (await request<Envelope<Account>>({ url: "/auth/me" }, true, signal)).data : null,
    logout: async () => {
      const current = lifetime;
      try {
        await request({ url: "/auth/logout", method: "POST" });
      } finally {
        if (current === lifetime) clear();
      }
    },
    desk: async (signal?: AbortSignal) =>
      (await request<Envelope<Desk>>({ url: "/desk" }, true, signal)).data,
    execute,
    report: (type: Report, params: Filters, signal: AbortSignal) =>
      request<ReportPage>({ url: "/reports/" + type, params }, true, signal),
    csv: (type: Report | "readerList", params: Filters, signal: AbortSignal) =>
      request<Blob>(
        {
          url: type === "readerList" ? "/readers/export" : "/reports/" + type + "/export",
          params,
          responseType: "blob",
        },
        true,
        signal,
      ),
    importReaders: async ({ file, dryRun }: { file: File; dryRun: boolean }) => {
      const current = lifetime;
      const csv = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      current.signal.throwIfAborted();
      return (
        await request<Envelope<ImportResult>>({
          url: "/readers/import",
          method: "POST",
          data: { csv, dryRun },
        })
      ).data;
    },
    backups: async (signal: AbortSignal) =>
      (await request<Envelope<Backup[]>>({ url: "/backups" }, true, signal)).data,
    backup: async () => (await request<Envelope<Backup>>({ url: "/backups", method: "POST" })).data,
    restore: async (name: string) =>
      (
        await request<Envelope<Restore>>({
          url: "/backups/restore",
          method: "POST",
          data: { name, confirm: true },
        })
      ).data,
  };
}
export const library = createLibraryService();
