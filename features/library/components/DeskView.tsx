import {
  LibraryBig,
  Users,
  ArrowLeftRight,
  ChartColumn,
  ContactRound,
  Database,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/utils/cn";
import { roles } from "../schemas/library";
import { useDesk, useLogout } from "../hooks/use-library";
import { adminOnly, goTo, sectionKeys, sections, type Section } from "../navigation";
import type { Staff } from "../types";
import { QueryState } from "./QueryState";
import { InventoryView } from "./Inventory";
import { People } from "./People";
import { Loans } from "./Loans";
import { Reports } from "./Reports";
import { DataView } from "./DataView";

const symbols = {
  "kho-sach": LibraryBig,
  "doc-gia": Users,
  "muon-tra": ArrowLeftRight,
  "bao-cao": ChartColumn,
  "nhan-vien": ContactRound,
  "du-lieu": Database,
};

export default function DeskView({ user, section }: { user: Staff; section: Section }) {
  const query = useDesk();
  const logout = useLogout();
  const data = query.data;
  const admin = user.role === "ADMIN";
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
      <aside className="min-w-0 lg:w-52 lg:shrink-0">
        <div className="flex items-center justify-between gap-2 border-b border-default pb-4 lg:flex-col lg:items-start">
          <div>
            <p className="font-semibold wrap-anywhere">{user.name}</p>
            <p className="text-sm text-muted">
              {roles[user.role]} · {user.id}
            </p>
          </div>
          <Button
            variant="text"
            onClick={() => logout.mutate(undefined, { onSettled: () => goTo() })}
            isLoading={logout.isPending}
            startIcon={<LogOut size={16} />}
          >
            Đăng xuất
          </Button>
        </div>
        <nav aria-label="Nghiệp vụ" className="mt-3 flex gap-1 overflow-x-auto lg:flex-col">
          {sectionKeys
            .filter((key) => admin || !adminOnly(key))
            .map((key) => {
              const Icon = symbols[key];
              return (
                <button
                  type="button"
                  key={key}
                  aria-current={key === section ? "page" : undefined}
                  onClick={() => goTo(key)}
                  className={cn(
                    "flex shrink-0 cursor-pointer items-center gap-3 rounded-md px-4 py-3 text-sm font-semibold hover:bg-surface-subtle focus-visible:outline-brand focus-visible:-outline-offset-2",
                    key === section ? "bg-surface-selected text-brand" : "text-muted",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                  {sections[key]}
                </button>
              );
            })}
        </nav>
      </aside>
      <div className="min-w-0 flex-1" key={section}>
        <h1 className="mb-6 text-3xl font-bold tracking-tight">{sections[section]}</h1>
        {!data ? (
          <QueryState query={query} />
        ) : (
          <>
            {query.isError && <QueryState query={query} />}
            {section === "kho-sach" && <InventoryView data={data} />}
            {section === "doc-gia" && <People data={data} />}
            {section === "muon-tra" && <Loans data={data} user={user} />}
            {section === "bao-cao" && <Reports data={data} admin={admin} />}
            {admin && section === "nhan-vien" && <People data={data} staff userId={user.id} />}
            {admin && section === "du-lieu" && <DataView />}
          </>
        )}
      </div>
    </div>
  );
}
