import { normalizeApiError } from "@/services/api/api-error";
import { catalogOf, lookup, today } from "../domain";
import type { Login } from "../schemas/library";
import type { Command, Library, Staff } from "../types";
import { fixtures } from "./fixtures";
import { applyCommand } from "./operations";

// Local demo only. The mock session never unlocks Next.js routes or backend APIs.
export const samplePassword = "ThuVien123";
export function createLibraryService(seed: Library = fixtures) {
  let data = seed;
  let sessionId: string | null = null;
  const passwords = new Map(seed.staff.map((person) => [person.id, samplePassword]));
  const current = () => (sessionId ? lookup(data.staff, sessionId) : null);
  function requireStaff() {
    const user = current();
    if (!user) throw new Error("Vui lòng đăng nhập.");
    return user;
  }
  return {
    catalog: async () => catalogOf(data),
    session: async () => current(),
    login: async ({ username, password }: Login) => {
      const user = data.staff.find(
        (person) => person.username.toLowerCase() === username.toLowerCase(),
      );
      if (!user || passwords.get(user.id) !== password)
        throw normalizeApiError(new Error("Tên đăng nhập hoặc mật khẩu chưa đúng."));
      sessionId = user.id;
      return user;
    },
    logout: async () => {
      sessionId = null;
    },
    desk: async () => {
      try {
        const actor = requireStaff();
        return {
          ...data,
          staff: actor.role === "ADMIN" ? data.staff : [],
          issuers: data.staff.map(({ id, name }) => ({ id, name })),
        };
      } catch (error) {
        throw normalizeApiError(error);
      }
    },
    execute: async (command: Command) => {
      try {
        const draft = structuredClone(data);
        const result = applyCommand(draft, requireStaff(), command, today());
        if (command.action === "saveStaff" && command.value.password)
          passwords.set(command.value.id, command.value.password);
        data = draft;
        return result;
      } catch (error) {
        throw normalizeApiError(error);
      }
    },
  };
}
export type Desk = Library & { issuers: Pick<Staff, "id" | "name">[] };
export const library = createLibraryService();
