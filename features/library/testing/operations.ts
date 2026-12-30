import { parseReaders } from "../csv";
import { borrowedIds, canBorrow, lookup, nextId, normalize } from "../domain";
import {
  bookSchema,
  copySchema,
  loanSchema,
  namedSchema,
  readerSchema,
  staffSchema,
} from "../schemas/library";
import type { Command, Library, Staff } from "../types";

function save<T extends { id: string }>(list: T[], value: T, editing: boolean) {
  const index = list.findIndex((item) => item.id === value.id);
  if (editing) {
    if (index < 0) throw new Error("Không tìm thấy mã cần sửa.");
    list[index] = value;
  } else {
    if (index >= 0) throw new Error("Mã đã tồn tại.");
    list.unshift(value);
  }
}
function referenced(data: Library, id: string) {
  return data.loans.some((loan) => loan.items.some((item) => item.copyId === id));
}
function fromFuture(date: string, day: string) {
  if (date > day) throw new Error("Ngày ghi nhận không thể ở tương lai.");
}
export function applyCommand(data: Library, actor: Staff, command: Command, day: string) {
  if ((command.action === "saveStaff" || command.action === "import") && actor.role !== "ADMIN")
    throw new Error("Chỉ quản trị viên được thực hiện thao tác này.");
  switch (command.action) {
    case "saveName": {
      const value = namedSchema.parse(command.value);
      const rows = data[command.kind];
      if (
        command.kind === "genres" &&
        rows.some((row) => row.id !== value.id && normalize(row.name) === normalize(value.name))
      )
        throw new Error("Thể loại đã tồn tại.");
      save(rows, value, command.editing);
      break;
    }
    case "saveBook": {
      const { publisher, ...book } = bookSchema.parse(command.value);
      lookup(data.authors, book.authorId);
      book.genreIds.forEach((id) => lookup(data.genres, id));
      let imprint = data.publishers.find((p) => p.name.toLowerCase() === publisher.toLowerCase());
      if (!imprint) {
        imprint = { id: nextId("NXB", data.publishers), name: publisher };
        data.publishers.push(imprint);
      }
      save(data.books, { ...book, publisherId: imprint.id }, command.editing);
      break;
    }
    case "saveCopy": {
      const copy = copySchema.parse(command.value);
      lookup(data.books, copy.bookId);
      if (
        command.editing &&
        referenced(data, copy.id) &&
        lookup(data.copies, copy.id).bookId !== copy.bookId
      )
        throw new Error("Không thể đổi đầu sách của cuốn đã có lịch sử mượn.");
      save(data.copies, copy, command.editing);
      break;
    }
    case "remove": {
      const { id, kind } = command;
      const used = {
        books: data.copies.some((copy) => copy.bookId === id),
        copies: referenced(data, id),
        authors: data.books.some((book) => book.authorId === id),
        publishers: data.books.some((b) => b.publisherId === id),
        genres: data.books.some((book) => book.genreIds.includes(id)),
      };
      if (used[kind]) throw new Error("Không thể xóa vì đã có dữ liệu tham chiếu.");
      const index = data[kind].findIndex((row) => row.id === id);
      if (index < 0) throw new Error("Mã không tồn tại.");
      data[kind].splice(index, 1);
      break;
    }
    case "saveReader": {
      const reader = readerSchema.parse(command.value);
      fromFuture(reader.registered, day);
      if (
        data.loans.some((loan) => loan.readerId === reader.id && loan.borrowed < reader.registered)
      )
        throw new Error("Ngày đăng ký sau ngày lập phiếu mượn.");
      save(data.readers, reader, command.editing);
      break;
    }
    case "saveStaff": {
      const { password, ...staff } = staffSchema.parse(command.value);
      fromFuture(staff.started, day);
      if (!command.editing && !password) throw new Error("Nhập mật khẩu để cấp tài khoản.");
      if (
        data.staff.some(
          (row) =>
            row.id !== staff.id && row.username.toLowerCase() === staff.username.toLowerCase(),
        )
      )
        throw new Error("Tên đăng nhập đã tồn tại.");
      if (staff.id === actor.id && staff.role !== actor.role)
        throw new Error("Không thể tự đổi quyền của bạn.");
      if (data.loans.some((loan) => loan.staffId === staff.id && loan.borrowed < staff.started))
        throw new Error("Ngày vào làm sau ngày lập phiếu mượn.");
      save(data.staff, staff, command.editing);
      break;
    }
    case "borrow": {
      const { copyIds, ...values } = loanSchema.parse(command.value);
      const reader = lookup(data.readers, values.readerId);
      fromFuture(values.borrowed, day);
      if (values.borrowed < reader.registered || values.borrowed < actor.started)
        throw new Error("Ngày mượn phải từ ngày đăng ký độc giả và ngày vào làm của nhân viên.");
      const busy = borrowedIds(data.loans);
      for (const id of copyIds) {
        if (!canBorrow(lookup(data.copies, id), busy))
          throw new Error("Cuốn " + id + " không thể mượn.");
        if (
          data.loans.some((loan) =>
            loan.items.some(
              (item) => item.copyId === id && item.returned && item.returned > values.borrowed,
            ),
          )
        )
          throw new Error("Cuốn " + id + " chưa được trả vào ngày này.");
      }
      const id = nextId("PM", data.loans);
      data.loans.unshift({
        ...values,
        id,
        staffId: actor.id,
        items: copyIds.map((copyId) => ({ copyId, returned: null })),
      });
      return id;
    }
    case "return": {
      const loan = lookup(data.loans, command.id);
      fromFuture(loan.borrowed, day);
      if (!command.copyIds?.length || new Set(command.copyIds).size !== command.copyIds.length)
        throw new Error("Chọn các cuốn cần trả.");
      const items = command.copyIds.map((id) =>
        loan.items.find((item) => item.copyId === id && !item.returned),
      );
      for (const item of items) {
        if (!item) throw new Error("Cuốn không thuộc phiếu hoặc đã được trả.");
        item.returned = day;
      }
      break;
    }
    case "import": {
      const rows = parseReaders(command.csv, data.readers, day);
      data.readers.unshift(...rows);
      return String(rows.length);
    }
  }
  return "";
}
