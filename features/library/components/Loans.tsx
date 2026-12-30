import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useMemo, useRef, useState } from "react";
import { AutocompleteField } from "@/components/ui/AutocompleteField";
import { InputField } from "@/components/ui/InputField";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { useCommand } from "../hooks/use-library";
import { useFilters } from "../navigation";
import {
  borrowedIds,
  canBorrow,
  displayDate,
  lateDays,
  loanStatus,
  lookup,
  outstanding,
  shiftDate,
  statuses,
  titleOf,
  today,
} from "../domain";
import { DEFAULT_TERM_DAYS, loanSchema, type LoanInput } from "../schemas/library";
import type { Desk } from "../services/library";
import type { Loan, Staff } from "../types";
import { Editor, Filter, Ledger, Toolbar } from "./DeskControls";

interface FormProps {
  data: Desk;
  close: () => void;
  show: (id: string) => void;
  user: Staff;
}
function LoanForm({ data, user, close, show }: FormProps) {
  const mutation = useCommand();
  const day = today();
  const { control, handleSubmit } = useForm<LoanInput>({
    resolver: zodResolver(loanSchema),
    defaultValues: { borrowed: day, due: shiftDate(day, DEFAULT_TERM_DAYS), copyIds: [] },
  });
  const busy = borrowedIds(data.loans);
  const ids = data.copies.filter((copy) => canBorrow(copy, busy)).map((c) => c.id);
  const submit = handleSubmit((value) =>
    mutation.mutate(
      { action: "borrow", value },
      {
        onSuccess: (id) => {
          close();
          show(id);
        },
      },
    ),
  );
  return (
    <Editor
      close={close}
      title="Lập phiếu mượn"
      submit={submit}
      label="Lập phiếu"
      pending={mutation.isPending}
      error={mutation.error}
    >
      <p className="col-span-full text-sm">
        Người lập · {user.name} ({user.id})
      </p>
      <AutocompleteField
        control={control}
        className="col-span-full"
        label="Độc giả"
        name="readerId"
        options={data.readers.map((r) => r.id)}
        noOptionsText="Chưa có độc giả phù hợp"
        getOptionLabel={(id) => {
          const r = lookup(data.readers, id);
          return id + " · " + r.name + " · " + r.phone + " · " + displayDate(r.birth);
        }}
      />
      <AutocompleteField
        control={control}
        multiple
        className="col-span-full"
        label="Cuốn sách"
        name="copyIds"
        options={ids}
        filterSelectedOptions
        noOptionsText="Không có cuốn phù hợp"
        getOptionLabel={(id) => id + " · " + titleOf(data, id)}
      />
      <InputField type="date" label="Ngày mượn" control={control} name="borrowed" />
      <InputField type="date" label="Hạn trả" control={control} name="due" />
    </Editor>
  );
}
function Details({ data, loan, close }: { data: Desk; loan: Loan; close: () => void }) {
  const mutation = useCommand();
  const closeButton = useRef<HTMLButtonElement>(null);
  const active = outstanding(loan);
  const reader = lookup(data.readers, loan.readerId);
  const receive = (copyIds: string[]) =>
    mutation.mutate(
      { action: "return", id: loan.id, copyIds },
      {
        onSuccess: () => {
          closeButton.current?.focus();
        },
      },
    );
  return (
    <Modal
      open
      title={"Phiếu " + loan.id}
      closeLabel="Đóng chi tiết"
      onClose={close}
      actions={
        <>
          <Button ref={closeButton} variant="outline" onClick={close}>
            Đóng
          </Button>
          {active.length > 0 && (
            <Button
              isLoading={mutation.isPending}
              onClick={() => receive(active.map((item) => item.copyId))}
            >
              Trả toàn bộ ({active.length})
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-2 text-sm">
        <p className="text-base font-semibold text-foreground">
          {reader.name} · {reader.id}
        </p>
        <p>
          Người lập · {lookup(data.issuers, loan.staffId).name} ({loan.staffId})
        </p>
        <p>
          Mượn {displayDate(loan.borrowed)} · Hạn {displayDate(loan.due)}
        </p>
        <p className="font-semibold text-brand" role="status">
          {loanStatus(loan)} · Đã trả {loan.items.length - active.length}/{loan.items.length} cuốn
        </p>
        {loan.items.map((item) => {
          const late = lateDays(loan.due, item.returned ?? today());
          return (
            <div
              key={item.copyId}
              className="flex items-center justify-between gap-3 border-t border-default py-3"
            >
              <div>
                <p className="font-medium text-foreground">{titleOf(data, item.copyId)}</p>
                <p>
                  {item.copyId} ·{" "}
                  {item.returned ? "Đã trả " + displayDate(item.returned) : "Chưa trả"}{" "}
                  {late > 0 && <span className="text-warning">· Trễ {late} ngày</span>}
                </p>
              </div>
              {!item.returned && (
                <Button
                  aria-label={"Trả " + item.copyId}
                  variant="outline"
                  disabled={mutation.isPending}
                  onClick={() => receive([item.copyId])}
                >
                  Trả
                </Button>
              )}
            </div>
          );
        })}
        {mutation.error && <InlineAlert tone="error">{mutation.error.message}</InlineAlert>}
      </div>
    </Modal>
  );
}
const headers = ["Mã phiếu", "Độc giả", "Mã cuốn", "Ngày mượn", "Hạn trả", "Trạng thái"];
export function Loans({ data, user }: { data: Desk; user: Staff }) {
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<string>();
  // The mutation callback may run before Query has delivered the refreshed list.
  const selected = data.loans.find((loan) => loan.id === detail);
  const { params, change } = useFilters();
  const filter = params.get("filter") ?? "";
  const day = today();
  const rows = useMemo(
    () =>
      data.loans.flatMap((loan) => {
        const status = loanStatus(loan);
        const late = outstanding(loan).length ? lateDays(loan.due, day) : 0;
        if (filter && filter !== status && !(filter === statuses.overdue && late > 0)) return [];
        const reader = lookup(data.readers, loan.readerId);
        return [
          {
            id: loan.id,
            cells: [
              loan.id,
              reader.id + " · " + reader.name,
              loan.items.map((i) => i.copyId).join(", "),
              displayDate(loan.borrowed),
              displayDate(loan.due),
              status + (late ? " · Quá hạn " + late + " ngày" : ""),
            ],
          },
        ];
      }),
    [data, filter, day],
  );
  return (
    <>
      <Toolbar label="Lập phiếu mượn" add={() => setCreating(true)}>
        <Filter
          label="Tất cả trạng thái"
          options={Object.values(statuses)}
          change={(value) => change({ filter: value })}
          value={filter}
        />
      </Toolbar>
      <Ledger headers={headers} rows={rows} search="Tìm phiếu, độc giả, mã cuốn" view={setDetail} />
      {creating && (
        <LoanForm data={data} user={user} close={() => setCreating(false)} show={setDetail} />
      )}
      {selected && <Details data={data} loan={selected} close={() => setDetail(undefined)} />}
    </>
  );
}
