import type { AxiosAdapter } from "axios";
import { AxiosError } from "axios";
import { fixtures } from "./fixtures";
import { applyCommand } from "./operations";
import {
  borrowedIds,
  canBorrow,
  catalogOf,
  lateDays,
  lookup,
  normalize,
  outstanding,
  titleOf,
  today,
} from "../domain";
import type { Desk } from "../services/library";
import type { Filters } from "../types";
export function testApi() {
  const data = structuredClone(fixtures);
  let actor = data.staff[0];
  const staff = () => ({ ...actor, hasAccount: true });
  function desk(): Desk {
    const busy = borrowedIds(data.loans);
    return {
      ...data,
      ...catalogOf(data),
      staff: actor.role === "ADMIN" ? data.staff.map((p) => ({ ...p, hasAccount: true })) : [],
      issuers: data.staff.map(({ id, name }) => ({ id, name })),
      copies: data.copies.map((c) => ({
        ...c,
        available: canBorrow(c, busy),
        borrowed: busy.has(c.id),
      })),
      loans: data.loans.map((l) => {
        const active = outstanding(l);
        const late = active.length ? lateDays(l.due, today()) : 0;
        return {
          ...l,
          status: !active.length ? "closed" : active.length === l.items.length ? "open" : "partial",
          lateDays: late,
          overdue: late > 0,
          items: l.items.map((i) => ({
            ...i,
            title: titleOf(data, i.copyId),
            lateDays: lateDays(l.due, i.returned ?? today()),
          })),
        };
      }),
    };
  }
  function handle(url: string, method: string, body: string, params: Filters = {}) {
    const input = JSON.parse(body || "{}");
    const result = (value: unknown) => ({ data: value });
    const page = Number(params.page ?? 1);
    const pageSize = Number(params.pageSize ?? 25);
    const meta = (total: number) => ({
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
    const paginate = <T>(rows: T[]) => rows.slice((page - 1) * pageSize, page * pageSize);
    if (url === "/auth/login") {
      actor = input.username === "admin" ? data.staff[0] : data.staff[1];
      return result({
        staff: staff(),
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
        accessToken: crypto.randomUUID(),
      });
    }
    if (url === "/auth/me") return result(staff());
    if (url === "/auth/logout") return;
    if (url === "/desk") return result(desk());
    if (url === "/backups") return result([]);
    if (url === "/catalog") {
      const books = catalogOf(data).books.filter(
        (b) =>
          (!params.q ||
            normalize(b.title + " " + b.author).includes(normalize(String(params.q)))) &&
          (!params.genreId || b.genreIds.includes(String(params.genreId))) &&
          (!params.publisherId || params.publisherId === b.publisherId) &&
          (!params.available || b.available),
      );
      return {
        data: { books: paginate(books), genres: data.genres, publishers: data.publishers },
        meta: meta(books.length),
      };
    }
    const [, kind, id] = url.split("/");
    if (kind === "catalog") return result(lookup(catalogOf(data).books, id));
    if (kind === "reports") {
      if (id === "inventory")
        return {
          data: paginate(desk().books).map((b) => ({
            ...b,
            damaged: 0,
            lost: 0,
            borrowed: b.total - b.available,
          })),
          summary: { total: data.copies.length },
          meta: meta(data.books.length),
        };
      if (id === "late")
        return {
          data: [
            {
              copyId: "C002",
              loanId: "PM001",
              readerId: "DG001",
              reader: "A",
              title: "B",
              borrowed: "2026-01-01",
              due: "2026-01-02",
              lateDays: 1,
            },
          ],
          meta: meta(1),
          summary: { lateDays: 1 },
        };
      if (id === "readers") {
        const rows = data.readers
          .filter((p) => !params.q || p.id === params.q)
          .map((p) => ({ ...p, loans: 0, returned: 0, holding: 0, borrowed: 0, overdue: 0 }));
        return { data: paginate(rows), meta: meta(rows.length), summary: { loans: 0 } };
      }
      return { data: [], summary: {}, meta: meta(0) };
    }
    if (url === "/readers/import") {
      const invalid = input.csv.trim().split("\n").length > 2;
      if (!invalid && !input.dryRun)
        applyCommand(data, actor, { action: "import", csv: input.csv }, today());
      return result({
        valid: !invalid,
        rows: invalid ? 2 : 1,
        imported: invalid || input.dryRun ? 0 : 1,
        errors: invalid ? [{ line: 3, field: "MADG", message: "Trùng mã" }] : [],
      });
    }
    if (kind === "loans") {
      if (!id)
        return result({
          id: applyCommand(data, actor, { action: "borrow", value: input }, today()),
        });
      applyCommand(
        data,
        actor,
        {
          action: "return",
          id,
          copyIds: input.copyIds ?? outstanding(lookup(data.loans, id)).map((i) => i.copyId),
        },
        today(),
      );
      return result(lookup(desk().loans, id));
    }
    if (
      kind === "authors" ||
      kind === "books" ||
      kind === "copies" ||
      kind === "genres" ||
      kind === "publishers"
    ) {
      if (method === "DELETE") {
        applyCommand(data, actor, { action: "remove", kind, id }, today());
        return;
      }
      if (kind === "authors")
        applyCommand(
          data,
          actor,
          { action: "saveName", kind, value: input, editing: false },
          today(),
        );
      else if (id) Object.assign(lookup<{ id: string }>(data[kind], id), input);
      return result(input);
    }
    if (kind === "readers" || kind === "staff") {
      Object.assign(lookup<{ id: string }>(data[kind], id), input);
      return result(input);
    }
    throw new Error("Unexpected request " + url);
  }
  const adapter: AxiosAdapter = async (config) => {
    const res = { config, statusText: "", headers: {}, status: 200 };
    try {
      const payload = handle(
        config.url ?? "",
        config.method?.toUpperCase() ?? "",
        config.data,
        config.params,
      );
      return { ...res, data: structuredClone(payload), status: payload ? 200 : 204 };
    } catch (error) {
      throw new AxiosError("Conflict", "409", config, null, {
        ...res,
        status: 409,
        data: { detail: error instanceof Error ? error.message : "Conflict", code: "CONFLICT" },
      });
    }
  };
  return { handle, adapter };
}
