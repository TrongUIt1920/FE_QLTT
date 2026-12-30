import { useCallback, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { InputField } from "@/components/ui/InputField";
import { SelectBox } from "@/components/ui/SelectBox";
import { Modal } from "@/components/ui/Modal";
import { displayDate, lookup, nextId, outstanding, today } from "../domain";
import {
  readerSchema,
  genders,
  roles,
  staffSchema,
  type Reader,
  type StaffInput,
} from "../schemas/library";
import type { Desk } from "../services/library";
import { Editor, Ledger, Toolbar, useSave } from "./DeskControls";

const genderOptions = genders.map((value) => ({ value, label: value }));
const roleOptions = Object.entries(roles).map(([value, label]) => ({ value, label }));
const dateProps = { inputLabel: { shrink: true } };
interface EditProps {
  userId?: string;
  data: Desk;
  id?: string;
  close: () => void;
}
function ReaderForm({ data, id, close }: EditProps) {
  const mutation = useSave(close, id ? lookup(data.readers, id) : undefined);
  const { control, handleSubmit } = useForm<Reader>({
    resolver: zodResolver(readerSchema),
    defaultValues: id
      ? lookup(data.readers, id)
      : {
          id: nextId("DG", data.readers),
          name: "",
          phone: "",
          address: "",
          birth: "",
          registered: today(),
          gender: "Nam",
        },
  });
  const submit = handleSubmit((value) =>
    mutation.save({ action: "saveReader", value, editing: !!id }),
  );
  return (
    <Editor
      title={id ? "Sửa thông tin độc giả" : "Đăng ký độc giả"}
      close={close}
      submit={submit}
      {...mutation}
    >
      <InputField name="id" label="Mã độc giả" control={control} disabled={!!id} />
      <InputField name="name" label="Họ tên" control={control} />
      <SelectBox name="gender" label="Giới tính" control={control} options={genderOptions} />
      <InputField name="phone" label="Số điện thoại" type="tel" control={control} />
      <InputField
        name="birth"
        label="Ngày sinh"
        type="date"
        slotProps={dateProps}
        control={control}
      />
      <InputField
        name="registered"
        label="Ngày đăng ký"
        type="date"
        slotProps={dateProps}
        control={control}
      />
      <InputField name="address" label="Địa chỉ" control={control} className="col-span-full" />
    </Editor>
  );
}
const staffNumberLength = 2;
function StaffForm({ data, id, close, userId }: EditProps) {
  const mutation = useSave(close, id ? lookup(data.staff, id) : undefined);
  const { control, handleSubmit } = useForm<StaffInput>({
    resolver: zodResolver(staffSchema),
    defaultValues: id
      ? { ...lookup(data.staff, id), password: "" }
      : {
          id: nextId("NV", data.staff, staffNumberLength),
          name: "",
          gender: "Nữ",
          phone: "",
          started: today(),
          username: "",
          role: "STAFF",
          password: "",
        },
  });
  const submit = handleSubmit((value) =>
    mutation.save({ action: "saveStaff", value, editing: !!id }),
  );
  return (
    <Editor
      title={id ? "Cập nhật nhân viên và tài khoản" : "Thêm nhân viên"}
      close={close}
      submit={submit}
      {...mutation}
    >
      <InputField name="id" label="Mã nhân viên" control={control} disabled={!!id} />
      <InputField name="name" label="Họ tên" control={control} />
      <SelectBox name="gender" label="Giới tính" control={control} options={genderOptions} />
      <InputField name="phone" label="Số điện thoại" type="tel" control={control} />
      <InputField
        name="started"
        label="Ngày vào làm"
        type="date"
        slotProps={dateProps}
        control={control}
      />
      <SelectBox
        name="role"
        disabled={!!id && id === userId}
        label="Vai trò"
        control={control}
        options={roleOptions}
      />
      <InputField name="username" label="Tên đăng nhập" control={control} autoComplete="off" />
      <InputField
        name="password"
        label={id ? "Đặt lại mật khẩu" : "Mật khẩu"}
        type="password"
        helperText={
          id
            ? "Để trống để giữ mật khẩu hiện tại."
            : "Để trống nếu chưa cấp tài khoản. Mật khẩu từ 8 đến 128 ký tự."
        }
        control={control}
        autoComplete="new-password"
      />
    </Editor>
  );
}
function History({ data, id, close }: EditProps & { id: string }) {
  const reader = lookup(data.readers, id);
  const loans = data.loans.filter((loan) => loan.readerId === id);
  const active = loans.flatMap(outstanding);
  return (
    <Modal open title={reader.name + " · " + id} onClose={close} closeLabel="Đóng">
      <p>
        {reader.gender} · Sinh ngày {displayDate(reader.birth)} · {reader.phone}
      </p>
      <p>
        {reader.address || "Chưa có địa chỉ"} · Đăng ký {displayDate(reader.registered)}
      </p>
      <h3 className="mt-5 font-semibold text-foreground">Đang mượn {active.length} cuốn</h3>
      {active.map((item) => (
        <p key={item.copyId}>
          {item.copyId} · {item.title}
        </p>
      ))}
      <h3 className="mt-6 font-semibold text-foreground">Lịch sử mượn trả</h3>
      {!loans.length && <p>Chưa có phiếu mượn.</p>}
      {loans.map((loan) => (
        <div key={loan.id} className="mt-3 space-y-2 rounded-md bg-canvas p-4 text-sm">
          <p className="font-medium text-foreground">
            {loan.id} · Mượn {displayDate(loan.borrowed)} · Hạn {displayDate(loan.due)}
          </p>
          {loan.items.map((item) => {
            const late = item.lateDays;
            return (
              <p key={item.copyId}>
                {item.copyId} · {item.title} ·{" "}
                {item.returned ? "Trả " + displayDate(item.returned) : "Chưa trả"}
                {late > 0 && <span className="text-warning"> · Trễ {late} ngày</span>}
              </p>
            );
          })}
        </div>
      ))}
    </Modal>
  );
}
const staffHeaders = ["Mã", "Họ tên", "Điện thoại", "Vào làm", "Tài khoản", "Vai trò"];
const readerHeaders = ["Mã", "Họ tên", "Ngày sinh", "Điện thoại", "Đăng ký", "Đang mượn"];
export function People({
  data,
  staff = false,
  userId,
}: {
  data: Desk;
  staff?: boolean;
  userId?: string;
}) {
  const [editing, setEditing] = useState<{ id?: string }>();
  const edit = useCallback((id: string) => setEditing({ id }), []);
  const [history, setHistory] = useState<string>();
  const rows = useMemo(
    () =>
      staff
        ? data.staff.map((p) => ({
            id: p.id,
            cells: [
              p.id,
              p.name,
              p.phone,
              displayDate(p.started),
              p.username + (p.hasAccount ? " · Đã cấp" : " · Chưa cấp"),
              roles[p.role],
            ],
          }))
        : data.readers.map((p) => ({
            id: p.id,
            cells: [
              p.id,
              p.name,
              displayDate(p.birth),
              p.phone,
              displayDate(p.registered),
              data.loans.filter((l) => l.readerId === p.id).flatMap(outstanding).length,
            ],
          })),
    [data, staff],
  );
  const Form = staff ? StaffForm : ReaderForm;
  return (
    <>
      <Toolbar label={staff ? "Thêm nhân viên" : "Đăng ký độc giả"} add={() => setEditing({})}>
        {staff ? "Tài khoản và phân quyền" : "Hồ sơ và lịch sử mượn trả"}
      </Toolbar>
      <Ledger
        rows={rows}
        headers={staff ? staffHeaders : readerHeaders}
        search="Mã, họ tên hoặc số điện thoại"
        edit={edit}
        view={staff ? undefined : setHistory}
      />
      {editing && (
        <Form userId={userId} data={data} id={editing.id} close={() => setEditing(undefined)} />
      )}
      {history && <History data={data} id={history} close={() => setHistory(undefined)} />}
    </>
  );
}
