import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Upload } from "lucide-react";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import {
  SectionCard,
  SectionCardContent,
  SectionCardHeader,
  SectionCardTitle,
} from "@/components/ui/SectionCard";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { QueryState } from "./QueryState";
import { today } from "../domain";
import { useImport, useBackups, useBackup, useRestore, useExport } from "../hooks/use-library";
import { reportLabels, type Report } from "../reports";
import { importSchema } from "../schemas/library";

import { download } from "./DeskControls";

const reports = Object.keys(reportLabels).filter((v): v is Report =>
  Object.hasOwn(reportLabels, v),
);
const icon = <Download size={16} />;
export function DataView() {
  const mutation = useImport();
  const csv = useExport();
  const checked = mutation.data?.valid && mutation.variables?.dryRun;
  const { control, handleSubmit } = useForm({ resolver: zodResolver(importSchema) });
  const submit = handleSubmit(({ file }) => mutation.mutate({ file, dryRun: !checked }));
  const day = today();
  return (
    <div className="grid gap-5">
      <SectionCard>
        <SectionCardHeader>
          <SectionCardTitle>Nhập độc giả từ CSV</SectionCardTitle>
        </SectionCardHeader>
        <SectionCardContent>
          <p className="text-sm text-muted">
            Dùng tệp UTF-8, phân cách bằng dấu phẩy. Ngày theo định dạng YYYY-MM-DD. Giữ số 0 đầu số
            điện thoại. Nếu có dòng lỗi, hệ thống sẽ không nhập bất kỳ dòng nào.
          </p>
          <Button
            className="my-2"
            variant="text"
            startIcon={icon}
            onClick={() =>
              download("mau-doc-gia", "\uFEFFMADG,HOTEN,GIOITINH,NGSINH,DCHI,SODT,NGDK\r\n")
            }
          >
            Tải tệp mẫu
          </Button>
          <form onSubmit={submit} className="space-y-4">
            <Controller
              control={control}
              name="file"
              render={({ field, fieldState }) => (
                <>
                  <input
                    className="block w-full cursor-pointer rounded-md border border-default bg-canvas p-3 text-sm file:mr-3 file:cursor-pointer file:font-medium file:text-brand"
                    type="file"
                    accept=".csv,text/csv"
                    aria-label="Tệp CSV độc giả"
                    onChange={(event) => {
                      mutation.reset();
                      field.onChange(event.target.files?.[0]);
                    }}
                    ref={field.ref}
                    disabled={mutation.isPending}
                  />
                  {fieldState.error && (
                    <p className="text-sm text-error" role="alert">
                      {fieldState.error.message}
                    </p>
                  )}
                </>
              )}
            />
            {mutation.error && (
              <InlineAlert
                className="max-h-56 overflow-auto whitespace-pre-wrap"
                tone="error"
                title="Chưa nhập dữ liệu"
              >
                {mutation.error.message}
              </InlineAlert>
            )}
            {mutation.data &&
              (mutation.data.valid ? (
                <InlineAlert tone="success">
                  {checked
                    ? "Đã kiểm tra " + mutation.data.rows + " dòng hợp lệ."
                    : "Đã nhập " + mutation.data.imported + " độc giả."}
                </InlineAlert>
              ) : (
                <InlineAlert tone="error" title="Chưa nhập dữ liệu">
                  <ul className="max-h-56 overflow-auto">
                    {mutation.data.errors.map((e, i) => (
                      <li key={i}>
                        Dòng {e.line} · {e.field} · {e.message}
                      </li>
                    ))}
                  </ul>
                </InlineAlert>
              ))}
            <Button
              type="submit"
              disabled={mutation.isPending}
              isLoading={mutation.isPending}
              startIcon={<Upload size={16} />}
            >
              {checked ? "Nhập độc giả" : "Kiểm tra CSV"}
            </Button>
          </form>
        </SectionCardContent>
      </SectionCard>
      <SectionCard>
        <SectionCardHeader>
          <SectionCardTitle>Xuất dữ liệu CSV</SectionCardTitle>
        </SectionCardHeader>
        <SectionCardContent>
          <p className="mb-4 text-sm text-muted">
            Xuất toàn bộ dữ liệu. Để xuất theo bộ lọc, mở mục Báo cáo.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              startIcon={icon}
              disabled={csv.isPending}
              onClick={() =>
                csv.mutate(
                  { type: "readerList" },
                  { onSuccess: (blob) => download("doc-gia-" + day, blob) },
                )
              }
            >
              Danh sách độc giả
            </Button>
            {reports.map((type) => (
              <Button
                key={type}
                variant="outline"
                startIcon={icon}
                disabled={csv.isPending}
                onClick={() =>
                  csv.mutate(
                    { type },
                    { onSuccess: (blob) => download(reportLabels[type] + "-" + day, blob) },
                  )
                }
              >
                {reportLabels[type]}
              </Button>
            ))}
          </div>
          {csv.error && <InlineAlert tone="error">{csv.error.message}</InlineAlert>}
        </SectionCardContent>
      </SectionCard>
      <Backups />
    </div>
  );
}
function Backups() {
  const list = useBackups();
  const create = useBackup();
  const restore = useRestore();
  const [selected, select] = useState<string>();
  const pending = create.isPending || restore.isPending;
  const error = create.error ?? restore.error;
  return (
    <SectionCard>
      <SectionCardHeader>
        <SectionCardTitle>Sao lưu và khôi phục thử nghiệm</SectionCardTitle>
      </SectionCardHeader>
      <SectionCardContent>
        <Button
          disabled={pending}
          isLoading={create.isPending}
          onClick={() => {
            restore.reset();
            create.mutate();
          }}
        >
          Tạo bản sao lưu
        </Button>
        {create.data && <InlineAlert tone="success">Đã tạo {create.data.name}</InlineAlert>}
        {error && <InlineAlert tone="error">{error.message}</InlineAlert>}
        {!list.data ? (
          <QueryState query={list} />
        ) : !list.data.length ? (
          <p>Chưa có bản sao lưu.</p>
        ) : (
          list.data.map((b) => (
            <div
              key={b.name}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-default py-3"
            >
              <p className="min-w-0 wrap-anywhere">
                {b.name} · {b.createdAt} · {b.bytes} byte
              </p>
              <Button variant="outline" disabled={pending} onClick={() => select(b.name)}>
                Khôi phục thử
              </Button>
            </div>
          ))
        )}
        {selected && (
          <ConfirmDialog
            open
            title="Khôi phục thử nghiệm?"
            description={
              "Tạo cơ sở dữ liệu thử nghiệm mới từ " +
              selected +
              ". Hãy kiểm tra quyền và dung lượng lưu trữ trước khi tiếp tục. Kết nối hiện tại được giữ nguyên."
            }
            confirmLabel="Xác nhận khôi phục"
            cancelLabel="Hủy"
            closeLabel="Đóng"
            onCancel={() => select(undefined)}
            onConfirm={() => {
              create.reset();
              restore.mutate(selected);
              select(undefined);
            }}
          />
        )}
        {restore.data && (
          <div className="mt-4 overflow-auto">
            <p>Cơ sở dữ liệu thử nghiệm · {restore.data.database}</p>
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th>Bảng</th>
                  <th>Hiện tại</th>
                  <th>Khôi phục</th>
                  <th>Chênh lệch</th>
                </tr>
              </thead>
              <tbody>
                {restore.data.counts.map((row) => (
                  <tr key={row.tableName}>
                    <td>{row.tableName}</td>
                    <td>{row.current}</td>
                    <td>{row.restored}</td>
                    <td>{row.restored - row.current}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCardContent>
    </SectionCard>
  );
}
