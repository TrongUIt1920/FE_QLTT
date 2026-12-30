import { z } from "@/utils/zod";

export const roles = { ADMIN: "Quản trị viên", STAFF: "Nhân viên" } as const;
export const conditions = ["Tốt", "Hư", "Mất"] as const;
export const genders = ["Nam", "Nữ"] as const;
export const DEFAULT_TERM_DAYS = 14;
const MAX_NAME = 50;
const MAX_DESCRIPTION = 100;
const MIN_FIRST_EDITION = 1900;
const MAX_PRICE = 999_999_999_999;
const MAX_PASSWORD_LENGTH = 128;
export const MAX_SEARCH_LENGTH = 100;
const MAX_ITEMS = 100;
const MIN_PASSWORD_LENGTH = 8;
const required = z.string("Vui lòng nhập thông tin.").trim().min(1, "Vui lòng nhập thông tin.");
const name = required.max(MAX_NAME, "Tối đa 50 ký tự.");
const date = z.iso.date("Ngày không hợp lệ.");
const id = required.regex(/^[A-Z0-9]{4}$/, "Nhập 4 ký tự in hoa hoặc chữ số.");
const phone = required.regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.");
const uniqueList = z
  .array(id)
  .max(MAX_ITEMS)
  .min(1, "Chọn ít nhất một mục.")
  .refine((values) => new Set(values).size === values.length, "Không được chọn trùng.");
const profile = { name, phone, gender: z.enum(genders) };
const username = required
  .max(MAX_NAME, "Tối đa 50 ký tự.")
  .regex(/^[a-zA-Z0-9_.-]+$/, "Tên đăng nhập không hợp lệ.");
const password = z
  .string()
  .max(MAX_PASSWORD_LENGTH)
  .min(MIN_PASSWORD_LENGTH, "Mật khẩu cần ít nhất 8 ký tự.");
export const loginSchema = z.object({ username, password });
export const namedSchema = z.object({ id, name });
export const publisherSchema = z.object({ id: z.string(), name });
export const bookSchema = z.object({
  id,
  title: required.max(MAX_DESCRIPTION, "Tối đa 100 ký tự."),
  authorId: required,
  publisher: name,
  genreIds: uniqueList,
  year: z
    .number("Vui lòng nhập năm.")
    .int("Năm phải là số nguyên.")
    .min(MIN_FIRST_EDITION, "Năm xuất bản từ 1900.")
    .max(new Date().getFullYear(), "Năm xuất bản nằm trong tương lai."),
  price: z
    .number("Vui lòng nhập giá.")
    .int("Giá phải là số nguyên.")
    .positive("Giá phải lớn hơn 0.")
    .max(MAX_PRICE, "Giá quá lớn."),
});
export const copySchema = z.object({ id, bookId: required, condition: z.enum(conditions) });
export const readerSchema = z
  .object({
    ...profile,
    id: required.regex(/^[A-Z0-9]{5}$/, "Mã độc giả gồm 5 ký tự in hoa hoặc chữ số."),
    birth: date,
    address: z.string().trim().max(MAX_DESCRIPTION, "Địa chỉ tối đa 100 ký tự."),
    registered: date,
  })
  .refine((value) => value.birth < value.registered, {
    path: ["birth"],
    message: "Ngày sinh phải trước ngày đăng ký.",
  });
export const staffSchema = z.object({
  ...profile,
  id,
  started: date,
  username,
  role: z.enum(["ADMIN", "STAFF"]),
  password: z
    .string()
    .max(MAX_PASSWORD_LENGTH)
    .refine(
      (value) => !value || value.length >= MIN_PASSWORD_LENGTH,
      "Mật khẩu cần ít nhất 8 ký tự.",
    ),
});
export const loanSchema = z
  .object({ readerId: required, copyIds: uniqueList, borrowed: date, due: date })
  .refine((v) => v.due >= v.borrowed, {
    path: ["due"],
    message: "Hạn trả không được trước ngày mượn.",
  });
export const searchSchema = z.object({ q: z.string().trim().max(MAX_SEARCH_LENGTH) });
export type Login = z.infer<typeof loginSchema>;
export type Named = z.infer<typeof namedSchema>;
export type BookInput = z.infer<typeof bookSchema>;
export type Copy = z.infer<typeof copySchema>;
export type Reader = z.infer<typeof readerSchema>;
export type StaffInput = z.infer<typeof staffSchema>;
export type LoanInput = z.infer<typeof loanSchema>;
const MAX_CSV_BYTES = 2_000_000;
export const importSchema = z.object({
  file: z
    .file("Vui lòng chọn tệp CSV.")
    .max(MAX_CSV_BYTES, "Tệp tối đa 2 MB.")
    .refine((file) => file.name.toLowerCase().endsWith(".csv"), "Cần tệp CSV."),
});
export const reportSchema = searchSchema
  .extend({
    from: z.union([date, z.literal("")]).optional(),
    to: z.union([date, z.literal("")]).optional(),
    genreId: z.string().optional(),
    publisherId: z.string().optional(),
    condition: z.string().optional(),
    readerId: z.string().optional(),
    minLateDays: z.string().regex(/^\d*$/).optional(),
    top: z
      .string()
      .regex(/^([1-9]\d*)?$/)
      .optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: "Ngày kết thúc phải từ ngày bắt đầu.",
    path: ["to"],
  });
