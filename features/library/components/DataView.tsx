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
import { readerCsv, toCsv } from "../csv";
import { today } from "../domain";
import { useCommand } from "../hooks/use-library";
import { reportHeaders, reportLabels, reportRows, type Report } from "../reports";
import { importSchema } from "../schemas/library";
import type { Desk } from "../services/library";
import { download } from "./DeskControls";

const reports = Object.keys(reportLabels).filter((v): v is Report =>
  Object.hasOwn(reportLabels, v),
);
const icon = <Download size={16} />;
export function DataView({ data }: { data: Desk }) {
  const mutation = useCommand();
  const { control, handleSubmit } = useForm({ resolver: zodResolver(importSchema) });
  const submit = handleSubmit(({ file }) => mutation.mutate({ action: "upload", file }));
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
            onClick={() => download("mau-doc-gia", readerCsv([]))}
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
            {mutation.isSuccess && (
              <InlineAlert tone="success">Đã nhập {mutation.data} độc giả.</InlineAlert>
            )}
            <Button
              type="submit"
              disabled={mutation.isPending}
              isLoading={mutation.isPending}
              startIcon={<Upload size={16} />}
            >
              Nhập độc giả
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
              onClick={() => download("doc-gia-" + day, readerCsv(data.readers))}
            >
              Danh sách độc giả
            </Button>
            {reports.map((type) => (
              <Button
                key={type}
                variant="outline"
                startIcon={icon}
                onClick={() =>
                  download(
                    reportLabels[type] + "-" + day,
                    toCsv([
                      reportHeaders[type],
                      ...reportRows(data, type, day).map((r) => r.cells),
                    ]),
                  )
                }
              >
                {reportLabels[type]}
              </Button>
            ))}
          </div>
        </SectionCardContent>
      </SectionCard>
    </div>
  );
}
