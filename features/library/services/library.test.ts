import { AxiosError, type AxiosAdapter } from "axios";
import { describe, it, expect, vi } from "vitest";
import { makeQueryClient } from "@/services/query/query-client";
import { printOptions } from "../queries/library";
import { library, createLibraryService } from "./library";
import { testApi } from "../testing/api";
import { fixtures } from "../testing/fixtures";
import { loanSchema, staffSchema } from "../schemas/library";
import { parseReaders, readerCsv, toCsv } from "../csv";
import { reportRows, totals } from "../reports";

const day = "2026-12-30";
const loan = { readerId: "DG011", borrowed: day, due: day, copyIds: ["C001", "C003"] };
const credentials = () => ({ username: "admin", password: crypto.randomUUID() });
function setup() {
  const { adapter } = testApi();
  const calls: { path?: string; method?: string; body: unknown; authorized: boolean }[] = [];
  let status = 0;
  const transport: AxiosAdapter = async (config) => {
    const path = config.url;
    calls.push({
      path,
      method: config.method,
      body: path === "/auth/login" ? undefined : JSON.parse(config.data || "null"),
      authorized: config.headers.has("Authorization"),
    });
    if (status)
      throw new AxiosError("failure", undefined, config, null, {
        config,
        headers: {},
        status,
        statusText: "",
        data: {
          code: "FAIL",
          detail: "Lỗi",
          requestId: "abc",
          errors: [{ field: "id", code: "INVALID" }],
        },
      });
    if (
      path === "/backups/restore" ||
      path === "/publishers" ||
      path === "/staff" ||
      path === "/backups" ||
      path?.endsWith("/export")
    )
      return { config, headers: {}, status: 200, statusText: "", data: { data: {} } };
    return adapter(config);
  };
  const service = createLibraryService(transport);
  const expire = vi.fn();
  const login = () => service.login(credentials(), expire);
  return {
    service,
    calls,
    login,
    expire,
    fail: (value: number) => {
      status = value;
    },
  };
}
describe("IE103 HTTP", () => {
  it("keeps the catalog public and removes access on logout", async () => {
    const { service, login, calls, expire } = setup();
    await expect(service.desk()).rejects.toThrow("đăng nhập");
    await login();
    await service.desk();
    const catalog = await service.catalog();
    expect(catalog.books.find((b) => b.id === "S012")?.total).toBe(0);
    expect(calls.map((c) => c.authorized)).toEqual([false, true, false]);
    await service.logout();
    expect(expire).toHaveBeenCalledOnce();
    expect(await service.session()).toBeNull();
  });
  it("distinguishes failed login, forbidden and invalid sessions without retry", async () => {
    const { service, login, calls, expire, fail } = setup();
    await login();
    fail(401);
    await expect(login()).rejects.toMatchObject({ status: 401 });
    fail(403);
    await expect(service.desk()).rejects.toMatchObject({
      code: "FAIL",
      status: 403,
      requestId: "abc",
      details: [{ field: "id", code: "INVALID" }],
    });
    expect(expire).not.toHaveBeenCalled();
    fail(401);
    await expect(service.desk()).rejects.toMatchObject({ status: 401 });
    expect(expire).toHaveBeenCalledOnce();
    expect(await service.session()).toBeNull();
    expect(calls).toHaveLength(4);
  });
  it("sends only changed staff fields, allows profiles and resets passwords", async () => {
    const { service, login, calls } = setup();
    await login();
    const value = staffSchema.parse({ ...fixtures.staff[1], password: "" });
    await service.execute({ action: "saveStaff", value, editing: false });
    expect(calls.at(-1)?.body).not.toHaveProperty("password");
    await service.execute(
      { action: "saveStaff", value: { ...value, role: "ADMIN" }, editing: true },
      value,
    );
    expect(calls.at(-1)?.body).toEqual({ role: "ADMIN" });
    const password = crypto.randomUUID();
    await service.execute(
      { action: "saveStaff", value: { ...value, password }, editing: true },
      value,
    );
    expect(Object.keys(calls.at(-1)?.body ?? {})).toEqual(["password"]);
  });
  it("uses publisher names, full genre lists, and protects referenced records", async () => {
    const { service, login, calls } = setup();
    await login();
    for (const [kind, id] of [
      ["authors", "TG01"],
      ["genres", "TL01"],
      ["books", "S001"],
      ["copies", "C001"],
    ] as const)
      await expect(service.execute({ action: "remove", kind, id })).rejects.toMatchObject({
        status: 409,
      });
    await service.execute({
      action: "saveName",
      kind: "publishers",
      editing: false,
      value: { id: "", name: "UIT" },
    });
    expect(calls.at(-1)?.body).toEqual({ name: "UIT" });
    const book = (await service.desk()).books[0];
    await service.execute(
      {
        action: "saveBook",
        value: { ...book, publisher: "UIT", genreIds: ["TL01", "TL02"] },
        editing: true,
      },
      book,
    );
    expect(calls.at(-1)).toMatchObject({
      method: "patch",
      path: "/books/S001",
      body: { publisher: "UIT", genreIds: ["TL01", "TL02"] },
    });
  });
  it("allows same-day loans, rejects duplicate and empty copy sets and uses the returned id", async () => {
    const { service, login, calls } = setup();
    await login();
    for (const copyIds of [[], ["C001", "C001"]])
      expect(loanSchema.safeParse({ ...loan, copyIds }).success).toBe(false);
    expect(loanSchema.safeParse({ ...loan, due: "2026-12-29" }).success).toBe(false);
    const id = await service.execute({
      action: "borrow",
      value: loanSchema.parse({ ...loan, borrowed: "2026-12-29", due: "2026-12-29" }),
    });
    expect(id).toBe("PM016");
    await service.execute({ action: "return", id, copyIds: ["C001"] });
    expect(calls.at(-1)?.body).toEqual({ copyIds: ["C001"] });
    await service.execute({ action: "return", id });
    expect(calls.at(-1)).toMatchObject({ path: "/loans/PM016/returns", body: { all: true } });
  });
  it("renders server totals even for a zero-count row", () => {
    const page = {
      data: [{ id: "S012", title: "A", total: 0, borrowed: 0, damaged: 0, lost: 0, available: 0 }],
      summary: { total: 27 },
      meta: { page: 1, pageSize: 1, total: 12, totalPages: 12 },
    };
    expect(reportRows("inventory", page)[0].cells.slice(2)).toEqual([0, 0, 0, 0, 0]);
    expect(totals("inventory", page)[2]).toBe(27);
  });
  it("round trips Vietnamese CSV with quotes, commas, newlines and leading zeros", () => {
    const rows = [{ ...fixtures.readers[0], address: 'Khu "A", Thủ Đức\nTP.HCM' }];
    expect(parseReaders(readerCsv(rows), [], day)).toEqual(rows);
    expect(toCsv([["=cmd()"]])).toContain("'=cmd()");
    expect(() => parseReaders("invalid", [], day)).toThrow("Dòng 1");
    expect(() => parseReaders(readerCsv([]), [], day)).toThrow("chưa có");
  });
  it("posts no backup body and confirms only the selected name", async () => {
    const { service, login, calls } = setup();
    await login();
    await service.backup();
    expect(calls.at(-1)).toMatchObject({ method: "post", body: null });
    const name = "IE103_" + "a".repeat(32) + ".bak";
    await service.restore(name);
    expect(calls.at(-1)?.body).toEqual({ name, confirm: true });
  });
});

it("fetches every print page using identical filters and preserves the server summary", async () => {
  const report = vi.spyOn(library, "report").mockImplementation(async (_, params) => ({
    data: [{ id: String(params.page) }],
    meta: { page: Number(params.page), pageSize: 200, totalPages: 2, total: 2 },
    summary: { total: 100 },
  }));
  try {
    const result = await makeQueryClient().fetchQuery(
      printOptions("inventory", { publisherId: "NXB001" }),
    );
    expect(result.data).toEqual([{ id: "1" }, { id: "2" }]);
    expect(result.summary.total).toBe(100);
    expect(report.mock.calls.map((call) => call[1])).toEqual(
      [1, 2].map((page) => ({ publisherId: "NXB001", page, pageSize: 200 })),
    );
  } finally {
    report.mockRestore();
  }
});
it("aborts private requests at expiry and prevents later access", async () => {
  vi.useFakeTimers();
  try {
    const adapter = testApi().adapter;
    const service = createLibraryService(async (config) => {
      if (config.url !== "/desk") return adapter(config);
      return new Promise((_, reject) =>
        config.signal?.addEventListener?.("abort", () => reject(new Error("aborted"))),
      );
    });
    const expire = vi.fn();
    await service.login(credentials(), expire);
    const pending = expect(service.desk()).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(3600000);
    await pending;
    expect(expire).toHaveBeenCalledOnce();
    expect(await service.session()).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
