# Nghiệm thu FRONTEND IE103

Phạm vi chỉ gồm FE_QLTT tại commit nền `3d94c8b`. Chưa commit, triển khai hay ghi dữ liệu vào Docker. Sáu tài liệu đầu vào được giữ nguyên. Không phát hiện sai khác giữa [OpenAPI](openapi.json) và bản đang phục vụ. Hợp đồng gồm 60 thao tác thư viện và hai health check. Quầy nhỏ dùng `GET /desk` cho các danh sách, chi tiết và lịch sử. Không cần gọi riêng tất cả 60 thao tác.

## Kết quả theo màn hình

| Màn hình | Thay đổi và kiểm tra                                                                                                                                                                     | Còn kiểm tra trực tiếp                                                                                                                        |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| SCR01    | Catalog, chi tiết, tìm kiếm, lọc NXB bằng mã, chỉ sách có sẵn, sách chưa nhập cuốn và tải lại đã kiểm tra trên API thật. Test cô lập kiểm tra trang đầu khi đổi lọc và kết quả rỗng.     | Phân trang trên kho có hơn 25 đầu sách.                                                                                                       |
| SCR02    | JWT trong bộ nhớ, không refresh. Test cô lập kiểm tra login, logout, 401, 403, hết hạn, hủy request, cache và mất phiên sau tải lại. API thật từ chối yêu cầu thiếu JWT.                 | Chủ dự án đăng nhập STAFF và ADMIN ở hai phiên riêng. Kiểm tra STAFF nhận 403 từ API quản trị và đăng xuất xóa dữ liệu riêng.                 |
| SCR03    | Năm tab kho, NXB do server cấp mã, lưu theo tên, PATCH trường thay đổi và giữ form khi 409. Test cô lập kiểm tra tạo, sửa, xóa và xử lý tham chiếu.                                      | Kiểm tra CRUD trên môi trường cho phép ghi.                                                                                                   |
| SCR04    | Hồ sơ, lịch sử và cuốn đang giữ từ quầy. Test cô lập xem và sửa hồ sơ.                                                                                                                   | Đối chiếu lịch sử sau đăng nhập lại.                                                                                                          |
| SCR05    | Hẹn cùng ngày, mã phiếu từ API, trả một phần hoặc toàn bộ, trạng thái quá hạn theo server. Test cô lập kiểm tra lập phiếu, trả, cập nhật số cuốn và cache.                               | Thử hai phiên mượn cùng cuốn, 409 phải giữ form và tải lại. Kiểm tra phiếu trả một phần bị quá hạn, trả cuốn hư và dữ liệu sau tải lại.       |
| SCR06    | Năm tab dùng báo cáo server, lọc và phân trang theo URL. Chỉ ADMIN có CSV và in. Test cô lập kiểm tra chuyển tab, trang, bộ lọc CSV, tổng server và gom trang để in.                     | Đối chiếu từng báo cáo với CSV và bản xem trước khi in, gồm ngày biên và tổng toàn bộ kết quả lọc.                                            |
| SCR07    | Hiển thị hasAccount, cho phép hồ sơ chưa cấp mật khẩu, bỏ mật khẩu rỗng, khóa tự đổi quyền. Test cô lập kiểm tra payload và biểu mẫu.                                                    | Kiểm tra phiên cũ bị thu hồi khi đổi tài khoản hoặc quyền và đăng nhập lại.                                                                   |
| SCR08    | Kiểm tra CSV trước khi nhập, lỗi từng dòng kể cả HTTP 200, xuất, sao lưu, xác nhận khôi phục và so sánh từng bảng. Test cô lập kiểm tra nhập, payload, hủy, xác nhận và kết quả restore. | Chỉ thử nhập và sao lưu khi được phép. Trước restore cần xác nhận quyền và dung lượng. Kiểm tra DB thử nghiệm và giữ nguyên kết nối hiện tại. |

## Kiểm tra trực tiếp

- `GET /health/ready` trả trạng thái `ok`. `GET /documentation/json` khớp bản FE khi so sánh dữ liệu JSON.
- Tại `http://localhost:3000`, hai phiên Chrome độc lập 1440 px sáng và 390 px tối lấy `GET /api/v1/catalog` và `GET /api/v1/catalog/S001` thành công. Đã thử `publisherId=NXB005`, `available=true`, `q=mat biec`, tải lại và kiểm tra CSP. Không tràn ngang hay có lỗi console.
- `OPTIONS /api/v1/auth/login` trả 204, cho phép origin FE cùng các header authorization và content-type. Các GET `/api/v1/desk`, `/api/v1/staff` và `/api/v1/auth/me` thiếu JWT đều trả 401. Không gửi mật khẩu hay thực hiện đăng nhập thật.
- Để kiểm tra tiếp, chạy `corepack pnpm dev` tại FE, dùng `http://localhost:3000`. URL API local mặc định là `http://localhost:3001/api/v1`. Chủ dự án tự nhập thông tin tại form. Mọi thao tác ghi trên volume lâu dài cần được phép trước.

## Kiểm thử tự động

- Cài đúng lockfile bằng `corepack pnpm install --frozen-lockfile --ignore-scripts`. Không thêm dependency. Node 24 đi kèm ứng dụng bị macOS chặn nạp thư viện native Rolldown. Đã chạy bằng Node 26.15.0 và pnpm 10.12.1. Nên chạy lại với Node 24 tiêu chuẩn theo engines của repo.
- `corepack pnpm test` đạt 166/166 trong 55 file. `PLAYWRIGHT_CHANNEL=chrome corepack pnpm e2e` đạt 13/13, gồm desktop và mobile sáng/tối, bàn phím, console và auth demo độc lập. Playwright dùng API thư viện cô lập tại origin kiểm thử.
- `corepack pnpm build` đạt với `NEXT_PUBLIC_APP_ENV=test`, URL FE và API local ở trên. Cấu hình deployment vẫn yêu cầu HTTPS và tên miền thật.

## Tệp liên quan

- Cấu hình và kiểm thử gồm `.env.example`, `proxy.ts`, `utils/env.ts`, `utils/env.test.ts`, `playwright.config.ts`, `tests/e2e/core.spec.ts`, `app/page.test.tsx`.
- Bảng dùng chung gồm `components/ui/DataTable/{DataTable.tsx,DataTable.test.tsx,types.ts}`. Prop tùy chọn `serverPage` dành cho báo cáo.
- Trong `features/library/` có `services/library.ts`, `services/library.test.ts`, `queries/library.ts`, `hooks/use-library.ts`, `schemas/library.ts`, `types.ts`, `domain.ts`, `navigation.ts`, `reports.ts`. Di chuyển `services/{fixtures,operations}.ts` vào `testing/` cùng `testing/api.ts` chỉ phục vụ test.
- Trong `features/library/components/` có Catalog, DataView, DeskControls, DeskView, DeskView.test, Inventory, InventoryForms, Loans, LoginView, People, QueryState và Reports.
