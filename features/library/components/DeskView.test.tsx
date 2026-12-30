import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { AppApiError } from "@/services/api/api-error";
import { makeQueryClient } from "@/services/query/query-client";
import { library, createLibraryService } from "../services/library";
import { deskOptions, userOptions, catalogOptions } from "../queries/library";
import type { Section } from "../navigation";
import { testApi } from "../testing/api";
import DeskView from "./DeskView";
import LoginView from "./LoginView";
import { QueryState } from "./QueryState";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/components/common/AppToast", () => ({ appToast: { success: vi.fn() } }));
beforeEach(() => {
  Object.assign(library, createLibraryService(testApi().adapter));
  window.history.replaceState(null, "", "/");
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());
const button = (name: string) => screen.getByRole("button", { name });
const tab = (name: string) => screen.getByRole("tab", { name });
async function openDesk(section: Section) {
  const user = userEvent.setup();
  const client = makeQueryClient();
  const actor = await library.login({ username: "admin", password: crypto.randomUUID() }, vi.fn());
  client.setQueryData(userOptions().queryKey, actor);
  await client.prefetchQuery(catalogOptions());
  const view = () => (
    <QueryClientProvider client={client}>
      <DeskView user={actor} section={section} />
    </QueryClientProvider>
  );
  const { rerender } = render(view());
  await waitFor(() => expect(client.getQueryData(deskOptions().queryKey)).toBeDefined());
  const click = async (name: string) => user.click(await screen.findByRole("button", { name }));
  const select = async (name: string) => {
    await user.click(tab(name));
    rerender(view());
  };
  return { client, click, user, select };
}
describe("staff workspace", () => {
  it("shows errors and retries", async () => {
    const refetch = vi.fn();
    const { rerender } = render(<QueryState query={{ isError: false, refetch }} />);
    expect(screen.getByText("Đang tải dữ liệu…")).toBeVisible();
    rerender(<QueryState query={{ isError: true, refetch }} />);
    await userEvent.click(button("Thử lại"));
    expect(refetch).toHaveBeenCalledOnce();
  });
  it("logs into the requested view and clears the private cache at logout", async () => {
    const client = makeQueryClient();
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={client}>
        <LoginView target="du-lieu" />
      </QueryClientProvider>,
    );
    await user.type(screen.getByLabelText("Tên đăng nhập"), "nhanvien");
    await user.type(screen.getByLabelText("Mật khẩu"), crypto.randomUUID());
    await user.click(button("Đăng nhập"));
    await waitFor(() => expect(window.location.search).toContain("kho-sach"));
    expect(client.getQueryData(userOptions().queryKey)?.role).toBe("STAFF");
    const employee = await library.session();
    if (!employee) throw new Error("Missing employee");
    render(
      <QueryClientProvider client={client}>
        <DeskView user={employee} section="bao-cao" />
      </QueryClientProvider>,
    );
    await screen.findByRole("table");
    expect(screen.queryByRole("button", { name: "Dữ liệu" })).toBeNull();
    await user.click(button("Độc giả"));
    expect(window.location.search).toContain("doc-gia");
    await user.click(button("Đăng xuất"));
    await waitFor(() => expect(client.getQueryData(userOptions().queryKey)).toBeNull());
    expect(client.getQueryData(deskOptions().queryKey)).toBeUndefined();
  });
  it("renders each stock view, shows details, blocks referenced deletes and creates authors", async () => {
    const { user, click, select, client } = await openDesk("kho-sach");
    await click("Xem S001");
    expect(screen.getByRole("dialog")).toHaveTextContent("Giá bìa");
    await click("Đóng");
    await click("Xóa S001");
    await click("Xóa");
    expect(await screen.findByRole("alert")).toHaveTextContent("tham chiếu");
    await click("Hủy");
    await click("Sửa S001");
    fireEvent.change(screen.getByLabelText("Giá bìa (đồng)"), { target: { value: "119000" } });
    await click("Lưu");
    await waitFor(() =>
      expect(client.getQueryData(deskOptions().queryKey)?.books[0].price).toBe(119000),
    );
    expect(client.getQueryState(catalogOptions().queryKey)?.isInvalidated).toBe(true);
    await select("Cuốn sách");
    await click("Sửa C001");
    await click("Lưu");
    await select("Thể loại");
    expect(screen.getByText("TL01")).toBeInTheDocument();
    await select("Tác giả");
    await click("Thêm tác giả");
    await user.type(screen.getByLabelText("Tên tác giả"), "Minh Anh");
    await click("Lưu");
    expect(await screen.findByText("Minh Anh")).toBeVisible();
    await click("Xóa TG13");
    await click("Xóa");
    await waitFor(() => expect(screen.queryByText("Minh Anh")).not.toBeInTheDocument());
  }, 15000);
  it("retains publisher input on conflict and refreshes the desk", async () => {
    const { user, select, click } = await openDesk("kho-sach");
    await select("Nhà xuất bản");
    await click("Thêm nhà xuất bản");
    const field = screen.getByLabelText("Tên nhà xuất bản");
    await user.type(field, "UIT");
    const desk = vi.spyOn(library, "desk");
    vi.spyOn(library, "execute").mockRejectedValueOnce(
      new AppApiError({ message: "Tên đã tồn tại", code: "CONFLICT", status: 409 }),
    );
    await click("Lưu");
    expect(await screen.findByRole("alert")).toHaveTextContent("Tên đã tồn tại");
    expect(field).toHaveValue("UIT");
    expect(desk).toHaveBeenCalledOnce();
  });
  it("changes a reader and shows their current copies and history", async () => {
    const { click, user } = await openDesk("doc-gia");
    await click("Xem DG001");
    expect(screen.getByRole("dialog")).toHaveTextContent("C017");
    await click("Đóng");
    await click("Sửa DG001");
    const input = screen.getByLabelText("Họ tên");
    await user.clear(input);
    await user.type(input, "Ngọc Lan");
    await click("Lưu");
    expect(await screen.findByText("Ngọc Lan")).toBeInTheDocument();
    await click("Đăng ký độc giả");
    expect(screen.getByLabelText("Mã độc giả")).toHaveValue("DG013");
  });
  it("edits accounts and handles a new profile", async () => {
    const { click } = await openDesk("nhan-vien");
    await click("Sửa NV02");
    expect(screen.getByLabelText("Đặt lại mật khẩu")).toHaveValue("");
    await click("Lưu");
    await click("Thêm nhân viên");
    expect(screen.getByLabelText("Mã nhân viên")).toHaveValue("NV11");
  });
  it("opens loan entry and records a partial and final return", async () => {
    const { click, client } = await openDesk("muon-tra");
    await click("Lập phiếu mượn");
    expect(within(screen.getByRole("dialog")).getAllByRole("combobox")).toHaveLength(2);
    await click("Hủy");
    await click("Xem PM014");
    await click("Trả C019");
    await click("Trả toàn bộ (1)");
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveTextContent("Đã trả đủ"));
    expect(
      client
        .getQueryData(deskOptions().queryKey)
        ?.loans.find((l) => l.id === "PM014")
        ?.items.every((i) => i.returned),
    ).toBe(true);
  });
  it("switches between the five report views", async () => {
    const { select, click } = await openDesk("bao-cao");
    expect(await screen.findByText("Tổng cuốn")).toBeInTheDocument();
    expect(screen.getByText("12 dòng")).toBeVisible();
    expect(button("Trang sau")).toBeEnabled();
    expect(screen.getAllByTestId("data-table-row")).toHaveLength(10);
    await click("Trang sau");
    expect(window.location.search).toContain("page=2");
    await select("Mượn theo độc giả");
    expect(await screen.findByText("Số phiếu")).toBeVisible();
    await select("Mượn trả theo ngày");
    expect(await screen.findByText("Ngày")).toBeVisible();
    await select("Sách mượn nhiều");
    expect(await screen.findByText("Lượt mượn")).toBeVisible();
    await select("Sách quá hạn");
    await screen.findByText("C002");
    expect(button("Xuất CSV")).toBeEnabled();
  });
  it("requires confirmation before restoring the selected backup and compares counts", async () => {
    const name = "IE103_" + "a".repeat(32) + ".bak";
    vi.spyOn(library, "backups").mockResolvedValue([{ name, createdAt: "2026-12-30", bytes: 100 }]);
    const restore = vi.spyOn(library, "restore").mockResolvedValue({
      database: "sample_test",
      counts: [{ tableName: "Books", current: 14, restored: 12 }],
    });
    const { click } = await openDesk("du-lieu");
    await click("Khôi phục thử");
    await click("Hủy");
    expect(restore).not.toHaveBeenCalled();
    await click("Khôi phục thử");
    await click("Xác nhận khôi phục");
    await screen.findByText(/sample_test/);
    expect(restore.mock.calls[0][0]).toBe(name);
    expect(screen.getByText("-2")).toBeVisible();
  });
  it("validates a CSV selection and offers all downloads", async () => {
    const { click } = await openDesk("du-lieu");
    await click("Kiểm tra CSV");
    expect(await screen.findByRole("alert")).toHaveTextContent("chọn tệp CSV");
    expect(button("Tải tệp mẫu")).toBeEnabled();
    expect(button("Tồn kho")).toBeEnabled();
  });
});
