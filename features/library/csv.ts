import { readerSchema, type Reader } from "./schemas/library";

const header = ["MADG", "HOTEN", "GIOITINH", "NGSINH", "DCHI", "SODT", "NGDK"];
type Cell = string | number;
function quote(value: Cell) {
  const text = String(value);
  const safe = /^\s*[=+\-@]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function toCsv(rows: Cell[][]) {
  return "\uFEFF" + rows.map((row) => row.map(quote).join(",")).join("\r\n");
}
export function readerCsv(readers: Reader[]) {
  return toCsv([
    header,
    ...readers.map((r) => [r.id, r.name, r.gender, r.birth, r.address, r.phone, r.registered]),
  ]);
}

function csvRows(csv: string) {
  const rows: { line: number; cells: string[] }[] = [];
  let cells: string[] = [],
    cell = "",
    quoted = false,
    closed = false,
    line = 1,
    start = 1;
  const input = csv.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          cell += '"';
          index++;
        } else {
          quoted = false;
          closed = true;
        }
      } else {
        cell += char;
        if (char === "\n") line++;
      }
    } else if (char === "," || char === "\n") {
      cells.push(cell.trim());
      cell = "";
      closed = false;
      if (char === "\n") {
        if (cells.some(Boolean)) rows.push({ line: start, cells });
        cells = [];
        start = ++line;
      }
    } else if (char === '"' && !cell && !closed) {
      quoted = true;
    } else if (char === '"' || closed)
      throw new Error("Dòng " + start + " có dấu ngoặc kép không hợp lệ.");
    else cell += char;
  }
  if (quoted) throw new Error("Dòng " + start + " thiếu dấu ngoặc kép đóng.");
  return rows;
}
export function parseReaders(csv: string, current: Reader[], day: string) {
  const [first, ...rows] = csvRows(csv);
  if (
    !first ||
    first.cells.length !== header.length ||
    header.some((key, i) => first.cells[i] !== key)
  )
    throw new Error("Dòng 1 cần các cột " + header.join(", ") + ".");
  if (!rows.length) throw new Error("Tệp chưa có dữ liệu độc giả.");
  const ids = new Set(current.map((item) => item.id));
  const readers: Reader[] = [],
    errors: string[] = [];
  for (const { cells, line } of rows) {
    const [id, name, gender, birth, address, phone, registered] = cells;
    const parsed = readerSchema.safeParse({ id, name, gender, birth, address, phone, registered });
    const issues: string[] = [];
    if (cells.length !== header.length) issues.push("Sai số cột");
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        switch (issue.path[0]) {
          case "gender":
            issues.push("Giới tính phải là Nam hoặc Nữ");
            break;
          case "name":
            issues.push("Họ tên không hợp lệ");
            break;
          case "birth":
            issues.push("Ngày sinh không hợp lệ hoặc sau ngày đăng ký");
            break;
          case "registered":
            issues.push("Ngày đăng ký không hợp lệ");
            break;
          default:
            issues.push(issue.message);
        }
      }
    }
    if (ids.has(id)) issues.push("Trùng mã độc giả " + id);
    if (registered > day) issues.push("Ngày đăng ký ở tương lai");
    ids.add(id);
    if (issues.length) errors.push("Dòng " + line + " — " + issues.join(". "));
    else if (parsed.success) readers.push(parsed.data);
  }
  if (errors.length) throw new Error(errors.join("\n"));
  return readers;
}
