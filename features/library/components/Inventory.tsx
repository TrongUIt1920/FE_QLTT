import { useCallback, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { appToast } from "@/components/common/AppToast";
import { lookup } from "../domain";
import { useCommand } from "../hooks/use-library";
import { useFilters } from "../navigation";
import { conditions } from "../schemas/library";
import type { Desk } from "../services/library";
import type { Inventory } from "../types";
import { Panels, Toolbar, Ledger, Filter } from "./DeskControls";
import { BookForm, CopyForm, NameForm } from "./InventoryForms";

const labels = {
  books: "Đầu sách",
  copies: "Cuốn sách",
  genres: "Thể loại",
  authors: "Tác giả",
  publishers: "Nhà xuất bản",
};
const headings = {
  books: ["Mã", "Tên sách", "Tác giả", "Thể loại", "Nhà xuất bản", "Năm", "Còn / Tổng"],
  copies: ["Mã cuốn", "Mã sách", "Tên sách", "Tình trạng", "Mượn trả"],
  genres: ["Mã", "Tên thể loại", "Số đầu sách"],
  publishers: ["Mã", "Tên nhà xuất bản", "Số đầu sách"],
  authors: ["Mã", "Tên tác giả", "Số đầu sách"],
};
function inventoryRows(data: Desk, kind: Inventory, filter: string) {
  if (kind === "books")
    return data.books
      .filter((b) => !filter || b.genres.includes(filter))
      .map((b) => ({
        id: b.id,
        cells: [
          b.id,
          b.title,
          b.author,
          b.genres.join(", "),
          b.publisher,
          b.year,
          b.available + " / " + b.total,
        ],
      }));
  if (kind === "copies") {
    return data.copies
      .filter((c) => !filter || filter === c.condition)
      .map((c) => ({
        id: c.id,
        cells: [
          c.id,
          c.bookId,
          lookup(data.books, c.bookId).title,
          c.condition,
          c.borrowed ? "Đang mượn" : "Chưa cho mượn",
        ],
      }));
  }
  return data[kind].map((item) => ({
    id: item.id,
    cells: [
      item.id,
      item.name,
      data.books.filter((b) =>
        kind === "genres"
          ? b.genreIds.includes(item.id)
          : kind === "publishers"
            ? b.publisherId === item.id
            : b.authorId === item.id,
      ).length,
    ],
  }));
}
type Dialog = { mode: "edit" | "remove" | "view"; id?: string };
function InventoryList({ data, kind }: { data: Desk; kind: Inventory }) {
  const { params, change } = useFilters();
  const filter = params.get("filter") ?? "";
  const [dialog, setDialog] = useState<Dialog>();
  const view = useCallback((id: string) => setDialog({ mode: "view", id }), []);
  const edit = useCallback((id: string) => setDialog({ mode: "edit", id }), []);
  const remove = useCallback((id: string) => setDialog({ mode: "remove", id }), []);
  const mutation = useCommand();
  const close = () => {
    mutation.reset();
    setDialog(undefined);
  };
  const rows = useMemo(() => inventoryRows(data, kind, filter), [data, kind, filter]);
  const label = labels[kind].toLowerCase();
  const current = rows.find((row) => row.id === dialog?.id);
  const form = { data, id: dialog?.id, close };
  return (
    <>
      <Toolbar label={"Thêm " + label} add={() => setDialog({ mode: "edit" })}>
        {kind === "books" || kind === "copies" ? (
          <Filter
            label={kind === "books" ? "Tất cả thể loại" : "Tất cả tình trạng"}
            options={kind === "books" ? data.genres.map((g) => g.name) : [...conditions]}
            value={filter}
            change={(value) => change({ filter: value })}
          />
        ) : (
          labels[kind] + " trong thư viện"
        )}
      </Toolbar>
      <Ledger
        rows={rows}
        headers={headings[kind]}
        search={"Tìm " + label}
        view={view}
        edit={edit}
        remove={remove}
      />
      {dialog?.mode === "edit" &&
        dialog.id &&
        !data[kind].some((item) => item.id === dialog.id) && (
          <Modal open title="Dữ liệu không còn tồn tại" closeLabel="Đóng" onClose={close}>
            Danh sách đã được cập nhật.
          </Modal>
        )}
      {dialog?.mode === "edit" &&
        (!dialog.id || data[kind].some((item) => item.id === dialog.id)) &&
        (kind === "books" ? (
          <BookForm {...form} />
        ) : kind === "copies" ? (
          <CopyForm {...form} />
        ) : (
          <NameForm kind={kind} {...form} />
        ))}
      {current && dialog?.mode === "view" && (
        <Modal open title={labels[kind] + " · " + current.id} onClose={close} closeLabel="Đóng">
          <dl className="space-y-3">
            {headings[kind].map((name, i) => (
              <div key={name} className="flex justify-between gap-3">
                <dt>{name}</dt>
                <dd className="text-right font-medium wrap-anywhere text-foreground">
                  {current.cells[i]}
                </dd>
              </div>
            ))}
          </dl>
          {kind === "books" && (
            <p className="mt-4 border-t border-default pt-4">
              Giá bìa {lookup(data.books, current.id).price.toLocaleString("vi-VN")} ₫
            </p>
          )}
        </Modal>
      )}
      {current && dialog?.mode === "remove" && (
        <ConfirmDialog
          open
          intent="destructive"
          title={"Xóa " + label + " " + current.id + "?"}
          cancelLabel="Hủy"
          closeLabel="Đóng"
          confirmLabel="Xóa"
          description="Chỉ có thể xóa khi chưa có dữ liệu tham chiếu."
          onCancel={close}
          isConfirming={mutation.isPending}
          onConfirm={() =>
            mutation.mutate(
              { command: { action: "remove", kind, id: current.id } },
              {
                onSuccess: () => {
                  close();
                  appToast.success("Đã xóa " + current.id, { position: "bottom-center" });
                },
              },
            )
          }
        >
          {mutation.error && <InlineAlert tone="error">{mutation.error.message}</InlineAlert>}
        </ConfirmDialog>
      )}
    </>
  );
}
export function InventoryView({ data }: { data: Desk }) {
  return <Panels labels={labels}>{(kind) => <InventoryList kind={kind} data={data} />}</Panels>;
}
