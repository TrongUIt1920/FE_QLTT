# Bàn giao FE · IE103

**Môi trường tích hợp** — Docker Compose `ie103-local` có DB riêng `QLTHUVIEN` đã nạp dữ liệu mẫu. Dữ liệu thao tác qua API được lưu lâu dài. DB cũ chưa thay đổi. FE hiện vẫn chạy bằng fixtures. Mục tiêu phiên FE là chuyển luồng thư viện sang HTTP và giữ giao diện sẵn có.

| Thành phần                   | Địa chỉ                                    |
| ---------------------------- | ------------------------------------------ |
| Origin FE được CORS cho phép | `http://localhost:3000`                    |
| Base URL thư viện            | `http://localhost:3001/api/v1`             |
| Kiểm tra DB và API           | `GET http://localhost:3001/health/ready`   |
| OpenAPI đang phục vụ         | `http://localhost:3001/documentation/json` |
| Swagger UI                   | `http://localhost:8082`                    |

Dùng `localhost` cho FE. `http://127.0.0.1:3000` là origin khác. Kiểm tra cách ghép đường dẫn của client để tránh lặp hoặc mất `/api/v1`. Chỉ dùng URL công khai cho biến `NEXT_PUBLIC_API_BASE_URL`. Kiểm tra CSP `connect-src` và CORS trong trình duyệt.

Tài khoản local `admin` có quyền ADMIN và `nhanvien` có quyền STAFF. Chủ dự án nhập mật khẩu qua form khi cần. Không đọc file cấu hình của BE. Không đưa thông tin đăng nhập vào biến công khai, HTML, fixtures, ảnh hoặc log.

Đọc [OpenAPI](openapi.json), [hợp đồng và ví dụ](API_INTEGRATION.md), [quy tắc](BUSINESS_RULES.md) và [kết quả test](TEST_REPORT.md). Hợp đồng gồm 60 thao tác thư viện và hai health check.

## Thứ tự tích hợp và nghiệm thu

- [ ] Kiểm tra URL BE và origin FE trong bảng trên. Kiểm tra health và tra cứu Guest. Không dùng JWT mẫu của boilerplate.
- [ ] Thay adapter dữ liệu thư viện bằng HTTP trong service, giữ TanStack Query và mutation. Chuẩn hóa `detail` và `errors`. Không dùng fixtures làm phương án dự phòng khi API lỗi.
- [ ] SCR01. Lọc NXB bằng mã từ catalog. Đổi bộ lọc phải lấy lại trang đầu, kiểm tra đầu sách chưa có cuốn.
- [ ] SCR02. Dùng `STAFF` thay cho `NHANVIEN` trong role. Không lưu Guest thành tài khoản. Khi đăng xuất hoặc 401, xóa token và cache nội bộ. Kiểm tra STAFF nhận 403 khi gọi API Admin.
- [ ] SCR03. Hiển thị đủ năm tab. Lưu sách theo tên NXB, xử lý 409 nếu xóa dữ liệu còn tham chiếu.
- [ ] SCR04–05. Cho phép ngày hẹn bằng ngày mượn. Dùng mã phiếu do BE trả. Khi xung đột tải lại cuốn khả dụng. Sau mượn và trả, cập nhật quầy, catalog, hồ sơ và báo cáo. Đối chiếu trả một phần, trả hết và quá hạn.
- [ ] SCR06. Dùng đủ năm báo cáo do server tính. Đối chiếu số liệu khi lọc, đổi trang, tải CSV và in toàn bộ kết quả đã lọc. Chỉ ADMIN được xuất và dùng nút in.
- [ ] SCR07. Phân biệt nhân viên có hồ sơ với tài khoản đã cấp mật khẩu. Không gửi mật khẩu rỗng. Thử đăng nhập lại sau khi quyền bị thay đổi.
- [ ] SCR08. Hiển thị lỗi CSV theo dòng kể cả HTTP 200. Cảnh báo và yêu cầu xác nhận trước restore. Hiển thị tên DB thử nghiệm và chênh lệch từng bảng.
- [ ] Chạy kiểm thử giao diện và E2E tại phiên FE. Kiểm tra trên hai phiên trình duyệt độc lập và xác minh dữ liệu còn sau tải lại.

## Điều kiện môi trường

JWT được ký bằng khóa mới mỗi lần khởi động BE và thu hồi trong bộ nhớ. Dùng một instance. Khởi động lại yêu cầu đăng nhập lại. Hạn mức mã phiếu hiện tại là PM999. Trước khi thử restore cần xác nhận quyền và dung lượng lưu DB khôi phục. Không chuyển mật khẩu hay token qua tài liệu bàn giao.
