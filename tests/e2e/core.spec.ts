import { testApi } from "../../features/library/testing/api";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  const api = testApi();
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.slice("/api/v1".length);
    if (path === "/reports/readers/export") {
      expect(url.searchParams.get("q")).toBe("DG013");
      expect(url.searchParams.has("page")).toBe(false);
      return route.fulfill({ contentType: "text/csv", body: "DG013,Bùi Mai Anh" });
    }
    const json = api.handle(
      path,
      req.method(),
      req.postData() ?? "",
      Object.fromEntries(url.searchParams),
    );
    return route.fulfill(json ? { json } : { status: 204 });
  });
});
test("library and examples work without browser errors", async ({ page, isMobile }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toContain("nonce-");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Tra cứu sách");
  const mainBounds = await page.getByRole("main").boundingBox();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  expect(await page.getByRole("main").boundingBox()).toEqual(mainBounds);
  await page.getByRole("button", { name: /Current mode/ }).click();
  await expect(
    page.getByRole("button", { name: "Current mode is light. Click to change." }),
  ).toBeVisible();
  if (testInfo.project.use.colorScheme === "dark") {
    await page.getByRole("button", { name: /Current mode/ }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
  } else {
    await expect(page.locator("html")).toHaveClass(/light/);
  }
  await page.getByRole("searchbox").fill("mat biec");
  await page.getByRole("button", { name: "Tìm kiếm" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: /Mắt biếc/ }).click();
  await expect(page.getByRole("dialog")).toContainText("S001");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Mắt biếc/ })).toBeFocused();
  await page.goto("/examples");
  await expect(page.getByRole("heading", { name: "Example workspace" })).toBeVisible();
  await expect(page.getByText("Foundation setup", { exact: true })).toBeVisible();
  if (isMobile) {
    await page.getByRole("button", { name: /open navigation/i }).click();
    await page.keyboard.press("Escape");
  }
  await page.getByRole("textbox", { name: "Search table" }).fill("Foundation");
  await expect(page.getByTestId("data-table-row")).toHaveCount(1);
  await page.getByRole("button", { name: "View Foundation setup" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("textbox", { name: "Search table" }).fill("");
  await page.locator("#create-record").getByRole("button", { name: "Create record" }).click();
  await expect(page.getByText("Name must be at least 2 characters")).toBeVisible();
  const form = page.locator("#create-record");
  for (const name of ["Browser record A", "Browser record B"]) {
    await form.getByRole("textbox", { name: "Name", exact: true }).fill(name);
    await form.getByRole("textbox", { name: "Owner email" }).fill("browser@example.com");
    await form.getByRole("button", { name: "Create record" }).click();
    await expect(page.getByText(`${name} created`, { exact: true })).toBeVisible();
    await expect(form.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("");
    await expect(page.getByRole("button", { name: `View ${name}` })).toBeVisible();
  }
  await page.locator("#records").getByRole("button", { name: "Go to next page" }).click();
  await expect(page.getByTestId("data-table-row")).toHaveCount(1);
  await page.getByRole("textbox", { name: "Search table" }).fill("Browser record");
  await expect(page.getByTestId("data-table-row")).toHaveCount(2);
  await page.getByRole("button", { name: "Name", exact: true }).click();
  await expect(page.getByTestId("data-table-row").first()).toContainText("Browser record A");
  await page.screenshot({ path: testInfo.outputPath("examples.png"), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});

test("production denies demo authentication and private APIs", async ({ request }) => {
  expect((await request.get("/api/health")).status()).toBe(200);
  expect((await request.get("/api/private.json")).status()).toBe(401);
  expect(
    (
      await request.post("/api/auth/session", {
        data: { email: "demo@example.com", password: "password123" },
      })
    ).status(),
  ).toBe(404);
  expect((await request.get("/login")).status()).toBe(404);
});

test("library loans update inventory, returns, reports and account access", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const navigate = (name: string) =>
    page
      .getByRole("navigation", { name: "Nghiệp vụ" })
      .getByRole("button", { name, exact: true })
      .click();
  const shot = async (label: string) => {
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true);
    await page.screenshot({ path: testInfo.outputPath(label + ".png") });
  };
  await page.goto("/");
  await shot("catalog");
  await page.getByRole("button", { name: /Đăng nhập/ }).click();
  await page.getByLabel("Tên đăng nhập").fill("nhanvien");
  await page.getByLabel("Mật khẩu").fill(crypto.randomUUID());
  await button("Đăng nhập").click();
  await expect(button("Thêm đầu sách")).toBeVisible();
  await expect(button("Dữ liệu")).toHaveCount(0);
  await shot("inventory");
  await navigate("Mượn trả");
  await button("Lập phiếu mượn").click();
  const dialog = page.getByRole("dialog");
  const pick = async (label: string, value: string) => {
    const input = dialog.getByRole("combobox", { name: label });
    await input.fill(value);
    await page
      .getByRole("option", { name: new RegExp(value) })
      .first()
      .click();
  };
  await pick("Độc giả", "DG011");
  await pick("Cuốn sách", "C001");
  await pick("Cuốn sách", "C003");
  await button("Lập phiếu").click();
  await expect(dialog).toContainText("PM016");
  await button("Trả C001").click();
  await expect(dialog).toContainText("Đã trả một phần");
  await page.keyboard.press("Escape");
  await button("Tra cứu").click();
  await expect(page.getByRole("button", { name: /Mắt biếc.*Còn 1 cuốn/ })).toBeVisible();
  await button("Quản lý").click();
  await navigate("Mượn trả");
  await button("Xem PM016").click();
  await button("Trả toàn bộ (1)").click();
  await expect(dialog).toContainText("Đã trả đủ");
  await page.keyboard.press("Escape");
  await navigate("Độc giả");
  await button("Xem DG001").click();
  await expect(dialog).toContainText("Lịch sử mượn trả");
  await page.keyboard.press("Escape");
  await navigate("Báo cáo");
  await page.getByRole("tab", { name: "Sách quá hạn" }).click();
  await expect(page.getByText("C002", { exact: true })).toBeVisible();
  await expect(button("Xuất CSV")).toHaveCount(0);
  await expect(button("In")).toHaveCount(0);
  await button("Đăng xuất").click();
  await page.getByRole("button", { name: /Đăng nhập/ }).click();
  await page.getByLabel("Tên đăng nhập").fill("admin");
  await page.getByLabel("Mật khẩu").fill(crypto.randomUUID());
  await button("Đăng nhập").click();
  await navigate("Nhân viên");
  await expect(button("Thêm nhân viên")).toBeVisible();
  await navigate("Dữ liệu");
  const upload = page.getByLabel("Tệp CSV độc giả");
  const header = "MADG,HOTEN,GIOITINH,NGSINH,DCHI,SODT,NGDK\n";
  const row = "DG013,Bùi Mai Anh,Nữ,2001-04-20,Huế,0900000020,2025-05-01";
  const choose = async (csv: string) =>
    upload.setInputFiles({
      name: "docs.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(header + csv),
    });
  await choose(row + "\n" + row);
  await button("Kiểm tra CSV").click();
  await expect(page.getByRole("alert").filter({ hasText: "Chưa nhập dữ liệu" })).toContainText(
    "Dòng 3",
  );
  await choose(row);
  await button("Kiểm tra CSV").click();
  await button("Nhập độc giả").click();
  await expect(page.getByText("Đã nhập 1 độc giả.")).toBeVisible();
  await navigate("Báo cáo");
  await expect(page.getByTestId("data-table-row")).toHaveCount(10);
  await button("Trang sau").click();
  await expect(page.getByTestId("data-table-row")).toHaveCount(2);
  await page.getByRole("tab", { name: "Mượn theo độc giả" }).click();
  await page.getByLabel("Lọc báo cáo").fill("DG013");
  await button("Áp dụng").click();
  await expect(page.getByTestId("data-table-row")).toHaveCount(1);
  const download = page.waitForEvent("download");
  await button("Xuất CSV").click();
  const file = await download;
  const { readFile } = await import("node:fs/promises");
  const csv = await readFile(await file.path(), "utf8");
  expect(csv).toContain("Bùi Mai Anh");
  expect(csv).not.toContain("DG001");
  await page.reload();
  await expect(page.getByLabel("Tên đăng nhập")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  expect(errors).toEqual([]);
});
