import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { createLibraryService, samplePassword } from "./library";
import { lateDays, loanStatus, lookup, statuses } from "../domain";
import { reportRows } from "../reports";
import { readerCsv, parseReaders, toCsv } from "../csv";
import { fixtures } from "./fixtures";
import { loanSchema } from "../schemas/library";

const day = "2026-12-30";
const admin = { username: "admin", password: samplePassword };
const staff = { username: "nhanvien", password: samplePassword };
const loan = { readerId: "DG011", borrowed: day, due: "2027-01-13", copyIds: ["C001", "C003"] };
const reader = { ...fixtures.readers[0], id: "DG013", address: 'Khu "A", Thủ Đức' };
beforeEach(() => vi.useFakeTimers({ now: new Date(day) }));
afterEach(() => {
  vi.useRealTimers();
});

describe("library demo", () => {
  it("only returns public metadata for guests and checks each role", async () => {
    const service = createLibraryService();
    expect(Object.keys(await service.catalog()).sort()).toEqual(["books", "genres"]);
    await expect(service.desk()).rejects.toThrow("đăng nhập");
    await expect(service.login({ ...staff, password: "incorrect" })).rejects.toThrow("chưa đúng");
    await service.login(staff);
    expect((await service.desk()).staff).toEqual([]);
    await expect(service.execute({ action: "import", csv: readerCsv([reader]) })).rejects.toThrow(
      "quản trị",
    );
    await expect(
      service.execute({
        action: "saveStaff",
        editing: true,
        value: { ...fixtures.staff[0], password: "" },
      }),
    ).rejects.toThrow("quản trị");
    await service.logout();
    expect(await service.session()).toBeNull();
    await expect(service.execute({ action: "borrow", value: loan })).rejects.toThrow("đăng nhập");
  });
  it("adds, updates and resets accounts without exposing a password in responses", async () => {
    const service = createLibraryService();
    await service.login(admin);
    const employee = {
      ...fixtures.staff[1],
      id: "NV11",
      username: "manager",
      password: "example1234",
    };
    await service.execute({ action: "saveStaff", editing: false, value: employee });
    await service.execute({
      action: "saveStaff",
      editing: true,
      value: { ...employee, password: "changed123", role: "ADMIN" },
    });
    await service.logout();
    await expect(service.login(employee)).rejects.toThrow("chưa đúng");
    const user = await service.login({ username: employee.username, password: "changed123" });
    expect(user.role).toBe("ADMIN");
    expect(user).not.toHaveProperty("password");
  });
  it("manages references, authors, genres, titles and individual copies", async () => {
    const service = createLibraryService();
    await service.login(staff);
    for (const [kind, id] of [
      ["authors", "TG01"],
      ["genres", "TL01"],
      ["books", "S001"],
      ["copies", "C001"],
    ] as const) {
      await expect(service.execute({ action: "remove", kind, id })).rejects.toThrow("tham chiếu");
    }
    await service.execute({
      action: "saveName",
      kind: "genres",
      editing: false,
      value: { id: "TL11", name: "Phê bình" },
    });
    const book = {
      ...(await service.catalog()).books[0],
      id: "S013",
      genreIds: ["TL11", "TL01"],
      publisher: "UIT",
    };
    await service.execute({ action: "saveBook", editing: false, value: book });
    expect((await service.catalog()).books[0]).toMatchObject({
      genres: ["Phê bình", "Văn học Việt Nam"],
      publisher: "UIT",
      total: 0,
    });
    const copy = { id: "C021", bookId: book.id, condition: "Tốt" } as const;
    await service.execute({ action: "saveCopy", editing: false, value: copy });
    expect((await service.catalog()).books[0].available).toBe(1);
    await service.execute({
      action: "saveCopy",
      editing: true,
      value: { ...copy, condition: "Mất" },
    });
    expect((await service.catalog()).books[0].available).toBe(0);
    await service.execute({ action: "remove", kind: "copies", id: copy.id });
    await service.execute({ action: "remove", kind: "books", id: book.id });
    await service.execute({ action: "remove", kind: "genres", id: "TL11" });
    expect((await service.catalog()).books).toHaveLength(12);
  });
  it("creates a multi-copy loan, handles partial and complete returns and keeps history", async () => {
    const service = createLibraryService();
    const actor = await service.login(staff);
    const id = await service.execute({ action: "borrow", value: loan });
    const get = async () => lookup((await service.desk()).loans, id);
    expect((await get()).staffId).toBe(actor.id);
    expect((await service.catalog()).books[0].available).toBe(0);
    await expect(service.execute({ action: "borrow", value: loan })).rejects.toThrow(
      "không thể mượn",
    );
    await service.execute({ action: "return", id, copyIds: ["C001"] });
    expect(loanStatus(await get())).toBe(statuses.partial);
    expect((await service.catalog()).books[0].available).toBe(1);
    await expect(
      service.execute({ action: "return", id, copyIds: ["C003", "C001"] }),
    ).rejects.toThrow("đã được trả");
    expect(loanStatus(await get())).toBe(statuses.partial);
    await service.execute({ action: "return", id, copyIds: ["C003"] });
    expect(loanStatus(await get())).toBe(statuses.closed);
    expect((await service.catalog()).books[0].available).toBe(2);
    expect((await get()).items.every((i) => i.returned === day)).toBe(true);
  });
  it("rejects invalid drafts as a whole and protects reader history", async () => {
    const service = createLibraryService();
    await service.login(staff);
    for (const copyIds of [[], ["C001", "C001"], ["C001", "C007"], ["C005"], ["C002"]]) {
      await expect(
        service.execute({ action: "borrow", value: { ...loan, copyIds } }),
      ).rejects.toThrow();
    }
    expect(loanSchema.safeParse({ ...loan, due: loan.borrowed }).success).toBe(false);
    await expect(
      service.execute({ action: "borrow", value: { ...loan, borrowed: "2025-01-01" } }),
    ).rejects.toThrow("ngày đăng ký");
    expect((await service.desk()).loans).toHaveLength(15);
    await service.execute({ action: "saveReader", editing: false, value: reader });
    await service.execute({
      action: "saveReader",
      editing: true,
      value: { ...reader, name: "Lê Minh" },
    });
    expect((await service.desk()).readers[0].name).toBe("Lê Minh");
    await expect(
      service.execute({
        action: "saveReader",
        editing: true,
        value: { ...fixtures.readers[0], registered: day },
      }),
    ).rejects.toThrow("sau ngày lập phiếu");
  });
  it("reports only currently outstanding overdue copies and includes zero-count rows", () => {
    expect(lateDays(day, day)).toBe(0);
    expect(lateDays(day, "2027-01-02")).toBe(3);
    const inventory = reportRows(fixtures, "inventory", day);
    expect(lookup(inventory, "S012").cells.slice(2)).toEqual([0, 0, 0, 0, 0]);
    expect(lookup(inventory, "S001").cells.slice(2)).toEqual([3, 1, 0, 0, 2]);
    const readers = reportRows(fixtures, "readers", day);
    expect(lookup(readers, "DG011").cells.slice(2)).toEqual([0, 0, 0, 0]);
    const late = reportRows(fixtures, "late", day);
    expect(late.map((row) => row.id).sort()).toEqual(["C002", "C012", "C013"]);
    expect(lookup(late, "C002").cells.at(-1)).toBe(19);
  });
  it("round trips Vietnamese CSV with quotes, commas, newlines and leading zeros", () => {
    const rows = [{ ...reader, address: reader.address + "\nTP.HCM" }];
    expect(parseReaders(readerCsv(rows), [], day)).toEqual(rows);
    expect(toCsv([["=cmd()"]])).toContain("'=cmd()");
    expect(() => parseReaders("invalid", [], day)).toThrow("Dòng 1");
    expect(() => parseReaders(readerCsv([]), [], day)).toThrow("chưa có");
  });
  it("rejects all rows if any are invalid and reports each bad line", async () => {
    const service = createLibraryService();
    await service.login(admin);
    const csv = readerCsv([
      reader,
      reader,
      { ...reader, id: "DG014", phone: "invalid" },
      fixtures.readers[0],
    ]);
    await expect(service.execute({ action: "import", csv })).rejects.toThrow(
      /Dòng 3.*\nDòng 4.*\nDòng 5/,
    );
    expect((await service.desk()).readers).toHaveLength(12);
    await service.execute({ action: "import", csv: readerCsv([reader]) });
    expect((await service.desk()).readers[0]).toEqual(reader);
  });
});
